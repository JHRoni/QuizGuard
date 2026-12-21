import type { ReactNode } from 'react';

/** Gradient hero used at the top of the dashboards. */
export function HeroBanner({ eyebrow, title, subtitle, actions, aside }: {
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="hero-mesh noise relative mb-6 overflow-hidden rounded-3xl p-7 text-white shadow-glow-lg sm:p-9">
      <div className="grid-bg grid-fade absolute inset-0 opacity-70" />
      <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full border border-white/10" />
      <div className="absolute -right-4 -top-4 h-32 w-32 rounded-full border border-white/10" />
      <div className="relative grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
        <div className="min-w-0">
          {eyebrow && (
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/80 ring-1 ring-inset ring-white/15 backdrop-blur">
              {eyebrow}
            </span>
          )}
          <h1 className="mt-4 text-[28px] font-semibold leading-tight tracking-[-0.03em] sm:text-[34px]">{title}</h1>
          {subtitle && <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-white/70">{subtitle}</p>}
          {actions && <div className="mt-6 flex flex-wrap gap-2">{actions}</div>}
        </div>
        {aside}
      </div>
    </div>
  );
}
