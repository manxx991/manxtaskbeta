import { useMemo, useState } from 'react';
import { useStore } from '../store/store';
import { activeSubjects } from '../core/study';
import { localDateKey } from '../core/id';
import { upsertById } from '../core/upsert';
import { Button, Card, Chip, Dialog, Field, HeroHeader, Panel, SelectInput, TextArea, TextInput } from '../components/ui';
import type { Route } from '../lib/router';
import type { Priority } from '../core/types';

export function TaskFormScreen({ id, navigate }: { id?: string; navigate: (r: Route) => void }) {
  const { state, update } = useStore();
  const editing = useMemo(() => state.tasks.find((t) => t.id === id && !t.deletedAt), [state.tasks, id]);
  const [draftId] = useState(() => crypto.randomUUID());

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

  function back() {
    if (isDirty) setDirtyExit(true);
    else navigate({ name: 'tasks' });
  }

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (!title.trim()) e.title = 'Judul tugas perlu diisi';
    const due = new Date(`${date}T${time}`);
    if (Number.isNaN(due.getTime())) e.due = 'Tanggal atau waktu belum valid';
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    const ts = new Date().toISOString();
    const dueAt = due.toISOString();
    const status = update((s) => {
      if (editing) {
        return {
          ...s,
          tasks: s.tasks.map((t) =>
            t.id === editing.id
              ? {
                  ...t,
                  title: title.trim(),
                  subjectId: subjectId || undefined,
                  dueAt,
                  priority,
                  notes: notes.trim() || undefined,
                  reminderLeadMinutes: Number(reminder) || undefined,
                  updatedAt: ts,
                }
              : t,
          ),
        };
      }
      return {
        ...s,
        tasks: upsertById(s.tasks, {
          id: draftId,
          ownerUid: s.currentUserId ?? '',
          createdAt: ts,
          updatedAt: ts,
          title: title.trim(),
          subjectId: subjectId || undefined,
          dueAt,
          priority,
          status: 'belum',
          notes: notes.trim() || undefined,
          reminderLeadMinutes: Number(reminder) || undefined,
        }),
      };
    });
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

            <Field label="Pengingat" htmlFor="reminder" hint="Interval final belum diputuskan; contoh 15, 30, 60 menit.">
              <SelectInput id="reminder" value={reminder} onChange={(e) => setReminder(e.target.value)}>
                <option value="0">Nonaktif</option>
                <option value="15">15 menit sebelum</option>
                <option value="30">30 menit sebelum</option>
                <option value="60">1 jam sebelum</option>
              </SelectInput>
            </Field>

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
