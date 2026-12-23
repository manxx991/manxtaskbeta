import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Icon } from './Icon';
import { useStore } from '../store/store';

/* ---------- Tombol ---------- */

type ButtonVariant = 'primary' | 'secondary' | 'destructive' | 'ghost';

const buttonBase =
  'inline-flex items-center justify-center gap-2 min-h-[52px] px-6 rounded-button text-label-lg font-medium transition-colors duration-100 disabled:bg-disabled-surface disabled:text-on-disabled disabled:cursor-not-allowed';

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-pressed active:bg-primary-pressed',
  secondary: 'bg-surface-muted text-text border border-border-subtle hover:bg-primary-container',
  destructive: 'bg-danger-container text-danger border border-danger/30 hover:opacity-90',
  ghost: 'bg-transparent text-primary hover:bg-primary-container',
};

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button type="button" {...rest} className={`${buttonBase} ${buttonVariants[variant]} ${className}`}>
      {children}
    </button>
  );
}

export function IconButton({
  icon,
  label,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon: string; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      {...rest}
      className={`w-12 h-12 inline-flex items-center justify-center rounded-full text-text-secondary hover:text-text hover:bg-surface-muted transition-colors duration-100 disabled:text-on-disabled disabled:cursor-not-allowed ${className}`}
    >
      <Icon name={icon} />
    </button>
  );
}

/* ---------- Field ---------- */

export function Field({
  label,
  error,
  hint,
  children,
  htmlFor,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
  htmlFor: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-label-md text-text">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-body-sm text-text-muted">{hint}</p>}
      {error && (
        <p id={`${htmlFor}-error`} className="text-body-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

const controlClass =
  'w-full min-h-[52px] px-4 rounded-input bg-surface border border-border-control text-body-md text-text placeholder:text-text-muted focus:outline-none focus-visible:outline-2 focus-visible:outline-focus disabled:bg-disabled-surface disabled:text-on-disabled';

export function TextInput({ className = '', invalid, ...rest }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return <input {...rest} aria-invalid={invalid || undefined} className={`${controlClass} ${invalid ? 'border-danger' : ''} ${className}`} />;
}

export function PasswordInput({ invalid, ...rest }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative flex items-center">
      <input {...rest} type={visible ? 'text' : 'password'} aria-invalid={invalid || undefined} className={`${controlClass} pr-12`} />
      <button
        type="button"
        onClick={() => setVisible(!visible)}
        aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
        className="absolute right-0 w-12 h-12 flex items-center justify-center text-text-secondary rounded-input"
      >
        <Icon name={visible ? 'eyeOff' : 'eye'} />
      </button>
    </div>
  );
}

export function SelectInput({ className = '', children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...rest} className={`${controlClass} appearance-none pr-10 ${className}`}>
      {children}
    </select>
  );
}

export function TextArea({ className = '', ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...rest} className={`${controlClass} py-3 min-h-[96px] ${className}`} />;
}

/* ---------- Tag dan chip ---------- */

export function Tag({ tone = 'neutral', children }: { tone?: 'neutral' | 'danger' | 'warning' | 'success' | 'primary'; children: ReactNode }) {
  const tones = {
    neutral: 'bg-surface-muted text-text-secondary',
    danger: 'bg-danger-container text-danger',
    warning: 'bg-warning-container text-warning',
    success: 'bg-success-container text-success',
    primary: 'bg-primary-container text-on-primary-container',
  };
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-tag text-label-sm ${tones[tone]}`}>{children}</span>;
}

export function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-full text-label-md border transition-colors duration-100 ${
        selected
          ? 'bg-primary-container text-on-primary-container border-primary'
          : 'bg-surface text-text-secondary border-border-subtle hover:bg-surface-muted'
      }`}
    >
      {selected && <Icon name="check" size={16} />}
      {children}
    </button>
  );
}

/* ---------- Sheet & dialog ---------- */

function useEscapeAndFocus(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const node = ref.current;
    const focusable = node?.querySelector<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    focusable?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
      if (e.key === 'Tab' && node) {
        const items = [...node.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')];
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus();
    };
  }, [open]);
  return ref;
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useEscapeAndFocus(open, onClose);
  const titleId = useId();
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end" role="presentation">
      <div className="absolute inset-0 bg-[var(--c-scrim)] fade-enter" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative bg-surface-raised rounded-t-panel px-5 pt-5 pb-[max(20px,env(safe-area-inset-bottom))] max-h-[85vh] overflow-y-auto sheet-enter"
      >
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 id={titleId} className="text-title-md text-text">
            {title}
          </h2>
          <IconButton icon="close" label="Tutup" onClick={onClose} />
        </div>
        {children}
      </div>
    </div>
  );
}

export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useEscapeAndFocus(open, onClose);
  const titleId = useId();
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-5">
      <div className="absolute inset-0 bg-[var(--c-scrim)] fade-enter" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-[420px] bg-surface-raised rounded-dialog p-6 shadow-xl fade-enter"
      >
        <h2 id={titleId} className="text-title-md text-text mb-3">
          {title}
        </h2>
        <div className="text-body-md text-text-secondary">{children}</div>
        {footer && <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div>}
      </div>
    </div>
  );
}

/* ---------- Progress, empty state ---------- */

export function ProgressBar({ value, label }: { value: number; label: string }) {
  return (
    <div className="w-full h-2.5 rounded-full bg-progress-track overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-label={label}>
      <div className="h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${value}%` }} />
    </div>
  );
}

export function EmptyState({ icon, title, action }: { icon: string; title: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center text-center gap-3 py-10 px-4">
      <Icon name={icon} size={32} className="text-text-muted" />
      <p className="text-body-md text-text-secondary">{title}</p>
      {action}
    </div>
  );
}

/* ---------- Shell layar ---------- */

export function Snackbar() {
  const { snackbar } = useStore();
  return (
    <div aria-live="polite" aria-atomic="true" className="fixed bottom-24 inset-x-0 z-50 flex justify-center px-5 pointer-events-none">
      {snackbar && (
        <div className="max-w-[390px] w-full bg-inverse-surface text-inverse-text rounded-input px-4 py-3 text-body-sm shadow-lg" style={{ animation: 'fade-enter 150ms ease-out' }}>
          {snackbar}
        </div>
      )}
    </div>
  );
}

export function HeroHeader({
  children,
  back,
  right,
  title,
}: {
  children?: ReactNode;
  back?: () => void;
  right?: ReactNode;
  title?: string;
}) {
  // Header datar (surface + garis bawah) mengikuti prototipe, bukan gradien.
  // Gradien hanya dipakai di Beranda sebagai identitas.
  return (
    <header className="bg-surface border-b border-border-subtle">
      <div className="max-w-[390px] mx-auto w-full px-4 h-16 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {back && <IconButton icon="back" label="Kembali" onClick={back} className="-ml-2" />}
          {title && <h1 className="text-title-md text-text truncate">{title}</h1>}
        </div>
        {right}
      </div>
      {children}
    </header>
  );
}

export function Panel({ children }: { children: ReactNode }) {
  return (
    <main className="flex-1 bg-background px-5 py-5 flex flex-col gap-5">
      <div className="max-w-[390px] mx-auto w-full flex flex-col gap-5">{children}</div>
    </main>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-title-md text-text">{children}</h2>
      {action}
    </div>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`bg-surface border border-border-subtle rounded-card ${className}`}>{children}</div>;
}
