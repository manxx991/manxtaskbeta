import { useStore, useNow } from '../store/store';
import { formatDateLong, formatRupiah, formatTime, greeting, isOverdue, monthKey, monthLabel, formatDateShort, timeKey } from '../core/format';
import { activeTasks, classesForDay, nextClass, sortTasks } from '../core/study';
import { balanceOf, budgetUsage, subjectName, sumByType, transactionsOfMonth } from '../core/finance';
import { Card, ProgressBar, Tag } from '../components/ui';
import { Icon } from '../components/Icon';
import type { Route } from '../lib/router';

export function HomeScreen({ navigate }: { navigate: (r: Route) => void }) {
  const { state, user, update, notify } = useStore();
  const now = useNow();
  const today = classesForDay(state, now.getDay()).filter((c) => c.startLocalTime >= timeKey(now));
  const following = nextClass(state, now);
  const ym = monthKey(now);
  const txs = transactionsOfMonth(state, ym);
  const balance = balanceOf(state);
  const usage = budgetUsage(state, ym);
  const upcoming = sortTasks(activeTasks(state)).filter((t) => t.status === 'belum').slice(0, 3);
  const name = user?.displayName ?? 'Pengguna';

  function completeTask(id: string, title: string) {
    const ts = new Date().toISOString();
    const result = update((s) => ({
      ...s,
      tasks: s.tasks.map((t) => (t.id === id ? { ...t, status: 'selesai', completedAt: ts, updatedAt: ts } : t)),
    }));
    if (result === 'saved') notify(`"${title}" ditandai selesai`);
  }

  return (
    <div className="flex flex-col min-h-full">
      <header className="bg-gradient-to-b from-hero-start to-hero-end text-on-hero pb-12">
        <div className="max-w-[390px] mx-auto w-full px-5 pt-8 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-body-sm text-on-hero-muted tabular-nums">{formatDateLong(now)}</p>
            <h1 className="text-headline-lg text-on-hero mt-0.5 truncate">
              {greeting(now)}, {name}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => navigate({ name: 'profile' })}
            aria-label="Profil dan pengaturan"
            className="w-12 h-12 rounded-full bg-hero-control text-on-hero inline-flex items-center justify-center border border-on-hero-muted/30 shrink-0"
          >
            <Icon name="settings" size={22} />
          </button>
        </div>
      </header>

      <main className="flex-1 -mt-6 bg-background rounded-t-panel px-5 pt-6 pb-32 flex flex-col gap-5">
        <div className="max-w-[390px] mx-auto w-full flex flex-col gap-5">
          <button
            type="button"
            onClick={() => navigate({ name: 'schedule' })}
            className="w-full text-left bg-surface border border-border-subtle rounded-card p-4 flex flex-col gap-1.5 hover:bg-surface-muted"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-label-sm text-primary">Kelas berikutnya</span>
              <Icon name="chevronRight" size={18} className="text-text-muted" />
            </div>
            {following ? (
              <>
                <h2 className="text-title-md text-text">{subjectName(state, following.subjectId) ?? 'Kelas'}</h2>
                <p className="text-body-sm text-text-secondary tabular-nums">
                  {following.startLocalTime}–{following.endLocalTime} • {following.room ?? 'Ruangan belum diisi'}
                  {following.instructorOverride ? ` • ${following.instructorOverride}` : ''}
                </p>
              </>
            ) : (
              <h2 className="text-title-md text-text">Tidak ada kelas berikutnya</h2>
            )}
          </button>

          <section className="flex flex-col gap-2.5" aria-labelledby="home-tasks">
            <div className="flex items-center justify-between">
              <h2 id="home-tasks" className="text-title-md text-text">
                Tugas terdekat
              </h2>
              <button type="button" onClick={() => navigate({ name: 'tasks' })} className="min-h-[44px] px-2 text-label-md text-primary rounded-tag">
                Lihat semua
              </button>
            </div>

            {upcoming.length === 0 ? (
              <Card className="p-4 text-center text-body-sm text-text-secondary">Semua tugas sudah selesai.</Card>
            ) : (
              <div className="flex flex-col gap-2.5">
                {upcoming.map((t) => (
                  <Card key={t.id} className="p-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => completeTask(t.id, t.title)}
                      aria-label={`Tandai ${t.title} selesai`}
                      className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 hover:bg-surface-muted"
                    >
                      <span className="w-5 h-5 rounded-md border-2 border-border-control" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate({ name: 'taskDetail', params: { id: t.id } })}
                      className="flex-1 min-w-0 text-left py-1 flex flex-col gap-0.5"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-label-lg text-text truncate">{t.title}</span>
                        {isOverdue(t.dueAt, t.status) ? <Tag tone="danger">Terlambat</Tag> : <Tag>{capitalize(t.priority)}</Tag>}
                        {t.isDemo && <Tag>Contoh</Tag>}
                      </span>
                      <span className="text-body-sm text-text-secondary truncate tabular-nums">
                        {t.subjectId ? `${subjectName(state, t.subjectId)} • ` : ''}
                        {formatDateShort(t.dueAt)} • {formatTime(new Date(t.dueAt))}
                      </span>
                    </button>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <button
            type="button"
            onClick={() => navigate({ name: 'money' })}
            className="w-full text-left bg-surface border border-border-subtle rounded-card p-4 flex flex-col gap-3 hover:bg-surface-muted"
          >
            <div className="flex items-center justify-between w-full">
              <h2 className="text-title-md text-text">Ringkasan keuangan</h2>
              <span className="text-label-sm text-text-muted">{monthLabel(ym)}</span>
            </div>
            <div className="grid grid-cols-2 gap-3 w-full">
              <div>
                <span className="text-body-sm text-text-secondary">Saldo total</span>
                <p className="text-title-md text-text tabular-nums mt-0.5">{formatRupiah(balance)}</p>
              </div>
              <div>
                <span className="text-body-sm text-text-secondary">Pengeluaran bulan ini</span>
                <p className="text-title-md text-text tabular-nums mt-0.5">{formatRupiah(sumByType(txs, 'expense'))}</p>
              </div>
            </div>
            {usage ? (
              <div className="w-full flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-body-sm">
                  <span className="text-text-secondary">Pemakaian anggaran</span>
                  <span className={usage.over ? 'font-medium text-danger tabular-nums' : 'font-medium text-text tabular-nums'}>{usage.percent}%</span>
                </div>
                <ProgressBar value={usage.percent} label="Pemakaian anggaran bulan ini" />
              </div>
            ) : (
              <span className="text-body-sm text-primary min-h-[40px] flex items-center">Belum ada anggaran bulan ini. Atur anggaran.</span>
            )}
          </button>

          <section className="flex flex-col gap-2.5" aria-labelledby="home-today">
            <div className="flex items-center justify-between">
              <h2 id="home-today" className="text-title-md text-text">
                Jadwal hari ini
              </h2>
              <button type="button" onClick={() => navigate({ name: 'schedule' })} className="min-h-[44px] px-2 text-label-md text-primary rounded-tag">
                Jadwal
              </button>
            </div>
            {today.length === 0 ? (
              <Card className="p-4 text-body-sm text-text-secondary">Tidak ada kelas lagi hari ini.</Card>
            ) : (
              <Card className="divide-y divide-border-subtle overflow-hidden">
                {today.map((c) => (
                  <div key={c.id} className="flex gap-3 p-3">
                    <span className="text-label-md text-text-secondary tabular-nums w-[88px] shrink-0">
                      {c.startLocalTime}–{c.endLocalTime}
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="text-body-md text-text">{subjectName(state, c.subjectId)}</span>
                      <span className="text-body-sm text-text-muted">
                        {[c.room, c.instructorOverride].filter(Boolean).join(' • ') || 'Ruangan belum diisi'}
                      </span>
                    </div>
                  </div>
                ))}
              </Card>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

function capitalize(s: string): string {
  return s[0].toUpperCase() + s.slice(1);
}
