import { useMemo, useState } from 'react';
import { useStore } from '../store/store';
import { activeSubjects } from '../core/study';
import { localDateKey, uid } from '../core/id';
import { createTask, updateTask, type TaskInput } from '../core/commands/taskCommands';
import {
  REMINDER_NOTIFICATION_NOTE,
  isReminderTimePassed,
  taskReminderChoices,
} from '../core/reminders';
import { Button, Card, Chip, Dialog, Field, HeroHeader, Panel, SelectInput, TextArea, TextInput } from '../components/ui';
import type { Route } from '../infrastructure/web/router';
import type { Priority } from '../core/types';

export function TaskFormScreen({ id, navigate }: { id?: string; navigate: (r: Route) => void }) {
  const { state, update } = useStore();
  const editing = useMemo(() => state.tasks.find((t) => t.id === id && !t.deletedAt), [state.tasks, id]);
  const [draftId] = useState(() => uid());
  const ownerUid = state.currentUserId ?? '';

  const [title, setTitle] = useState(editing?.title ?? '');
  const [subjectId, setSubjectId] = useState(editing?.subjectId ?? '');
  const [date, setDate] = useState(editing ? localDateKey(new Date(editing.dueAt)) : localDateKey(new Date()));
  const [time, setTime] = useState(editing ? `${`${new Date(editing.dueAt).getHours()}`.padStart(2, '0')}:${`${new Date(editing.dueAt).getMinutes()}`.padStart(2, '0')}` : '23:59');
  const [priority, setPriority] = useState<Priority>(editing?.priority ?? 'sedang');
  const [reminder, setReminder] = useState(editing?.reminderLeadMinutes ? String(editing.reminderLeadMinutes) : '0');
  const [notes, setNotes] = useState(editing?.notes ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dirtyExit, setDirtyExit] = useState(false);
  const [saved, setSaved] = useState<'saved' | 'failed' | null>(null);

  const subjects = activeSubjects(state);
  const isDirty = title !== (editing?.title ?? '') || notes !== (editing?.notes ?? '') || subjectId !== (editing?.subjectId ?? '');
  const reminderOptions = taskReminderChoices(editing?.reminderLeadMinutes);
  const reminderValue = Number(reminder) || 0;
  const duePreview = new Date(`${date}T${time}`);
  const reminderPassed =
    reminderValue > 0 &&
    !Number.isNaN(duePreview.getTime()) &&
    isReminderTimePassed(duePreview.toISOString(), reminderValue);

  function back() {
    if (isDirty) setDirtyExit(true);
    else navigate({ name: 'tasks' });
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (!title.trim()) e.title = 'Judul tugas perlu diisi';
    const due = new Date(`${date}T${time}`);
    if (Number.isNaN(due.getTime())) e.due = 'Tanggal atau waktu belum valid';
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    const ts = new Date().toISOString();
    const input: TaskInput = {
      title,
      subjectId,
      dueAt: due.toISOString(),
      priority,
      notes,
      reminderLeadMinutes: Number(reminder) || undefined,
    };
    const status = await update((s) => (editing ? updateTask(s, editing.id, input, ts) : createTask(s, ownerUid, draftId, input, ts)));
    if (status === 'failed') {
      setSaved('failed');
      return;
    }
    navigate({ name: 'tasks' });
  }

  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader back={back} title={editing ? 'Edit tugas' : 'Tambah tugas'} />
      <Panel>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <Card className="p-5 flex flex-col gap-4">
            <Field label="Judul tugas" htmlFor="title" error={errors.title}>
              <TextInput id="title" value={title} invalid={!!errors.title} onChange={(e) => setTitle(e.target.value)} placeholder="Contoh: Latihan percabangan" />
            </Field>

            <Field label="Mata pelajaran/kuliah" htmlFor="subject" hint={subjects.length === 0 ? 'Belum ada pelajaran. Tambah dari Profil atau biarkan kosong.' : undefined}>
              <SelectInput id="subject" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                <option value="">Tanpa pelajaran</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </SelectInput>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Tenggat tanggal" htmlFor="date">
                <TextInput id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
              <Field label="Tenggat waktu" htmlFor="time" error={errors.due}>
                <TextInput id="time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
              </Field>
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="text-label-md text-text mb-1">Prioritas</legend>
              <div className="flex gap-2">
                {(['rendah', 'sedang', 'tinggi'] as const).map((p) => (
                  <Chip key={p} selected={priority === p} onClick={() => setPriority(p)}>
                    {p[0].toUpperCase() + p.slice(1)}
                  </Chip>
                ))}
              </div>
            </fieldset>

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
              <div className="flex flex-col gap-1">
                {reminderPassed && (
                  <p role="alert" className="text-body-sm text-danger">
                    Waktu pengingat sudah terlewati untuk tenggat ini. Pilih pengingat yang lebih singkat atau ubah tenggat.
                  </p>
                )}
                <p className="text-body-sm text-warning">{REMINDER_NOTIFICATION_NOTE}</p>
              </div>
            )}

            <Field label="Catatan" htmlFor="notes">
              <TextArea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opsional" />
            </Field>
          </Card>

          {saved === 'failed' && (
            <p role="alert" className="text-body-sm text-danger bg-danger-container rounded-input px-3 py-2">
              Belum tersimpan: penyimpanan perangkat gagal. Isian tetap dipertahankan.
            </p>
          )}

          <Button type="submit">Simpan tugas</Button>
        </form>
      </Panel>

      <Dialog
        open={dirtyExit}
        onClose={() => setDirtyExit(false)}
        title="Perubahan belum disimpan"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDirtyExit(false)}>
              Tetap mengedit
            </Button>
            <Button variant="destructive" onClick={() => navigate({ name: 'tasks' })}>
              Keluar tanpa menyimpan
            </Button>
          </>
        }
      >
        Isian yang sudah diketik akan hilang jika keluar sekarang.
      </Dialog>
    </div>
  );
}
