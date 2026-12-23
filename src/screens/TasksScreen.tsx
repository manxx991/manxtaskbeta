import { useState } from 'react';
import { useStore } from '../store/store';
import { activeTasks, activeSubjects, sortTasks } from '../core/study';
import { subjectName } from '../core/finance';
import { formatDateShort, formatTime, isOverdue } from '../core/format';
import { Card, Chip, EmptyState, Sheet, Tag } from '../components/ui';
import { Icon } from '../components/Icon';
import type { Route } from '../lib/router';
import type { TaskStatus } from '../core/types';

export function TasksScreen({ navigate }: { navigate: (r: Route) => void }) {
  const { state, update } = useStore();
  const [status, setStatus] = useState<'semua' | TaskStatus>('semua');
  const [subject, setSubject] = useState('semua');
  const [filterOpen, setFilterOpen] = useState(false);

  const subjects = activeSubjects(state);
  const filtered = sortTasks(activeTasks(state)).filter(
    (t) => (status === 'semua' || t.status === status) && (subject === 'semua' || t.subjectId === subject),
  );
  const hasAny = activeTasks(state).length > 0;

  function toggleDone(id: string) {
    update((s) => ({
      ...s,
      tasks: s.tasks.map((t) =>
        t.id === id
          ? {
              ...t,
              status: t.status === 'selesai' ? 'belum' : 'selesai',
              completedAt: t.status === 'selesai' ? undefined : new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            }
          : t,
      ),
    }));
  }

  return (
    <div className="flex flex-col min-h-full">
      <header className="bg-surface border-b border-border-subtle">
        <div className="max-w-[390px] mx-auto w-full px-5 pt-5 pb-3 flex items-center justify-between gap-2">
          <h1 className="text-headline-lg text-text">Tugas</h1>
          <button
            type="button"
            onClick={() => navigate({ name: 'profile' })}
            aria-label="Profil dan pengaturan"
            className="w-12 h-12 rounded-full inline-flex items-center justify-center text-text-secondary hover:bg-surface-muted"
          >
            <Icon name="settings" size={22} />
          </button>
        </div>
      </header>

      <main className="flex-1 bg-background px-5 py-4 pb-32 flex flex-col gap-4">
        <div className="max-w-[390px] mx-auto w-full flex flex-col gap-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1" role="group" aria-label="Filter status">
            <Chip selected={status === 'semua'} onClick={() => setStatus('semua')}>
              Semua
            </Chip>
            <Chip selected={status === 'belum'} onClick={() => setStatus('belum')}>
              Belum selesai
            </Chip>
            <Chip selected={status === 'selesai'} onClick={() => setStatus('selesai')}>
              Selesai
            </Chip>
            <button
              type="button"
              onClick={() => setFilterOpen(true)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-full text-label-md border border-border-subtle bg-surface text-text-secondary shrink-0"
            >
              <Icon name="filter" size={16} />
              {subject === 'semua' ? 'Filter' : subjectName(state, subject) ?? 'Filter'}
            </button>
          </div>

          {!hasAny ? (
            <EmptyState
              icon="check"
              title="Belum ada tugas"
              action={
                <button type="button" onClick={() => navigate({ name: 'taskForm' })} className="min-h-[48px] px-3 text-label-md text-primary">
                  Tambah tugas
                </button>
              }
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon="filter"
              title="Tidak ada tugas yang sesuai"
              action={
                <button
                  type="button"
                  onClick={() => {
                    setStatus('semua');
                    setSubject('semua');
                  }}
                  className="min-h-[48px] px-3 text-label-md text-primary"
                >
                  Atur ulang filter
                </button>
              }
            />
          ) : (
            <Card className="divide-y divide-border-subtle overflow-hidden">
              {filtered.map((t) => (
                <div key={t.id} className="flex items-start gap-2 px-3 py-3">
                  <button
                    type="button"
                    onClick={() => toggleDone(t.id)}
                    aria-label={`Tandai ${t.title} ${t.status === 'selesai' ? 'belum selesai' : 'selesai'}`}
                    aria-pressed={t.status === 'selesai'}
                    className="w-12 h-12 inline-flex items-center justify-center shrink-0 rounded-input"
                  >
                    <span
                      className={`w-6 h-6 rounded-tag border-2 inline-flex items-center justify-center ${
                        t.status === 'selesai' ? 'bg-primary border-primary text-on-primary' : 'border-border-control bg-surface'
                      }`}
                    >
                      {t.status === 'selesai' && <Icon name="check" size={16} />}
                    </span>
                  </button>
                  <button type="button" onClick={() => navigate({ name: 'taskDetail', params: { id: t.id } })} className="flex-1 flex flex-col gap-1 py-1 min-w-0 text-left">
                    <span className={`text-body-md ${t.status === 'selesai' ? 'text-text-muted line-through' : 'text-text'}`}>{t.title}</span>
                    {t.subjectId && <span className="text-body-sm text-text-secondary">{subjectName(state, t.subjectId)}</span>}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-body-sm text-text-muted tabular-nums">
                        {formatDateShort(t.dueAt)} • {formatTime(new Date(t.dueAt))}
                      </span>
                      {isOverdue(t.dueAt, t.status) && <Tag tone="danger">Terlambat</Tag>}
                      <Tag>{capitalize(t.priority)}</Tag>
                      {t.isDemo && <Tag>Contoh</Tag>}
                    </div>
                  </button>
                </div>
              ))}
            </Card>
          )}
        </div>
      </main>

      <Sheet open={filterOpen} onClose={() => setFilterOpen(false)} title="Filter tugas">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-label-md text-text">Status</span>
            <div className="flex flex-wrap gap-2">
              {(['semua', 'belum', 'selesai'] as const).map((s) => (
                <Chip key={s} selected={status === s} onClick={() => setStatus(s)}>
                  {s === 'semua' ? 'Semua' : s === 'belum' ? 'Belum selesai' : 'Selesai'}
                </Chip>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-label-md text-text">Mata pelajaran/kuliah</span>
            <div className="flex flex-wrap gap-2">
              <Chip selected={subject === 'semua'} onClick={() => setSubject('semua')}>
                Semua
              </Chip>
              {subjects.map((s) => (
                <Chip key={s.id} selected={subject === s.id} onClick={() => setSubject(s.id)}>
                  {s.name}
                </Chip>
              ))}
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setStatus('semua');
                setSubject('semua');
              }}
              className="flex-1 min-h-[48px] text-label-md text-text-secondary rounded-button border border-border-subtle"
            >
              Atur ulang
            </button>
            <button type="button" onClick={() => setFilterOpen(false)} className="flex-1 min-h-[48px] text-label-md bg-primary text-on-primary rounded-button">
              Terapkan filter
            </button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

function capitalize(s: string): string {
  return s[0].toUpperCase() + s.slice(1);
}
