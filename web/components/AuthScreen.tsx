'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, GraduationCap, ShieldCheck, Users } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import type { Portal } from '@/lib/types';
import { Logo } from './Logo';
import { Alert, Button, Field, Input } from './ui';

const COPY = {
  teacher: {
    icon: Users,
    badge: 'Teacher portal',
    headline: 'Build exams. Watch them live. Grade in minutes.',
    points: ['Live monitor with instant violation alerts', 'Lock, resume or give extra time per student', 'Typing replay and plagiarism radar'],
    idLabel: 'Teacher ID',
    idPlaceholder: 'e.g. t.rahman',
    accent: 'from-brand-600 via-violet-600 to-fuchsia-600',
  },
  student: {
    icon: GraduationCap,
    badge: 'Student portal',
    headline: 'Join with a code. Focus on your exam.',
    points: ['Autosave keeps your answers safe', 'Run your code against samples before submitting', 'See your results as soon as they are published'],
    idLabel: 'Student ID / Roll number',
    idPlaceholder: 'e.g. 2203073',
    accent: 'from-sky-600 via-brand-600 to-violet-600',
  },
};

export function AuthScreen({ portal, mode }: { portal: Portal; mode: 'login' | 'register' }) {
  const c = COPY[portal];
  const router = useRouter();
  const [form, setForm] = useState({ name: '', loginId: '', email: '', password: '', signupCode: '' });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);

  useEffect(() => {
    if (portal === 'teacher' && mode === 'register') {
      api<{ teacherSignupCodeRequired: boolean }>('/auth/config').then((d) => setNeedsCode(d.teacherSignupCodeRequired)).catch(() => {});
    }
    // already signed in? go straight to the panel
    api<{ user: unknown }>(`/auth/${portal}/me`).then((d) => d.user && router.replace(`/${portal}`)).catch(() => {});
  }, [portal, mode, router]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const body = mode === 'login' ? { loginId: form.loginId, password: form.password } : form;
      await api(`/auth/${portal}/${mode}`, { method: 'POST', body });
      router.replace(`/${portal}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
      setLoading(false);
    }
  }

  const other: Portal = portal === 'teacher' ? 'student' : 'teacher';

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* brand side */}
      <div className={`noise relative hidden overflow-hidden bg-gradient-to-br ${c.accent} p-12 text-white lg:flex lg:flex-col`}>
        <div className="grid-bg absolute inset-0 opacity-40" />
        <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <Link href="/" className="relative"><Logo dark /></Link>
        <div className="relative my-auto max-w-md">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
            <c.icon className="h-3.5 w-3.5" /> {c.badge}
          </span>
          <h2 className="mt-6 text-4xl font-bold leading-tight tracking-tight">{c.headline}</h2>
          <ul className="mt-8 space-y-3">
            {c.points.map((p) => (
              <li key={p} className="flex items-center gap-3 text-white/90">
                <ShieldCheck className="h-5 w-5 shrink-0 text-white/80" /> {p}
              </li>
            ))}
          </ul>
          {portal === 'teacher' ? <MonitorMock /> : <ExamMock />}
        </div>
        <p className="relative text-sm text-white/60">© QuizForge</p>
      </div>

      {/* form side */}
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800">
            <ArrowLeft className="h-4 w-4" /> Home
          </Link>
          <Link href={`/${other}/login`} className="text-sm font-medium text-brand-600 hover:text-brand-700">
            {other === 'teacher' ? 'Teacher' : 'Student'} portal →
          </Link>
        </div>
        <div className="mx-auto my-auto w-full max-w-sm py-10">
          <div className="lg:hidden"><Logo /></div>
          <div className="mt-8 lg:mt-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-100">
              <c.icon className="h-3.5 w-3.5" /> {c.badge}
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              {mode === 'login' ? 'Sign in to continue to your dashboard.' : `Register as a ${portal} to get started.`}
            </p>
          </div>

          <form onSubmit={submit} className="mt-8 space-y-4">
            {mode === 'register' && (
              <Field label="Full name">
                <Input value={form.name} onChange={set('name')} placeholder="Your name" required autoFocus />
              </Field>
            )}
            <Field label={c.idLabel} hint={mode === 'register' ? 'You will sign in with this. Not case-sensitive.' : undefined}>
              <Input value={form.loginId} onChange={set('loginId')} placeholder={c.idPlaceholder} required autoFocus={mode === 'login'} autoComplete="username" />
            </Field>
            {mode === 'register' && (
              <Field label={<>Email <span className="font-normal text-slate-400">(optional)</span></>}>
                <Input type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" />
              </Field>
            )}
            <Field label="Password" hint={mode === 'register' ? 'At least 8 characters.' : undefined}>
              <div className="relative">
                <Input
                  type={showPw ? 'text' : 'password'}
                  value={form.password}
                  onChange={set('password')}
                  required
                  minLength={mode === 'register' ? 8 : undefined}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="pr-10"
                />
                <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>
            {mode === 'register' && portal === 'teacher' && needsCode && (
              <Field label="Teacher signup code" hint="Ask your administrator for this code.">
                <Input value={form.signupCode} onChange={set('signupCode')} required />
              </Field>
            )}
            {error && <Alert>{error}</Alert>}
            <Button type="submit" size="lg" className="w-full" loading={loading}>
              {mode === 'login' ? 'Sign in' : 'Create account'}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            {mode === 'login' ? (
              <>New here? <Link href={`/${portal}/register`} className="font-semibold text-brand-600 hover:text-brand-700">Create an account</Link></>
            ) : (
              <>Already registered? <Link href={`/${portal}/login`} className="font-semibold text-brand-600 hover:text-brand-700">Sign in</Link></>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

function MonitorMock() {
  const rows = [
    { n: 'Student A', s: 'Writing', p: 80, tone: 'bg-sky-400/20 text-sky-100' },
    { n: 'Student B', s: 'Locked', p: 45, tone: 'bg-rose-400/25 text-rose-100' },
    { n: 'Student C', s: 'Submitted', p: 100, tone: 'bg-emerald-400/25 text-emerald-100' },
  ];
  return (
    <div className="mt-10 animate-float rounded-2xl bg-white/10 p-4 shadow-2xl ring-1 ring-inset ring-white/20 backdrop-blur-xl">
      <div className="mb-3 flex items-center justify-between text-xs">
        <span className="font-semibold">Live monitor</span>
        <span className="flex items-center gap-1.5 text-white/70"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> 3 online</span>
      </div>
      <div className="space-y-2">
        {rows.map((r) => (
          <div key={r.n} className="flex items-center gap-3 rounded-xl bg-white/[.06] px-3 py-2">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-white/20 text-[10px] font-bold">{r.n.slice(-1)}</span>
            <div className="flex-1">
              <p className="text-xs font-medium">{r.n}</p>
              <div className="mt-1 h-1 rounded-full bg-white/15"><div className="h-1 rounded-full bg-white/80" style={{ width: `${r.p}%` }} /></div>
            </div>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${r.tone}`}>{r.s}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ExamMock() {
  return (
    <div className="mt-10 animate-float rounded-2xl bg-white/10 p-4 shadow-2xl ring-1 ring-inset ring-white/20 backdrop-blur-xl">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold">Mid-term · Q4 of 10</span>
        <span className="rounded-lg bg-white/15 px-2 py-1 font-mono font-bold">42:18</span>
      </div>
      <div className="mt-3 grid grid-cols-10 gap-1.5">
        {Array.from({ length: 10 }).map((_, i) => (
          <span key={i} className={`h-6 rounded-md ${i < 3 ? 'bg-white/70' : i === 3 ? 'bg-white ring-2 ring-white/40' : 'bg-white/15'}`} />
        ))}
      </div>
      <div className="mt-3 rounded-xl bg-black/25 p-3 font-mono text-[11px] leading-relaxed text-white/80">
        <p><span className="text-fuchsia-200">def</span> solve(a, b):</p>
        <p>&nbsp;&nbsp;&nbsp;&nbsp;<span className="text-fuchsia-200">return</span> a + b</p>
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-[11px] text-white/70"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> All answers saved</p>
    </div>
  );
}
