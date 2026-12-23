import { useState } from 'react';
import { useStore } from '../store/store';
import { alive } from '../core/finance';
import { formatDateTime } from '../core/format';
import { pendingCount } from '../core/commit';
import { upsertById } from '../core/upsert';
import { Button, Card, Dialog, Field, HeroHeader, Panel, Tag, TextInput } from '../components/ui';
import { Icon } from '../components/Icon';
import type { Route } from '../lib/router';
import type { StudentType, ThemePreference } from '../core/types';

export function ProfileScreen({ navigate }: { navigate: (r: Route) => void }) {
  const { state, user, signOut, seedDemo, removeDemo, hasDemoData } = useStore();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [demoRemoveOpen, setDemoRemoveOpen] = useState(false);
  const [demoMessage, setDemoMessage] = useState('');
  const pending = pendingCount(state);
  const themeLabel = state.settings.themePreference === 'system' ? 'Ikuti sistem' : state.settings.themePreference === 'light' ? 'Terang' : 'Gelap';
  const name = user?.displayName ?? 'Pengguna';

  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader back={() => navigate({ name: 'home' })} title="Profil dan pengaturan" />
      <Panel>
        <div className="flex items-center gap-3 px-1">
          <span className="w-14 h-14 rounded-full bg-primary text-on-primary inline-flex items-center justify-center text-title-md">{initials(name)}</span>
          <div className="flex flex-col min-w-0">
            <span className="text-title-md text-text truncate">{name}</span>
            <span className="text-body-sm text-text-secondary truncate">{user?.email ?? 'Belum masuk'}</span>
          </div>
        </div>

        <section className="flex flex-col gap-2" aria-label="Akun">
          <h2 className="text-label-md text-text-muted px-1">Akun</h2>
          <Card className="divide-y divide-border-subtle overflow-hidden">
            <SettingsRow icon="user" label="Profil awal" value={user?.studentType === 'siswa' ? 'Siswa' : 'Mahasiswa'} onClick={() => navigate({ name: 'profileSetup' })} />
            <SettingsRow icon="book" label="Mata pelajaran/kuliah" value={`${alive(state.subjects).length} data`} onClick={() => navigate({ name: 'subjects' })} />
          </Card>
        </section>

        <section className="flex flex-col gap-2" aria-label="Tampilan">
          <h2 className="text-label-md text-text-muted px-1">Tampilan</h2>
          <Card className="divide-y divide-border-subtle overflow-hidden">
            <SettingsRow icon="sun" label="Tema" value={themeLabel} onClick={() => navigate({ name: 'theme' })} />
            <SettingsRow icon="bell" label="Pengingat" value={state.settings.notificationPermission === 'granted' ? (state.settings.remindersEnabled ? 'Aktif' : 'Nonaktif') : 'Belum diizinkan'} onClick={() => navigate({ name: 'reminders' })} />
            <SettingsRow icon="refresh" label="Sinkronisasi" value={pending > 0 ? `${pending} tersimpan lokal` : 'Tersimpan lokal'} onClick={() => navigate({ name: 'sync' })} />
            <SettingsRow
              icon="info"
              label={hasDemoData ? 'Hapus data contoh' : 'Muat data contoh'}
              value={hasDemoData ? 'Batch contoh aktif' : 'Akun kosong'}
              onClick={() => {
                setDemoMessage('');
                if (hasDemoData) setDemoRemoveOpen(true);
                else setDemoOpen(true);
              }}
            />
          </Card>
        </section>

        <Button variant="secondary" onClick={() => setLogoutOpen(true)}>
          <Icon name="logout" size={20} /> Keluar akun
        </Button>

        <p className="text-label-sm text-text-muted text-center px-4">
          ManxTask 0.1.0 • Data disimpan di perangkat ini.
        </p>
      </Panel>

      <Dialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        title={pending > 0 ? 'Masih ada perubahan belum tersinkron' : 'Keluar dari akun?'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setLogoutOpen(false)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                await signOut();
                navigate({ name: 'home' });
              }}
            >
              {pending > 0 ? 'Keluar tanpa mengirim' : 'Keluar'}
            </Button>
          </>
        }
      >
        {pending > 0
          ? 'Perubahan tersimpan lokal untuk akun ini dan tetap menunggu. Tidak ada server cloud pada versi ini, jadi tidak ada yang dikirim saat keluar.'
          : 'Data akun tetap tersimpan di perangkat ini dan hanya tampil setelah masuk dengan akun yang sama.'}
      </Dialog>

      <Dialog
        open={demoOpen}
        onClose={() => setDemoOpen(false)}
        title="Muat data contoh ke akun ini?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDemoOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={() => {
                const result = seedDemo();
                if (!result.ok) {
                  setDemoMessage(result.message);
                  return;
                }
                setDemoOpen(false);
                setDemoMessage('');
                navigate({ name: 'home' });
              }}
            >
              Muat data contoh
            </Button>
          </>
        }
      >
        Contoh hanya dimuat bila akun ini kosong dan belum punya saldo awal, supaya data nyata tidak tertimpa. Setiap entri diberi penanda Contoh dan bisa dihapus
        lagi dalam batch yang sama.
        {demoMessage && (
          <span role="alert" className="block mt-2 text-danger">
            {demoMessage}
          </span>
        )}
      </Dialog>

      <Dialog
        open={demoRemoveOpen}
        onClose={() => setDemoRemoveOpen(false)}
        title="Hapus semua data contoh?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDemoRemoveOpen(false)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                const result = removeDemo();
                if (!result.ok) {
                  setDemoMessage(result.message);
                  return;
                }
                setDemoRemoveOpen(false);
                setDemoMessage('');
              }}
            >
              Hapus data contoh
            </Button>
          </>
        }
      >
        Hanya entri contoh milik akun ini yang dihapus. Data buatanmu dan data akun lain tidak diubah.
        {demoMessage && (
          <span role="alert" className="block mt-2 text-danger">
            {demoMessage}
          </span>
        )}
      </Dialog>
    </div>
  );
}

function SettingsRow({ icon, label, value, onClick }: { icon: string; label: string; value: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="w-full min-h-[56px] px-4 py-2 flex items-center gap-3 text-left hover:bg-surface-muted">
      <Icon name={icon} size={22} className="text-text-secondary" />
      <span className="flex-1 text-body-md text-text">{label}</span>
      <span className="text-body-sm text-text-muted">{value}</span>
      <Icon name="chevronRight" size={18} className="text-text-muted" />
    </button>
  );
}

export function ThemeScreen({ navigate }: { navigate: (r: Route) => void }) {
  const { state, update } = useStore();
  const options: { key: ThemePreference; label: string; description: string }[] = [
    { key: 'system', label: 'Ikuti sistem', description: 'Mengikuti pengaturan tema HP.' },
    { key: 'light', label: 'Terang', description: 'Latar putih kebiruan.' },
    { key: 'dark', label: 'Gelap', description: 'Latar navy gelap.' },
  ];
  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader back={() => navigate({ name: 'profile' })} title="Tampilan" />
      <Panel>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-label-md text-text-muted px-1 mb-1">Pilih tema</legend>
          {options.map((o) => (
            <label
              key={o.key}
              className={`clickable flex items-center gap-3 p-4 rounded-card border bg-surface ${
                state.settings.themePreference === o.key ? 'border-primary' : 'border-border-subtle'
              }`}
            >
              <input
                type="radio"
                name="theme"
                value={o.key}
                checked={state.settings.themePreference === o.key}
                onChange={() => update((s) => ({ ...s, settings: { ...s.settings, themePreference: o.key } }))}
                className="w-5 h-5 accent-[var(--c-primary)]"
              />
              <span className="flex flex-col flex-1">
                <span className="text-body-md text-text">{o.label}</span>
                <span className="text-body-sm text-text-muted">{o.description}</span>
              </span>
              <ThemeSwatch preference={o.key} />
            </label>
          ))}
        </fieldset>
        <p className="text-body-sm text-text-muted px-1">Pilihan disimpan di perangkat dan tetap berlaku offline.</p>
      </Panel>
    </div>
  );
}

function ThemeSwatch({ preference }: { preference: ThemePreference }) {
  const dark = preference === 'dark';
  return (
    <span className={`w-10 h-10 rounded-input border flex items-center justify-center ${dark ? 'bg-[#0B1220] border-[#2A3A53]' : preference === 'system' ? 'bg-gradient-to-br from-[#FFFFFF] to-[#0B1220] border-border-subtle' : 'bg-[#F8FAFC] border-[#E2E8F0]'}`} aria-hidden="true">
      <Icon name={preference === 'system' ? 'monitor' : dark ? 'moon' : 'sun'} size={18} className={dark ? 'text-[#60A5FA]' : 'text-[#2563EB]'} />
    </span>
  );
}

export function ReminderScreen({ navigate }: { navigate: (r: Route) => void }) {
  const { state, update } = useStore();
  const permission = state.settings.notificationPermission;
  const [message, setMessage] = useState('');

  async function ask() {
    if (!('Notification' in window)) {
      setMessage('Peramban ini tidak mendukung notifikasi.');
      return;
    }
    const result = await Notification.requestPermission();
    update((s) => ({ ...s, settings: { ...s.settings, notificationPermission: result === 'granted' ? 'granted' : 'denied', remindersEnabled: result === 'granted' } }));
    if (result !== 'granted') setMessage('Izin ditolak. Pengingat belum aktif, tapi pengelolaan data tetap berjalan.');
  }

  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader back={() => navigate({ name: 'profile' })} title="Pengingat" />
      <Panel>
        <Card className="p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Icon name="bell" size={22} className="text-text-secondary" />
            <span className="text-title-md text-text">{permission === 'granted' ? 'Pengingat aktif' : 'Pengingat belum aktif'}</span>
          </div>
          <p className="text-body-md text-text-secondary">
            {permission === 'granted'
              ? 'Notifikasi tugas dan kelas dijadwalkan secara lokal di perangkat ini.'
              : 'Pengingat tugas dan kelas membutuhkan izin notifikasi dari peramban atau sistem.'}
          </p>
          {permission !== 'granted' && (
            <Button onClick={ask}>Aktifkan pengingat</Button>
          )}
          {permission === 'granted' && (
            <label className="flex items-center gap-3 min-h-[48px]">
              <input
                type="checkbox"
                checked={state.settings.remindersEnabled}
                onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, remindersEnabled: e.target.checked } }))}
                className="w-5 h-5 accent-[var(--c-primary)]"
              />
              <span className="text-body-md text-text">Pengingat tugas dan kelas</span>
            </label>
          )}
          {message && <p role="status" className="text-body-sm text-danger">{message}</p>}
          <p className="text-body-sm text-text-muted">
            Interval dan jumlah pengingat per item masih bisa diatur dari formulir tugas atau jadwal.
          </p>
        </Card>
      </Panel>
    </div>
  );
}

export function SyncScreen({ navigate }: { navigate: (r: Route) => void }) {
  const { state } = useStore();
  const pending = state.syncQueue.filter((q) => q.state === 'pending').sort((a, b) => b.localSequence - a.localSequence);
  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader back={() => navigate({ name: 'profile' })} title="Sinkronisasi" />
      <Panel>
        <Card className="p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Icon name="cloudCheck" size={22} className="text-text-secondary" />
            <span className="text-title-md text-text">Tersimpan lokal</span>
          </div>
          <p className="text-body-md text-text-secondary">
            Cloud belum terhubung pada versi ini. Perubahan di bawah tersimpan di perangkat ini untuk akun yang sedang aktif dan belum dikirim ke server mana pun.
          </p>
          <p className="text-body-sm text-text-muted">Perubahan terakhir: {formatDateTime(pending[0]?.payload && typeof pending[0].payload === 'object' && 'updatedAt' in pending[0].payload ? String((pending[0].payload as { updatedAt?: unknown }).updatedAt ?? '') : new Date().toISOString())}</p>
          <p className="text-body-sm text-text-muted">Antrean tetap ada setelah halaman dimuat ulang dan tidak pernah ditandai tersinkron tanpa pengakuan server.</p>
        </Card>

        <Card className="p-5 flex flex-col gap-2">
          <h2 className="text-title-md text-text">Antrean akun ini</h2>
          {pending.length === 0 ? (
            <p className="text-body-sm text-text-secondary">Tidak ada perubahan yang menunggu pengiriman.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {pending.slice(0, 8).map((op) => (
                <li key={op.operationId} className="flex items-center justify-between gap-3 text-body-sm">
                  <span className="text-text-secondary">
                    {op.entityType} • {op.operationKind}
                  </span>
                  <span className="text-text-muted tabular-nums">#{op.localSequence}</span>
                </li>
              ))}
              {pending.length > 8 && <li className="text-body-sm text-text-muted">+{pending.length - 8} perubahan lain</li>}
            </ul>
          )}
        </Card>

        <Card className="p-5 flex flex-col gap-2">
          <h2 className="text-title-md text-text">Pemeriksaan data</h2>
          <p className="text-body-sm text-text-secondary">Jumlah data akun ini:</p>
          <ul className="text-body-sm text-text-secondary flex flex-col gap-1">
            <li>Tugas: {alive(state.tasks).length}</li>
            <li>Jadwal: {alive(state.classes).length}</li>
            <li>Pelajaran: {alive(state.subjects).length}</li>
            <li>Transaksi: {alive(state.transactions).length}</li>
            <li>Transfer: {alive(state.transfers).length}</li>
            <li>Kategori: {alive(state.categories).length}</li>
            <li>Anggaran: {alive(state.budgets).length}</li>
          </ul>
          <p className="text-body-sm text-text-muted">Menghapus data peramban menghapus catatan lokal ini; belum ada cadangan cloud.</p>
        </Card>
      </Panel>
    </div>
  );
}

export function ProfileSetupScreen({ navigate }: { navigate: (r: Route) => void }) {
  const { user, update } = useStore();
  const [name, setName] = useState(user?.displayName ?? '');
  const [studentType, setStudentType] = useState<StudentType>(user?.studentType ?? 'mahasiswa');
  const [error, setError] = useState('');
  const [saveError, setSaveError] = useState('');

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!name.trim()) {
      setError('Nama panggilan perlu diisi');
      return;
    }
    const ts = new Date().toISOString();
    const result = update((s) => ({
      ...s,
      users: s.users.map((u) => (u.id === s.currentUserId ? { ...u, displayName: name.trim(), studentType, updatedAt: ts } : u)),
    }));
    if (result !== 'saved') {
      setSaveError('Belum tersimpan: penyimpanan perangkat gagal. Isian tetap dipertahankan.');
      return;
    }
    navigate({ name: 'profile' });
  }

  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader back={() => navigate({ name: 'profile' })} title="Profil awal" />
      <Panel>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Card className="p-5 flex flex-col gap-4">
            <Field label="Nama panggilan" htmlFor="pname" error={error}>
              <TextInput id="pname" value={name} invalid={!!error} onChange={(e) => setName(e.target.value)} />
            </Field>
            <fieldset className="flex flex-col gap-2">
              <legend className="text-label-md text-text mb-1">Profil</legend>
              {(['siswa', 'mahasiswa'] as const).map((t) => (
                <label key={t} className="clickable flex items-center gap-3 min-h-[52px] px-4 rounded-input border border-border-subtle bg-surface">
                  <input type="radio" name="studentType" checked={studentType === t} onChange={() => setStudentType(t)} className="w-5 h-5 accent-[var(--c-primary)]" />
                  <span className="flex flex-col">
                    <span className="text-body-md text-text">{t === 'siswa' ? 'Siswa' : 'Mahasiswa'}</span>
                    <span className="text-body-sm text-text-muted">{t === 'siswa' ? 'Istilah: mata pelajaran, guru.' : 'Istilah: mata kuliah, dosen.'}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <p className="text-body-sm text-text-muted">Pilihan ini hanya menyesuaikan istilah tampilan. Ketiga modul tetap sama.</p>
          </Card>
          {saveError && (
            <p role="alert" className="text-body-sm text-danger bg-danger-container rounded-input px-3 py-2">
              {saveError}
            </p>
          )}
          <Button type="submit">Simpan profil</Button>
        </form>
      </Panel>
    </div>
  );
}

export function SubjectsScreen({ navigate }: { navigate: (r: Route) => void }) {
  const { state, user } = useStore();
  const subjects = alive(state.subjects);
  const siswa = user?.studentType === 'siswa';
  const term = siswa ? 'Mata pelajaran' : 'Mata kuliah';
  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader back={() => navigate({ name: 'profile' })} title={term} />
      <Panel>
        {subjects.length === 0 ? (
          <Card className="p-4 text-body-md text-text-secondary">Belum ada {term.toLowerCase()}.</Card>
        ) : (
          <Card className="divide-y divide-border-subtle overflow-hidden">
            {subjects.map((s) => (
              <button key={s.id} type="button" onClick={() => navigate({ name: 'subjectForm', params: { id: s.id } })} className="w-full p-4 flex items-center gap-3 text-left hover:bg-surface-muted">
                <Icon name="book" size={22} className="text-text-secondary" />
                <span className="flex flex-col flex-1 min-w-0">
                  <span className="text-body-md text-text flex items-center gap-2 flex-wrap">
                    {s.name}
                    {s.isDemo && <Tag>Contoh</Tag>}
                    {s.archivedAt && <Tag>Arsip</Tag>}
                  </span>
                  <span className="text-body-sm text-text-muted">{s.instructorName || (siswa ? 'Guru belum diisi' : 'Dosen belum diisi')}</span>
                </span>
                <Icon name="chevronRight" size={18} className="text-text-muted" />
              </button>
            ))}
          </Card>
        )}
        <Button variant="secondary" onClick={() => navigate({ name: 'subjectForm' })}>
          Tambah {term.toLowerCase()}
        </Button>
      </Panel>
    </div>
  );
}

export function SubjectFormScreen({ id, navigate }: { id?: string; navigate: (r: Route) => void }) {
  const { state, user, update } = useStore();
  const editing = state.subjects.find((s) => s.id === id && !s.deletedAt);
  const [draftId] = useState(() => crypto.randomUUID());
  const [name, setName] = useState(editing?.name ?? '');
  const [instructor, setInstructor] = useState(editing?.instructorName ?? '');
  const [error, setError] = useState('');
  const siswa = user?.studentType === 'siswa';
  const usedBy = alive(state.tasks).some((t) => t.subjectId === editing?.id) || alive(state.classes).some((c) => c.subjectId === editing?.id);

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!name.trim()) {
      setError(siswa ? 'Nama pelajaran perlu diisi' : 'Nama mata kuliah perlu diisi');
      return;
    }
    const ts = new Date().toISOString();
    const result = update((s) =>
      editing
        ? { ...s, subjects: s.subjects.map((x) => (x.id === editing.id ? { ...x, name: name.trim(), instructorName: instructor.trim() || undefined, updatedAt: ts } : x)) }
        : {
            ...s,
            subjects: upsertById(s.subjects, { id: draftId, ownerUid: s.currentUserId ?? '', createdAt: ts, updatedAt: ts, name: name.trim(), instructorName: instructor.trim() || undefined }),
          },
    );
    if (result === 'saved') navigate({ name: 'subjects' });
  }

  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader back={() => navigate({ name: 'subjects' })} title={editing ? 'Edit' : 'Tambah'} />
      <Panel>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Card className="p-5 flex flex-col gap-4">
            <Field label={siswa ? 'Nama mata pelajaran' : 'Nama mata kuliah'} htmlFor="sub-name" error={error}>
              <TextInput id="sub-name" value={name} invalid={!!error} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label={siswa ? 'Nama guru' : 'Nama dosen'} htmlFor="sub-instructor" hint="Opsional">
              <TextInput id="sub-instructor" value={instructor} onChange={(e) => setInstructor(e.target.value)} />
            </Field>
            {editing && usedBy && (
              <p className="text-body-sm text-warning bg-warning-container rounded-input px-3 py-2">
                Data ini dipakai tugas/jadwal. Menghapusnya tidak diizinkan; arsipkan jika sudah tidak dipakai.
              </p>
            )}
          </Card>
          <Button type="submit">Simpan</Button>
          {editing && usedBy && (
            <Button
              variant="secondary"
              onClick={() =>
                update((s) => ({
                  ...s,
                  subjects: s.subjects.map((x) => (x.id === editing.id ? { ...x, archivedAt: x.archivedAt ? undefined : new Date().toISOString() } : x)),
                }))
              }
            >
              {editing.archivedAt ? 'Pulihkan dari arsip' : 'Arsipkan'}
            </Button>
          )}
          {editing && !usedBy && (
            <Button
              variant="destructive"
              onClick={() => {
                update((s) => ({ ...s, subjects: s.subjects.map((x) => (x.id === editing.id ? { ...x, deletedAt: new Date().toISOString() } : x)) }));
                navigate({ name: 'subjects' });
              }}
            >
              Hapus
            </Button>
          )}
        </form>
      </Panel>
    </div>
  );
}

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'MT'
  );
}
