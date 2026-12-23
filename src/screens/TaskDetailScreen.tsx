import { useState } from 'react';
import { useStore } from '../store/store';
import { subjectName } from '../core/finance';
import { formatDateShort, formatTime, isOverdue } from '../core/format';
import { Button, Card, Dialog, IconButton, Panel, HeroHeader, Tag } from '../components/ui';
import type { Route } from '../lib/router';

export function TaskDetailScreen({ id, navigate }: { id: string; navigate: (r: Route) => void }) {
  const { state, update } = useStore();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const task = state.tasks.find((t) => t.id === id && !t.deletedAt);

  if (!task) {
    return (
      <div className="flex flex-col min-h-full">
        <HeroHeader back={() => navigate({ name: 'tasks' })} title="Detail tugas" />
        <Panel>
          <Card className="p-5 text-body-md text-text-secondary">Tugas ini sudah dihapus atau tidak ditemukan.</Card>
        </Panel>
      </div>
    );
  }

  const overdue = isOverdue(task.dueAt, task.status);

  function toggleDone() {
    if (!task) return;
    update((s) => ({
      ...s,
      tasks: s.tasks.map((t) =>
        t.id === task.id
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

  function remove() {
    if (!task) return;
    update((s) => ({
      ...s,
      tasks: s.tasks.map((t) => (t.id === task.id ? { ...t, deletedAt: new Date().toISOString() } : t)),
    }));
    setConfirmDelete(false);
    navigate({ name: 'tasks' });
  }

  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader
        back={() => navigate({ name: 'tasks' })}
        title="Detail tugas"
        right={
          <div className="flex items-center">
            <IconButton icon="edit" label="Edit tugas" onClick={() => navigate({ name: 'taskForm', params: { id: task.id } })} />
            <IconButton icon="trash" label="Hapus tugas" onClick={() => setConfirmDelete(true)} />
          </div>
        }
      >
        <div className="px-5 pt-2 pb-2 flex flex-col gap-2">
          <span className="text-body-sm text-text-secondary inline-flex items-center gap-2">
            {task.subjectId ? subjectName(state, task.subjectId) : 'Tanpa pelajaran'}
            {task.isDemo && <Tag>Contoh</Tag>}
          </span>
          <h1 className="text-headline-lg text-text">{task.title}</h1>
        </div>
      </HeroHeader>

      <Panel>
        <Card className="p-5 flex flex-col gap-4">
          <Row label="Tenggat">
            <span className="tabular-nums">
              {formatDateShort(task.dueAt)} • {formatTime(new Date(task.dueAt))}
            </span>
          </Row>
          <Row label="Prioritas">
            <Tag>{capitalize(task.priority)}</Tag>
          </Row>
          <Row label="Status">
            <span className="inline-flex items-center gap-2">
              {task.status === 'selesai' ? <Tag tone="success">Selesai</Tag> : <Tag>Belum selesai</Tag>}
              {overdue && <Tag tone="danger">Terlambat</Tag>}
            </span>
          </Row>
          <Row label="Pengingat">
            <span>{task.reminderLeadMinutes ? `${task.reminderLeadMinutes} menit sebelum tenggat` : 'Nonaktif'}</span>
          </Row>
          {task.completedAt && (
            <Row label="Diselesaikan">
              <span className="tabular-nums">{formatDateShort(task.completedAt)} • {formatTime(new Date(task.completedAt))}</span>
            </Row>
          )}
        </Card>

        <Card className="p-5 flex flex-col gap-2">
          <h2 className="text-title-md text-text">Catatan</h2>
          <p className="text-body-md text-text-secondary whitespace-pre-wrap">{task.notes || 'Tidak ada catatan.'}</p>
        </Card>

        <Button onClick={toggleDone}>{task.status === 'selesai' ? 'Buka kembali' : 'Tandai selesai'}</Button>
      </Panel>

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Hapus tugas ini?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={remove}>
              Hapus
            </Button>
          </>
        }
      >
        “{task.title}” akan dihapus dari daftar dan pengingatnya dibatalkan.
      </Dialog>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-body-sm text-text-muted">{label}</span>
      <span className="text-body-md text-text text-right">{children}</span>
    </div>
  );
}

function capitalize(s: string): string {
  return s[0].toUpperCase() + s.slice(1);
}
