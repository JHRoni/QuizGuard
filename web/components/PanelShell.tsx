'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { ArrowRight, CalendarDays, ChevronRight, LogOut, Menu, X, type LucideIcon } from 'lucide-react';
import { useAuth } from './auth';
import { Logo } from './Logo';
import { Avatar } from './ui';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
}

export interface ShellCta {
  href: string;
  title: string;
  text: string;
  icon: LucideIcon;
}

export function PanelShell({ nav, cta, children }: { nav: NavItem[]; cta?: ShellCta; children: ReactNode }) {
  const { user, logout, portal } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [today, setToday] = useState('');
  useEffect(() => setToday(new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })), []);

  const isActive = (item: NavItem) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + '/'));
  const current = [...nav].sort((a, b) => b.href.length - a.href.length).find(isActive);

  const sidebar = (
    <div className="noise relative flex h-full flex-col overflow-hidden bg-ink-950 text-slate-300">
      <div className="pointer-events-none absolute -left-20 -top-24 h-72 w-72 rounded-full bg-brand-600/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-64 w-64 rounded-full bg-fuchsia-600/10 blur-3xl" />

      <div className="relative flex items-center justify-between px-5 pb-6 pt-6">
        <Link href={`/${portal}`}><Logo dark /></Link>
        <button className="rounded-lg p-1 text-slate-400 lg:hidden" onClick={() => setOpen(false)}><X className="h-5 w-5" /></button>
      </div>

      <p className="relative px-6 pb-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-500">
        {portal === 'teacher' ? 'Teacher workspace' : 'Student space'}
      </p>
      <nav className="relative flex-1 space-y-0.5 px-3">
        {nav.map((item) => {
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className={clsx(
                'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition duration-200',
                active
                  ? 'bg-gradient-to-r from-white/[.10] to-white/[.03] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.06)] ring-1 ring-inset ring-white/[.08]'
                  : 'text-slate-400 hover:bg-white/[.04] hover:text-slate-100',
              )}
            >
              {active && <span className="absolute -left-3 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-brand-400 to-fuchsia-400 shadow-[0_0_12px_rgba(129,140,248,.9)]" />}
              <item.icon className={clsx('h-[18px] w-[18px] transition', active ? 'text-brand-300' : 'text-slate-500 group-hover:text-slate-300')} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {cta && (
        <div className="relative px-4 pb-4">
          <Link href={cta.href} onClick={() => setOpen(false)}
            className="group block overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600/90 via-violet-600/90 to-fuchsia-600/80 p-4 text-white shadow-glow ring-1 ring-inset ring-white/15 transition hover:brightness-110">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-white/15 ring-1 ring-inset ring-white/20"><cta.icon className="h-4 w-4" /></div>
            <p className="mt-3 text-sm font-semibold">{cta.title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-white/70">{cta.text}</p>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold">Open <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" /></span>
          </Link>
        </div>
      )}

      <div className="relative border-t border-white/[.06] p-3">
        <div className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-white/[.04]">
          <Avatar name={user?.name ?? '?'} className="ring-ink-950" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user?.name}</p>
            <p className="truncate font-mono text-[11px] text-slate-500">{user?.loginId}</p>
          </div>
          <button onClick={logout} title="Sign out" className="rounded-lg p-2 text-slate-500 transition hover:bg-white/[.06] hover:text-white">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="app-bg min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 animate-fade-up">{sidebar}</aside>
        </div>
      )}
      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-30 border-b border-slate-900/[.06] bg-[#f5f6fb]/75 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-8">
            <button onClick={() => setOpen(true)} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-900/5 lg:hidden"><Menu className="h-5 w-5" /></button>
            <nav className="flex min-w-0 items-center gap-1.5 text-sm">
              <span className="hidden text-slate-400 sm:inline">{portal === 'teacher' ? 'Teacher' : 'Student'}</span>
              <ChevronRight className="hidden h-4 w-4 text-slate-300 sm:block" />
              <span className="truncate font-medium text-slate-800">{current?.label ?? 'Details'}</span>
            </nav>
            <div className="ml-auto flex items-center gap-3">
              {today && (
                <span className="hidden items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,.06)] ring-1 ring-inset ring-slate-200 md:inline-flex">
                  <CalendarDays className="h-3.5 w-3.5 text-slate-400" /> {today}
                </span>
              )}
              <div className="flex items-center gap-2.5">
                <div className="hidden text-right sm:block">
                  <p className="text-[13px] font-semibold leading-tight text-slate-800">{user?.name}</p>
                  <p className="text-[11px] capitalize leading-tight text-slate-500">{portal}</p>
                </div>
                <Avatar name={user?.name ?? '?'} />
              </div>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
