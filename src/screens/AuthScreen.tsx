import { useState } from 'react';
import { useStore } from '../store/store';
import { mapAuthError } from '../core/auth/types';
import type { PreviewAuthAdapter } from '../infrastructure/web/auth/preview';
import { Button, Card, Field, PasswordInput, TextInput } from '../components/ui';
import { StorageIssuePanel } from '../components/StorageNotice';
const emulatorEnabled = import.meta.env.VITE_AUTH_EMULATOR === '1' && !import.meta.env.PROD;

export function AuthScreen() {
  const { auth, authKind, authNotice, authConfigError, deviceAccounts, ...store } = useStore();
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const firebase = authKind === 'firebase';
  const isReset = mode === 'reset';

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setError('');
    setInfo('');
    if (firebase && !email.trim()) {
      setError('Email perlu diisi.');
      return;
    }
    if (firebase && !isReset && password.length < 6) {
      setError('Kata sandi minimal 6 karakter.');
      return;
    }
    setBusy(true);
    try {
      if (isReset) {
        await auth.resetPassword(email.trim());
        setInfo('Permintaan pemulihan dikirim. Periksa kotak masuk email tersebut.');
      } else if (mode === 'signup') {
        await auth.signUp(email.trim(), password, name.trim() || undefined);
      } else {
        await auth.signIn(email.trim(), password);
      }
    } catch (err) {
      setError(mapAuthError(err).message);
    } finally {
      setBusy(false);
    }
  }

  function enterPreviewAccount(id: string, label: string) {
    const preview = auth as PreviewAuthAdapter;
    setError('');
    try {
      preview.enterExisting(id, label);
    } catch (err) {
      setError(mapAuthError(err).message);
    }
  }

  function createPreviewAccount() {
    const preview = auth as PreviewAuthAdapter;
    setError('');
    try {
      preview.enterNew(name);
    } catch (err) {
      setError(mapAuthError(err).message);
    }
  }

  return (
    <div className="min-h-full bg-background flex flex-col">
      <header className="bg-surface border-b border-border-subtle">
        <div className="max-w-[390px] mx-auto w-full px-5 pt-8 pb-6 flex flex-col gap-1">
          <span className="text-label-sm text-primary">ManxTask</span>
          <h1 className="text-headline-lg text-text">Masuk ke akunmu</h1>
          <p className="text-body-sm text-text-secondary">Tugas, jadwal, dan uang tersimpan di perangkat ini per akun.</p>
        </div>
      </header>

      <main className="flex-1 px-5 py-5 pb-10">
        <div className="max-w-[390px] mx-auto w-full flex flex-col gap-4">
          {store.storageIssue && <StorageIssuePanel issue={store.storageIssue} />}

          {authNotice && (
            <p role="status" className="text-body-sm text-warning bg-warning-container rounded-input px-3 py-2">
              {authNotice}
            </p>
          )}

          {authConfigError ? (
            <Card className="p-5 flex flex-col gap-3">
              <h2 className="text-title-md text-text">Konfigurasi autentikasi tidak valid</h2>
              <p role="alert" className="text-body-sm text-danger bg-danger-container rounded-input px-3 py-2">
                {authConfigError}
              </p>
              <p className="text-body-sm text-text-muted">
                Periksa VITE_FIREBASE_* dan VITE_AUTH_MODE pada .env.local atau environment build. Lihat README.md bagian Firebase Authentication lokal.
              </p>
            </Card>
          ) : firebase ? (
            <Card className="p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-title-md text-text">{isReset ? 'Pulihkan kata sandi' : mode === 'signup' ? 'Buat akun' : 'Masuk'}</h2>
                {emulatorEnabled && <span className="text-label-sm text-text-muted">Auth Emulator</span>}
              </div>

              <form onSubmit={submit} noValidate className="flex flex-col gap-4" aria-busy={busy}>
                {mode === 'signup' && (
                  <Field label="Nama panggilan" htmlFor="auth-name" hint="Dipakai menyapa di Beranda. Bisa diubah nanti.">
                    <TextInput id="auth-name" value={name} autoComplete="nickname" onChange={(e) => setName(e.target.value)} />
                  </Field>
                )}
                <Field label="Email" htmlFor="auth-email">
                  <TextInput
                    id="auth-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={email}
                    invalid={!!error}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </Field>
                {!isReset && (
                  <Field label="Kata sandi" htmlFor="auth-password" hint={mode === 'signup' ? 'Minimal 6 karakter.' : undefined}>
                    <PasswordInput
                      id="auth-password"
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </Field>
                )}

                {error && (
                  <p role="alert" className="text-body-sm text-danger bg-danger-container rounded-input px-3 py-2">
                    {error}
                  </p>
                )}
                {info && (
                  <p role="status" className="text-body-sm text-success bg-surface-muted rounded-input px-3 py-2">
                    {info}
                  </p>
                )}

                <Button type="submit" disabled={busy}>
                  {busy ? 'Memproses…' : isReset ? 'Kirim email pemulihan' : mode === 'signup' ? 'Buat akun' : 'Masuk'}
                </Button>
              </form>

              <div className="flex flex-col gap-1 text-body-sm">
                {mode === 'signin' && (
                  <>
                    <button type="button" onClick={() => setMode('signup')} className="text-left min-h-[44px] text-primary">
                      Belum punya akun? Buat akun email
                    </button>
                    <button type="button" onClick={() => setMode('reset')} className="text-left min-h-[44px] text-primary">
                      Lupa kata sandi
                    </button>
                  </>
                )}
                {mode !== 'signin' && (
                  <button type="button" onClick={() => setMode('signin')} className="text-left min-h-[44px] text-primary">
                    Kembali ke halaman masuk
                  </button>
                )}
              </div>

              <div className="border-t border-border-subtle pt-3 flex flex-col gap-1">
                <Button variant="secondary" disabled title="Belum tersedia pada build ini">
                  Masuk dengan Google
                </Button>
                <p className="text-body-sm text-text-muted">Google belum tersedia pada build ini. Jangan gunakan kata sandi akun lain.</p>
              </div>
            </Card>
          ) : (
            <Card className="p-5 flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="text-title-md text-text">Pilih akun perangkat</h2>
                <p className="text-body-sm text-text-secondary">
                  Mode pratinjau lokal tidak memeriksa kata sandi. Data tiap akun tetap terpisah di perangkat ini.
                </p>
              </div>

              {deviceAccounts.length > 0 && (
                <ul className="flex flex-col gap-2">
                  {deviceAccounts.map((account) => (
                    <li key={account.id}>
                      <button
                        type="button"
                        onClick={() => enterPreviewAccount(account.id, account.displayName)}
                        className="w-full min-h-[56px] px-4 py-2 rounded-input border border-border-subtle bg-surface text-left flex items-center gap-3 hover:bg-surface-muted"
                      >
                        <span className="w-10 h-10 rounded-full bg-primary text-on-primary inline-flex items-center justify-center text-label-md" aria-hidden="true">
                          {account.displayName.slice(0, 2).toUpperCase()}
                        </span>
                        <span className="flex flex-col min-w-0">
                          <span className="text-body-md text-text truncate">{account.displayName}</span>
                          <span className="text-body-sm text-text-muted truncate">{account.email || 'Akun lokal tanpa email'}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-col gap-3 border-t border-border-subtle pt-3">
                <Field label="Akun baru" htmlFor="preview-name" hint="Hanya nama; tidak ada kata sandi yang disimpan.">
                  <TextInput id="preview-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Rani" />
                </Field>
                {error && (
                  <p role="alert" className="text-body-sm text-danger bg-danger-container rounded-input px-3 py-2">
                    {error}
                  </p>
                )}
                <Button onClick={createPreviewAccount}>Buat akun perangkat</Button>
              </div>

              <p className="text-body-sm text-text-muted">
                Untuk login email sungguhan, isi VITE_FIREBASE_* lalu jalankan Auth Emulator atau proyek Firebase. Tanpa konfigurasi itu, aplikasi tetap
                memakai mode pratinjau ini.
              </p>
            </Card>
          )}

          {store.authInitError && (
            <p role="alert" className="text-body-sm text-danger bg-danger-container rounded-input px-3 py-2">
              Sesi tidak dapat dipulihkan: {store.authInitError}
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
