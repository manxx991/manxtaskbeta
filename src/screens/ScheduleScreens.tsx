import { useMemo, useState } from 'react';
import { useStore } from '../store/store';
import { alive, subjectName } from '../core/finance';
import { activeSubjects, classesForDay, collisions } from '../core/study';
import { dayName } from '../core/format';
import { uid } from '../core/id';
import {
  REMINDER_NOTIFICATION_NOTE,
  formatReminderLabel,
  scheduleReminderChoices,
} from '../core/reminders';
import { createClass, deleteClass, updateClass, type ClassInput } from '../core/commands/scheduleCommands';
import { Button, Card, Dialog, EmptyState, Field, HeroHeader, Panel, SelectInput, Tag, TextInput } from '../components/ui';
import { Icon } from '../components/Icon';
import type { Route } from '../infrastructure/web/router';
import type { Weekday } from '../core/types';

const weekdays: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

export function ScheduleScreen({ navigate }: { navigate: (r: Route) => void }) {
  const { state } = useStore();
  const [day, setDay] = useState<Weekday>(() => new Date().getDay() as Weekday);
  const [view, setView] = useState<'hari' | 'minggu'>('hari');
  const classes = classesForDay(state, day);
  const hasAny = alive(state.classes).length > 0;

  const week = weekdays.map((d) => ({ d, items: classesForDay(state, d) }));

  return (
    <div className="flex flex-col min-h-full">
      <header className="bg-surface border-b border-border-subtle">
        <div className="max-w-[390px] mx-auto w-full px-5 pt-5 pb-3 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-headline-lg text-text">Jadwal</h1>
            <button
              type="button"
              onClick={() => navigate({ name: 'profile' })}
              aria-label="Profil dan pengaturan"
              className="w-12 h-12 rounded-full inline-flex items-center justify-center text-text-secondary hover:bg-surface-muted"
            >
              <Icon name="settings" size={22} />
            </button>
          </div>
          <div className="inline-flex self-start rounded-button bg-surface-muted p-1" role="group" aria-label="Tampilan jadwal">
            {(['hari', 'minggu'] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={`min-h-[40px] px-3 rounded-input text-label-md ${view === v ? 'bg-surface text-text shadow-sm' : 'text-text-secondary'}`}
              >
                {v === 'hari' ? 'Harian' : 'Mingguan'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 bg-background px-5 py-4 pb-32 flex flex-col gap-4">
        <div className="max-w-[390px] mx-auto w-full flex flex-col gap-4">
          {view === 'hari' ? (
            <>
              <div className="-mx-5 px-5 overflow-x-auto" role="group" aria-label="Pilih hari">
                <div className="flex gap-2 min-w-max">
                  {weekdays.map((d) => {
                    const active = d === day;
                    const sample = new Date(2026, 0, 4 + d);
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDay(d)}
                        className={`min-w-[56px] min-h-[64px] rounded-card flex flex-col items-center justify-center gap-0.5 border ${
                          active ? 'bg-primary-container border-primary text-on-primary-container' : 'bg-surface border-border-subtle text-text-secondary'
                        }`}
                      >
                        <span className="text-label-sm">{sample.toLocaleDateString('id-ID', { weekday: 'short' })}</span>
                        <span className="text-title-md">{sample.getDate()}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {!hasAny ? (
                <EmptyState
                  icon="calendar"
                  title="Belum ada jadwal"
                  action={
                    <button type="button" onClick={() => navigate({ name: 'classForm' })} className="min-h-[48px] px-3 text-label-md text-primary">
                      Tambah jadwal
                    </button>
                  }
                />
              ) : classes.length === 0 ? (
                <Card className="p-5 text-body-md text-text-secondary">Belum ada jadwal pada {dayName(new Date(2026, 0, 4 + day))}.</Card>
              ) : (
                <Card className="divide-y divide-border-subtle overflow-hidden">
                  {classes.map((c) => (
                    <button key={c.id} type="button" onClick={() => navigate({ name: 'classDetail', params: { id: c.id } })} className="w-full flex gap-3 p-3 text-left hover:bg-surface-muted">
                      <div className="flex flex-col items-start w-[88px] shrink-0 tabular-nums">
                        <span className="text-label-md text-text">{c.startLocalTime}</span>
                        <span className="text-body-sm text-text-muted">{c.endLocalTime}</span>
                      </div>
                      <div className="flex flex-col min-w-0 flex-1">
                        <span className="text-body-md text-text flex items-center gap-2">
                          {subjectName(state, c.subjectId) ?? 'Kelas'}
                          {c.isDemo && <Tag>Contoh</Tag>}
                        </span>
                        <span className="text-body-sm text-text-muted break-words">
                          {[c.room, c.instructorOverride].filter(Boolean).join(' • ') || 'Ruangan belum diisi'}
                        </span>
                      </div>
                      <Icon name="chevronRight" size={18} className="text-text-muted mt-1" />
                    </button>
                  ))}
                </Card>
              )}
            </>
          ) : (
            <div className="flex flex-col gap-4">
              {week.map(({ d, items }) => (
                <section key={d} className="flex flex-col gap-2" aria-label={dayName(new Date(2026, 0, 4 + d))}>
                  <h2 className="text-title-md text-text">{dayName(new Date(2026, 0, 4 + d))}</h2>
                  {items.length === 0 ? (
                    <p className="text-body-sm text-text-muted pl-1">Belum ada jadwal.</p>
                  ) : (
                    <Card className="divide-y divide-border-subtle overflow-hidden">
                      {items.map((c) => (
                        <div key={c.id} className="flex gap-3 p-3">
                          <span className="text-label-md text-text-secondary tabular-nums w-[88px] shrink-0">
                            {c.startLocalTime}–{c.endLocalTime}
                          </span>
                          <div className="flex flex-col min-w-0">
                            <span className="text-body-md text-text flex items-center gap-2">
                              {subjectName(state, c.subjectId)}
                              {c.isDemo && <Tag>Contoh</Tag>}
                            </span>
                            <span className="text-body-sm text-text-muted break-words">{[c.room, c.instructorOverride].filter(Boolean).join(' • ') || 'Ruangan belum diisi'}</span>
                          </div>
                        </div>
                      ))}
                    </Card>
                  )}
                </section>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export function ClassDetailScreen({ id, navigate }: { id: string; navigate: (r: Route) => void }) {
  const { state, update } = useStore();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const c = state.classes.find((x) => x.id === id && !x.deletedAt);
  if (!c) {
    return (
      <div className="flex flex-col min-h-full">
        <HeroHeader back={() => navigate({ name: 'schedule' })} title="Detail jadwal" />
        <Panel>
          <Card className="p-5 text-body-md text-text-secondary">Jadwal ini sudah dihapus atau tidak ditemukan.</Card>
        </Panel>
      </div>
    );
  }
  const clash = collisions(state, c);
  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader back={() => navigate({ name: 'schedule' })} title="Detail jadwal" />
      <Panel>
        <div className="flex flex-col gap-1 px-1">
          <span className="text-body-sm text-text-muted">{dayName(new Date(2026, 0, 4 + c.weekday))}</span>
          <h1 className="text-headline-lg text-text inline-flex items-center gap-2">
            {subjectName(state, c.subjectId)}
            {c.isDemo && <Tag>Contoh</Tag>}
          </h1>
          <span className="text-body-md text-text-secondary tabular-nums">
            {c.startLocalTime}–{c.endLocalTime}
          </span>
        </div>

        <Card className="p-5 flex flex-col gap-4">
          <Row label="Ruangan">{c.room || 'Belum diisi'}</Row>
          <Row label="Guru/dosen">{c.instructorOverride || 'Belum diisi'}</Row>
          <Row label="Pengingat">{formatReminderLabel(c.reminderLeadMinutes)}</Row>
          <Row label="Berulang">Setiap minggu</Row>
        </Card>

        {c.reminderLeadMinutes ? (
          <Card className="p-4 flex flex-col gap-1">
            <span className="text-body-sm text-warning">{REMINDER_NOTIFICATION_NOTE}</span>
          </Card>
        ) : null}

        {clash.length > 0 && (
          <Card className="p-4 bg-warning-container border-warning/40 flex flex-col gap-1">
            <span className="text-label-md text-warning inline-flex items-center gap-1.5">
              <Icon name="warning" size={18} /> Benturan jadwal
            </span>
            {clash.map((x) => (
              <span key={x.other.id} className="text-body-sm text-warning">
                {subjectName(state, x.other.subjectId)} {x.start}–{x.end} bertabrakan dengan kelas ini.
              </span>
            ))}
          </Card>
        )}

        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => navigate({ name: 'classForm', params: { id: c.id } })}>
            Edit jadwal
          </Button>
          <Button variant="destructive" onClick={() => setConfirmDelete(true)} aria-label="Hapus jadwal">
            <Icon name="trash" size={20} />
          </Button>
        </div>
      </Panel>

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Hapus jadwal ini?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                const result = await update((s) => deleteClass(s, c.id, new Date().toISOString()));
                if (result === 'saved') navigate({ name: 'schedule' });
              }}
            >
              Hapus
            </Button>
          </>
        }
      >
        {subjectName(state, c.subjectId)} hari {dayName(new Date(2026, 0, 4 + c.weekday))} pukul {c.startLocalTime} akan dihapus.
      </Dialog>
    </div>
  );
}

export function ClassFormScreen({ id, navigate }: { id?: string; navigate: (r: Route) => void }) {
  const { state, update } = useStore();
  const editing = useMemo(() => state.classes.find((c) => c.id === id && !c.deletedAt), [state.classes, id]);
  const [draftId] = useState(() => uid());
  const ownerUid = state.currentUserId ?? '';
  const [subjectId, setSubjectId] = useState(editing?.subjectId ?? '');
  const [weekday, setWeekday] = useState<Weekday>(editing?.weekday ?? 1);
  const [start, setStart] = useState(editing?.startLocalTime ?? '08:00');
  const [end, setEnd] = useState(editing?.endLocalTime ?? '09:40');
  const [room, setRoom] = useState(editing?.room ?? '');
  const [instructor, setInstructor] = useState(editing?.instructorOverride ?? '');
  const [reminder, setReminder] = useState(editing?.reminderLeadMinutes ? String(editing.reminderLeadMinutes) : '0');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState('');
  const [clashAck, setClashAck] = useState(false);

  const subjects = activeSubjects(state);
  const reminderOptions = scheduleReminderChoices(editing?.reminderLeadMinutes);
  const reminderValue = Number(reminder) || 0;

  const clash = collisions(state, { id: editing?.id ?? 'baru', weekday, startLocalTime: start, endLocalTime: end });
  const validRange = end > start;

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (!subjectId) e.subject = 'Mata pelajaran/kuliah perlu dipilih';
    if (!validRange) e.end = 'Waktu selesai harus setelah waktu mulai';
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    const ts = new Date().toISOString();
    const input: ClassInput = {
      subjectId,
      weekday,
      startLocalTime: start,
      endLocalTime: end,
      room,
      instructorOverride: instructor,
      reminderLeadMinutes: Number(reminder) || undefined,
    };
    const result = await update((s) => (editing ? updateClass(s, editing.id, input, ts) : createClass(s, ownerUid, draftId, input, ts)));
    if (result !== 'saved') {
      setSaveError('Belum tersimpan: penyimpanan perangkat gagal. Isian tetap dipertahankan.');
      return;
    }
    navigate({ name: 'schedule' });
  }

  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader back={() => navigate({ name: 'schedule' })} title={editing ? 'Edit jadwal' : 'Tambah jadwal'} />
      <Panel>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <Card className="p-5 flex flex-col gap-4">
            <Field label="Mata pelajaran/kuliah" htmlFor="subject" error={errors.subject} hint={subjects.length === 0 ? 'Belum ada pelajaran. Tambahkan dulu dari Profil.' : undefined}>
              <SelectInput id="subject" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                <option value="">Pilih pelajaran</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </SelectInput>
            </Field>

            <Field label="Hari" htmlFor="weekday">
              <SelectInput id="weekday" value={weekday} onChange={(e) => setWeekday(Number(e.target.value) as Weekday)}>
                {weekdays.map((d) => (
                  <option key={d} value={d}>
                    {dayName(new Date(2026, 0, 4 + d))}
                  </option>
                ))}
              </SelectInput>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Waktu mulai" htmlFor="start">
                <TextInput id="start" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
              </Field>
              <Field label="Waktu selesai" htmlFor="end" error={errors.end}>
                <TextInput id="end" type="time" value={end} invalid={!validRange} onChange={(e) => setEnd(e.target.value)} />
              </Field>
            </div>

            <Field label="Ruangan" htmlFor="room">
              <TextInput id="room" value={room} onChange={(e) => setRoom(e.target.value)} placeholder="Contoh: Lab 02" />
            </Field>

            <Field label="Nama guru/dosen" htmlFor="instructor">
              <TextInput id="instructor" value={instructor} onChange={(e) => setInstructor(e.target.value)} placeholder="Opsional" />
            </Field>

            <Field label="Pengingat" htmlFor="reminder" hint="Preferensi saja; pengiriman notifikasi Android dijadwalkan pada Phase 7C.">
              <SelectInput id="reminder" value={reminder} onChange={(e) => setReminder(e.target.value)}>
                {reminderOptions.map((option) => (
                  <option key={option.value} value={String(option.value)}>
                    {option.label}
                  </option>
                ))}
              </SelectInput>
            </Field>
            {reminderValue > 0 && (
              <p className="text-body-sm text-warning">{REMINDER_NOTIFICATION_NOTE}</p>
            )}
          </Card>

          {clash.length > 0 && validRange && (
            <Card className="p-4 bg-warning-container border-warning/40 flex flex-col gap-2">
              <span className="text-label-md text-warning inline-flex items-center gap-1.5">
                <Icon name="warning" size={18} /> Benturan jadwal
              </span>
              {clash.map((x) => (
                <span key={x.other.id} className="text-body-sm text-warning">
                  {subjectName(state, x.other.subjectId)} {x.other.startLocalTime}–{x.other.endLocalTime} bertabrakan pada {x.start}–{x.end}.
                </span>
              ))}
              <label className="flex items-center gap-2 min-h-[48px] text-body-sm text-warning">
                <input type="checkbox" checked={clashAck} onChange={(e) => setClashAck(e.target.checked)} className="w-5 h-5 accent-[var(--c-warning)]" />
                Tetap simpan meski benturan
              </label>
            </Card>
          )}

          <Button type="submit" disabled={clash.length > 0 && validRange && !clashAck}>
            Simpan jadwal
          </Button>
          {saveError && (
            <p role="alert" className="text-body-sm text-danger bg-danger-container rounded-input px-3 py-2">
              {saveError}
            </p>
          )}
        </form>
      </Panel>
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
