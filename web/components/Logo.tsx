import clsx from 'clsx';

export function LogoMark({ className }: { className?: string }) {
  return (
    <div className={clsx('relative grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 via-violet-500 to-fuchsia-500 shadow-glow', className)}>
      <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3 4 7v5c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V7l-8-4Z" />
        <path d="m8.5 12 2.5 2.5 4.5-5" />
      </svg>
    </div>
  );
}

export function Logo({ dark, className }: { dark?: boolean; className?: string }) {
  return (
    <div className={clsx('flex items-center gap-2.5', className)}>
      <LogoMark />
      <span className={clsx('text-lg font-bold tracking-tight', dark ? 'text-white' : 'text-slate-900')}>
        Quiz<span className="gradient-text">Forge</span>
      </span>
    </div>
  );
}
