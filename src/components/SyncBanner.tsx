import { useEffect, useState } from 'react';
import { useStore } from '../store/store';
import { pendingCount } from '../core/commit';
import { Icon } from '../components/Icon';

export function useOnline(): [boolean, (v: boolean) => void] {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return [online, setOnline];
}

export function SyncBanner({ onOpen }: { onOpen?: () => void }) {
  const { state } = useStore();
  const pending = pendingCount(state);
  const [online] = useOnline();

  if (online && pending === 0) return null;

  const text = !online
    ? pending > 0
      ? 'Tersimpan di HP. Akan disinkronkan saat terhubung.'
      : 'Offline. Data yang tersimpan di HP tetap dapat digunakan.'
    : `${pending} perubahan menunggu sinkronisasi`;

  return (
    <div
      role="status"
      className={`flex items-center gap-2 px-4 py-2 rounded-input text-body-sm ${
        online ? 'bg-warning-container text-warning' : 'bg-surface-muted text-text-secondary'
      }`}
    >
      <Icon name={online ? 'refresh' : 'cloudOff'} size={18} />
      <span className="flex-1">{text}</span>
      {onOpen && (
        <button type="button" onClick={onOpen} className="underline text-label-md min-h-[32px]">
          Lihat
        </button>
      )}
    </div>
  );
}
