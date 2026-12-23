import { useState } from 'react';
import { Icon } from './Icon';
import { Sheet } from './ui';

export type TabName = 'home' | 'tasks' | 'schedule' | 'money';

const tabs: { name: TabName; label: string; icon: string }[] = [
  { name: 'home', label: 'Beranda', icon: 'home' },
  { name: 'tasks', label: 'Tugas', icon: 'check' },
  { name: 'schedule', label: 'Jadwal', icon: 'calendar' },
  { name: 'money', label: 'Uang', icon: 'wallet' },
];

export function BottomNav({
  active,
  onNavigate,
  onQuickAdd,
}: {
  active: TabName;
  onNavigate: (t: TabName) => void;
  onQuickAdd: (target: 'task' | 'class' | 'transaction') => void;
}) {
  const [sheetOpen, setSheetOpen] = useState(false);

  const quickActions = [
    { key: 'task' as const, icon: 'check', label: 'Tambah tugas', hint: 'Tenggat, prioritas, pengingat' },
    { key: 'class' as const, icon: 'calendar', label: 'Tambah jadwal', hint: 'Hari, waktu, ruangan' },
    { key: 'transaction' as const, icon: 'wallet', label: 'Catat transaksi', hint: 'Pemasukan atau pengeluaran' },
  ];

  return (
    <>
      <nav
        aria-label="Navigasi utama"
        className="fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-border-subtle pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-[390px] mx-auto h-[72px] grid grid-cols-5 items-stretch px-2">
          {tabs.slice(0, 2).map((t) => (
            <TabButton key={t.name} tab={t} active={active === t.name} onClick={() => onNavigate(t.name)} />
          ))}
          <div className="flex items-start justify-center">
            <button
              type="button"
              aria-label="Tambah catatan"
              aria-haspopup="dialog"
              onClick={() => setSheetOpen(true)}
              className="w-14 h-14 -mt-5 rounded-full bg-primary text-on-primary shadow-lg inline-flex items-center justify-center hover:bg-primary-pressed active:bg-primary-pressed transition-colors duration-100"
            >
              <Icon name="plus" size={26} />
            </button>
          </div>
          {tabs.slice(2).map((t) => (
            <TabButton key={t.name} tab={t} active={active === t.name} onClick={() => onNavigate(t.name)} />
          ))}
        </div>
      </nav>

      <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Tambah catatan">
        <ul className="flex flex-col">
          {quickActions.map((a) => (
            <li key={a.key}>
              <button
                type="button"
                onClick={() => {
                  setSheetOpen(false);
                  onQuickAdd(a.key);
                }}
                className="w-full min-h-[56px] flex items-center gap-3 py-2 rounded-input text-left hover:bg-surface-muted"
              >
                <span className="w-10 h-10 rounded-full bg-primary-container text-on-primary-container inline-flex items-center justify-center">
                  <Icon name={a.icon} size={20} />
                </span>
                <span className="flex flex-col">
                  <span className="text-label-lg text-text">{a.label}</span>
                  <span className="text-body-sm text-text-muted">{a.hint}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}

function TabButton({ tab, active, onClick }: { tab: (typeof tabs)[number]; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex flex-col items-center justify-center gap-1 min-h-[48px] rounded-input transition-colors duration-100 ${
        active ? 'text-primary' : 'text-text-secondary hover:text-text'
      }`}
    >
      <span className={`relative inline-flex ${active ? 'after:absolute after:-bottom-1 after:left-1/2 after:-translate-x-1/2 after:w-1 after:h-1 after:rounded-full after:bg-primary' : ''}`}>
        <Icon name={tab.icon} size={22} />
      </span>
      <span className={`text-[12px] leading-4 ${active ? 'font-bold' : 'font-medium'}`}>{tab.label}</span>
    </button>
  );
}
