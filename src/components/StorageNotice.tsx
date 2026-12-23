import { useState } from 'react';
import { useStore, type StorageIssue } from '../store/store';
import { webStorageRepository } from '../infrastructure/web/storageRepository';
import { Button, Card, Dialog } from './ui';

function downloadJson(filename: string, text: string | null): boolean {
  if (!text) return false;
  const stamp = new Date().toISOString().slice(0, 10);
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `manxtask-${filename}-${stamp}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
  return true;
}

/** Kegagalan baca data lama: penyimpanan ditahan sampai pengguna mengunduh cadangan. */
export function StorageIssuePanel({ issue }: { issue: StorageIssue }) {
  const { startFreshAfterCorrupt, rawState } = useStore();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  return (
    <Card className="p-4 flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="text-title-md text-text">Data lama belum bisa dipakai</h2>
        <p className="text-body-sm text-text-secondary">{issue.message}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={async () => {
            const text =
              issue.kind === 'corrupt' ? await webStorageRepository.corruptRaw() : await webStorageRepository.backupText();
            const ok = downloadJson('cadangan-mentah', text);
            if (ok) setDownloaded(true);
          }}
        >
          Unduh data mentah
        </Button>
        {issue.kind === 'corrupt' && (
          <Button variant={downloaded ? 'destructive' : 'secondary'} onClick={() => setConfirmOpen(true)}>
            Mulai dari data kosong
          </Button>
        )}
      </div>
      {issue.kind === 'corrupt' && <p className="text-body-sm text-text-muted">Cadangan mentah tetap disimpan terpisah sebelum data kosong dibuat.</p>}
      {issue.kind === 'write' && <p className="text-body-sm text-text-muted">Periksa ruang penyimpanan peramban, lalu muat ulang halaman.</p>}
      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Mulai dari data kosong?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirmOpen(false);
                void startFreshAfterCorrupt();
              }}
            >
              Mulai dari data kosong
            </Button>
          </>
        }
      >
        Data yang tidak terbaca dipindahkan ke cadangan perangkat lebih dulu, lalu aplikasi dibuka dengan akun kosong. Tindakan ini tidak menghapus file cadangan.
        Unduh cadangan sebelum melanjutkan bila belum.
        {rawState.legacy && (
          <span className="block mt-2">Data lama ambigu ({rawState.legacy.owners.join(', ')}) tetap disimpan sebagai catatan pemulihan.</span>
        )}
      </Dialog>
    </Card>
  );
}

/** Bar status penyimpanan: kegagalan penulisan terakhir (dengan Coba lagi) atau status sedang menyimpan. */
export function SaveErrorBar() {
  const { lastError, retrySave, dismissError, saving } = useStore();
  if (lastError) {
    return (
      <div role="alert" className="bg-danger-container text-danger px-4 py-2 flex flex-wrap items-center gap-2 text-body-sm">
        <span className="flex-1 min-w-[180px]">{lastError}</span>
        <button type="button" onClick={() => void retrySave()} className="min-h-[36px] px-2 underline text-label-md">
          Coba lagi
        </button>
        <button type="button" onClick={dismissError} className="min-h-[36px] px-2 underline text-label-md">
          Tutup
        </button>
      </div>
    );
  }
  if (saving) {
    return (
      <p role="status" className="bg-surface-muted text-text-secondary px-4 py-2 text-body-sm">
        Menyimpan perubahan…
      </p>
    );
  }
  return null;
}
