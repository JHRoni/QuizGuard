'use client';

import clsx from 'clsx';
import { Loader2, X } from 'lucide-react';
import {
  forwardRef, useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

export { clsx as cn };

/* ------------------------------------------------------------------ Button */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'dark' | 'white';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-[linear-gradient(180deg,#7472ff_0%,#5b54f0_55%,#4f46e5_100%)] text-white shadow-button ring-1 ring-inset ring-brand-700/40 hover:brightness-[1.08]',
  secondary: 'bg-white text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,.06)] ring-1 ring-inset ring-slate-200 hover:bg-slate-50 hover:text-slate-900 hover:ring-slate-300',
  ghost: 'text-slate-600 hover:bg-slate-900/[.04] hover:text-slate-900',
  danger: 'bg-[linear-gradient(180deg,#f43f5e,#e11d48)] text-white ring-1 ring-inset ring-rose-700/40 shadow-[inset_0_1px_0_rgba(255,255,255,.2),0_8px_20px_-8px_rgba(225,29,72,.7)] hover:brightness-110',
  success: 'bg-[linear-gradient(180deg,#10b981,#059669)] text-white ring-1 ring-inset ring-emerald-700/40 shadow-[inset_0_1px_0_rgba(255,255,255,.2),0_8px_20px_-8px_rgba(5,150,105,.7)] hover:brightness-110',
  dark: 'bg-white/[.08] text-white ring-1 ring-inset ring-white/10 hover:bg-white/[.14]',
  white: 'bg-white text-brand-700 shadow-lg shadow-black/10 hover:bg-brand-50',
};
const SIZES: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-6 text-[15px] gap-2 rounded-xl',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={clsx(
        'inline-flex select-none items-center justify-center whitespace-nowrap font-semibold tracking-[-0.01em] transition duration-200 active:scale-[.97] disabled:pointer-events-none disabled:opacity-50',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
});

/* ------------------------------------------------------------------ Inputs */

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={clsx('input', className)} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...rest },
  ref,
) {
  return <textarea ref={ref} className={clsx('input min-h-[96px] resize-y leading-relaxed', className)} {...rest} />;
});

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={clsx('input appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-9', className)}
      style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}
      {...rest}
    >
      {children}
    </select>
  );
}

export function Field({ label, hint, error, children, className }: { label?: ReactNode; hint?: ReactNode; error?: string | null; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      {label && <label className="label">{label}</label>}
      {children}
      {error ? <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p> : hint ? <p className="mt-1.5 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

export function Toggle({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode; disabled?: boolean }) {
  return (
    <label className={clsx('flex cursor-pointer items-start justify-between gap-4 rounded-xl p-3 transition hover:bg-slate-900/[.025]', disabled && 'pointer-events-none opacity-50')}>
      <span>
        <span className="block text-sm font-medium text-slate-800">{label}</span>
        {description && <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={clsx(
          'relative mt-0.5 inline-flex h-6 w-11 shrink-0 rounded-full transition duration-200',
          checked ? 'bg-gradient-to-r from-brand-500 to-violet-500 shadow-[0_4px_12px_-4px_rgba(99,102,241,.8)]' : 'bg-slate-200 shadow-inner',
        )}
      >
        <span className={clsx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-md transition-all duration-200', checked ? 'left-[22px]' : 'left-0.5')} />
      </button>
    </label>
  );
}

/* ---------------------------------------------------------------- Surfaces */

export function Card({ className, children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={clsx('card', className)} {...rest}>
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, icon, actions, className }: { title: ReactNode; subtitle?: ReactNode; icon?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={clsx('flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4', className)}>
      <div className="flex min-w-0 items-center gap-3">
        {icon && (
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-b from-slate-50 to-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200/80">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-slate-900">{title}</h3>
          {subtitle && <p className="mt-0.5 truncate text-[13px] text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, eyebrow }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="mb-3">{eyebrow}</div>}
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-slate-900 sm:text-[30px]">{title}</h1>
        {subtitle && <p className="mt-1.5 text-[15px] text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const TONES = {
  gray: 'bg-slate-100 text-slate-600 ring-slate-200/80',
  brand: 'bg-brand-50 text-brand-700 ring-brand-200/70',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70',
  amber: 'bg-amber-50 text-amber-700 ring-amber-200/70',
  red: 'bg-rose-50 text-rose-700 ring-rose-200/70',
  violet: 'bg-violet-50 text-violet-700 ring-violet-200/70',
  sky: 'bg-sky-50 text-sky-700 ring-sky-200/70',
};
export type Tone = keyof typeof TONES;

export function Badge({ tone = 'gray', children, className, dot }: { tone?: Tone; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={clsx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-medium ring-1 ring-inset', TONES[tone], className)}>
      {dot && (
        <span className="relative flex h-1.5 w-1.5">
          {(tone === 'green' || tone === 'sky') && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-60" />}
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current" />
        </span>
      )}
      {children}
    </span>
  );
}

const STAT_TONES = {
  brand: { grad: 'from-brand-500 to-violet-500', shadow: 'shadow-brand-500/30', line: 'via-brand-400' },
  green: { grad: 'from-emerald-500 to-teal-500', shadow: 'shadow-emerald-500/30', line: 'via-emerald-400' },
  amber: { grad: 'from-amber-500 to-orange-500', shadow: 'shadow-amber-500/30', line: 'via-amber-400' },
  red: { grad: 'from-rose-500 to-pink-500', shadow: 'shadow-rose-500/30', line: 'via-rose-400' },
  violet: { grad: 'from-violet-500 to-fuchsia-500', shadow: 'shadow-violet-500/30', line: 'via-violet-400' },
  sky: { grad: 'from-sky-500 to-cyan-500', shadow: 'shadow-sky-500/30', line: 'via-sky-400' },
};

export function StatCard({ icon, label, value, hint, tone = 'brand' }: { icon: ReactNode; label: string; value: ReactNode; hint?: ReactNode; tone?: keyof typeof STAT_TONES }) {
  const t = STAT_TONES[tone];
  return (
    <div className="card card-hover group relative overflow-hidden p-5">
      <div className={clsx('absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent to-transparent opacity-80', t.line)} />
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-slate-500">{label}</p>
        <div className={clsx('grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br text-white shadow-lg ring-1 ring-inset ring-white/20', t.grad, t.shadow)}>
          {icon}
        </div>
      </div>
      <p className="mt-2 text-[32px] font-semibold leading-none tracking-[-0.03em] text-slate-900 tabular-nums">{value}</p>
      <p className="mt-2.5 min-h-[16px] text-xs text-slate-500">{hint}</p>
    </div>
  );
}

export function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="relative">
        <div className="absolute inset-0 rounded-2xl bg-brand-400/30 blur-xl" />
        <div className="relative grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-b from-white to-brand-50 text-brand-500 shadow-card">{icon}</div>
      </div>
      <h3 className="mt-5 font-semibold text-slate-900">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm leading-relaxed text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={clsx('h-5 w-5 animate-spin text-brand-500', className)} />;
}

export function PageLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-sm text-slate-500">
      <Spinner className="h-7 w-7" />
      {label}
    </div>
  );
}

export function Alert({ tone = 'red', children, className }: { tone?: 'red' | 'amber' | 'green' | 'brand'; children: ReactNode; className?: string }) {
  const cls = {
    red: 'bg-rose-50/80 text-rose-700 ring-rose-200',
    amber: 'bg-amber-50/80 text-amber-800 ring-amber-200',
    green: 'bg-emerald-50/80 text-emerald-700 ring-emerald-200',
    brand: 'bg-brand-50/80 text-brand-800 ring-brand-200',
  }[tone];
  return <div className={clsx('rounded-xl px-4 py-3 text-sm ring-1 ring-inset', cls, className)}>{children}</div>;
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  const palettes = ['from-brand-500 to-violet-500', 'from-emerald-500 to-teal-500', 'from-amber-500 to-orange-500', 'from-rose-500 to-pink-500', 'from-sky-500 to-cyan-500', 'from-fuchsia-500 to-purple-500'];
  return (
    <div className={clsx('grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br text-xs font-semibold text-white ring-2 ring-white shadow-sm', palettes[Math.abs(hash) % palettes.length], className)}>
      {initials || '?'}
    </div>
  );
}

export function Progress({ value, className, tone = 'brand' }: { value: number; className?: string; tone?: 'brand' | 'green' | 'amber' | 'red' }) {
  const color = { brand: 'from-brand-500 to-violet-500', green: 'from-emerald-500 to-teal-400', amber: 'from-amber-500 to-orange-400', red: 'from-rose-500 to-pink-500' }[tone];
  return (
    <div className={clsx('h-1.5 w-full overflow-hidden rounded-full bg-slate-100', className)}>
      <div className={clsx('h-full rounded-full bg-gradient-to-r transition-all duration-500', color)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

/* ------------------------------------------------------------------- Modal */

export function Modal({ open, onClose, title, description, children, footer, size = 'md' }: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  const width = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-3xl', xl: 'max-w-6xl' }[size];
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-[6px]" onClick={onClose} />
      <div className={clsx('relative flex max-h-[90vh] w-full animate-fade-up flex-col overflow-hidden rounded-3xl bg-white shadow-[0_0_0_1px_rgba(15,23,42,.08),0_40px_100px_-20px_rgba(15,23,42,.45)]', width)}>
        <div className="flex items-start justify-between gap-4 px-6 pb-2 pt-5">
          <div>
            <h3 className="text-lg font-semibold tracking-[-0.01em] text-slate-900">{title}</h3>
            {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
          </div>
          <button onClick={onClose} className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="scrollbar-thin overflow-y-auto px-6 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">{footer}</div>}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------- Tabs */

export function Tabs<T extends string>({ items, value, onChange }: { items: { value: T; label: ReactNode; icon?: ReactNode; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="scrollbar-thin inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl bg-slate-900/[.05] p-1 ring-1 ring-inset ring-slate-900/[.04]">
      {items.map((it) => (
        <button
          key={it.value}
          onClick={() => onChange(it.value)}
          className={clsx(
            'flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-medium transition duration-200',
            value === it.value ? 'bg-white text-slate-900 shadow-[0_1px_3px_rgba(15,23,42,.1),0_0_0_1px_rgba(15,23,42,.04)]' : 'text-slate-500 hover:text-slate-800',
          )}
        >
          <span className={clsx(value === it.value ? 'text-brand-600' : '')}>{it.icon}</span>
          {it.label}
          {it.count !== undefined && (
            <span className={clsx('rounded-full px-1.5 text-[11px]', value === it.value ? 'bg-brand-50 text-brand-700' : 'bg-slate-900/5 text-slate-500')}>{it.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}
