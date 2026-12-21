import Link from 'next/link';
import {
  Activity, ArrowRight, CheckCircle2, Code2, Eye, FileText, GraduationCap, KeyRound, ListChecks, Lock, MonitorX, PlayCircle,
  ShieldCheck, Sparkles, Trophy, Users,
} from 'lucide-react';
import { Logo } from '@/components/Logo';

const features = [
  { icon: ListChecks, title: 'MCQ, written & code', text: 'Single or multi-answer MCQs, long written answers and full programming problems in one exam.' },
  { icon: Code2, title: 'Built-in code judge', text: 'Students run code on samples and submit against hidden tests. Python, C, C++, Java and JavaScript.' },
  { icon: MonitorX, title: 'Tab & window tracking', text: 'Leaving the tab, exiting fullscreen or plugging in a second screen is detected and logged instantly.' },
  { icon: Lock, title: 'Your rules on violations', text: 'Log only, lock until you allow them back, or auto-submit. Give extra time or reset warnings anytime.' },
  { icon: PlayCircle, title: 'Typing replay', text: 'Replay how every answer was typed, keystroke by keystroke. Large pastes are flagged in red.' },
  { icon: Eye, title: 'Plagiarism radar', text: 'Code is compared by structure, not names: renamed variables and moved comments still match.' },
];

const steps = [
  { icon: FileText, title: 'Build', text: 'Create questions, test cases and anti-cheat rules. Publish to get an access code.' },
  { icon: KeyRound, title: 'Share the code', text: 'Students join with the code, read the rules and start in a locked-down exam room.' },
  { icon: Activity, title: 'Watch live', text: 'See progress, time and violations in real time. Lock, resume or add time per student.' },
  { icon: Trophy, title: 'Grade & publish', text: 'MCQ and code grade themselves. Mark written answers, then publish results in one click.' },
];

export default function Home() {
  return (
    <div className="min-h-screen overflow-hidden bg-ink-950 text-white">
      {/* hero */}
      <div className="relative">
        <div className="grid-bg grid-fade absolute inset-0" />
        <div className="absolute -top-48 left-1/2 h-[620px] w-[1100px] -translate-x-1/2 rounded-full bg-gradient-to-r from-brand-600/40 via-violet-600/35 to-fuchsia-600/30 blur-[120px]" />
        <header className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
          <Logo dark />
          <nav className="flex items-center gap-1 text-sm">
            <a href="#features" className="hidden rounded-xl px-4 py-2 font-medium text-slate-400 transition hover:text-white sm:block">Features</a>
            <a href="#how" className="hidden rounded-xl px-4 py-2 font-medium text-slate-400 transition hover:text-white sm:block">How it works</a>
            <Link href="/student/login" className="rounded-xl px-4 py-2 font-medium text-slate-300 transition hover:bg-white/5 hover:text-white">Student sign in</Link>
            <Link href="/teacher/login" className="ml-1 rounded-xl bg-white px-4 py-2 font-semibold text-slate-900 shadow-lg shadow-white/10 transition hover:bg-slate-100">Teacher portal</Link>
          </nav>
        </header>

        <section className="relative mx-auto max-w-6xl px-6 pb-16 pt-14 text-center sm:pt-20">
          <span className="inline-flex animate-fade-up items-center gap-2 rounded-full bg-white/[.06] px-3.5 py-1.5 text-xs font-medium text-slate-300 ring-1 ring-inset ring-white/10 backdrop-blur">
            <Sparkles className="h-3.5 w-3.5 text-violet-300" /> Proctored exams · Coding contests · Live monitoring
          </span>
          <h1 className="mx-auto mt-7 max-w-5xl animate-fade-up text-[44px] font-semibold leading-[1.05] tracking-[-0.04em] sm:text-[68px]">
            Exams students <span className="gradient-text whitespace-nowrap">can&apos;t cheat on.</span>
            <br className="hidden sm:block" /> Graded in minutes.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl animate-fade-up text-lg leading-relaxed text-slate-400">
            QuizForge brings quizzes, written exams and programming contests together, with anti-cheat built in and a live view of every student.
          </p>
          <div className="mt-9 flex animate-fade-up flex-wrap items-center justify-center gap-3">
            <Link href="/teacher/register" className="group inline-flex h-12 items-center gap-2 rounded-xl bg-[linear-gradient(180deg,#7472ff,#4f46e5)] px-6 font-semibold shadow-glow-lg ring-1 ring-inset ring-white/20 transition hover:brightness-110">
              <Users className="h-4 w-4" /> Start as a teacher <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </Link>
            <Link href="/student/login" className="inline-flex h-12 items-center gap-2 rounded-xl bg-white/[.06] px-6 font-semibold ring-1 ring-inset ring-white/15 backdrop-blur transition hover:bg-white/10">
              <GraduationCap className="h-4 w-4 text-violet-300" /> I&apos;m a student
            </Link>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-slate-500">
            {['One attempt per student', 'Server-side enforcement', 'Autosave every 4s'].map((t) => (
              <span key={t} className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-400" /> {t}</span>
            ))}
          </div>

          <ProductPreview />
        </section>
      </div>

      {/* features */}
      <section id="features" className="relative mx-auto max-w-6xl px-6 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-violet-300">Features</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">Everything an exam needs, from start to finish</h2>
          <p className="mt-4 text-slate-400">Build the exam, run it, watch it live, then grade it.</p>
        </div>
        <div className="mt-14 grid gap-px overflow-hidden rounded-3xl bg-white/[.06] ring-1 ring-white/[.06] sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="group relative bg-ink-950 p-7 transition hover:bg-ink-900">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-b from-white/[.12] to-white/[.03] ring-1 ring-inset ring-white/10 transition group-hover:shadow-glow">
                <f.icon className="h-5 w-5 text-violet-300" />
              </div>
              <h3 className="mt-5 font-semibold tracking-[-0.01em]">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* how it works */}
      <section id="how" className="relative mx-auto max-w-6xl px-6 pb-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-violet-300">How it works</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">From idea to graded results in four steps</h2>
        </div>
        <div className="relative mt-14 grid gap-6 md:grid-cols-4">
          <div className="absolute left-[12%] right-[12%] top-6 hidden h-px bg-gradient-to-r from-transparent via-white/15 to-transparent md:block" />
          {steps.map((s, i) => (
            <div key={s.title} className="relative text-center">
              <div className="relative mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-fuchsia-500 shadow-glow ring-4 ring-ink-950">
                <s.icon className="h-5 w-5" />
              </div>
              <p className="mt-5 text-xs font-semibold text-violet-300">Step {i + 1}</p>
              <h3 className="mt-1 font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* final CTA */}
      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="hero-mesh noise relative overflow-hidden rounded-[32px] px-8 py-14 text-center shadow-glow-lg">
          <div className="grid-bg grid-fade absolute inset-0 opacity-70" />
          <div className="relative">
            <ShieldCheck className="mx-auto h-10 w-10 text-violet-200" />
            <h2 className="mx-auto mt-4 max-w-2xl text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">Run your next exam with confidence</h2>
            <p className="mx-auto mt-3 max-w-xl text-white/70">Create an account, build an exam and share the code. Your students can start in minutes.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/teacher/register" className="inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 font-semibold text-brand-700 shadow-xl transition hover:bg-brand-50">Create teacher account <ArrowRight className="h-4 w-4" /></Link>
              <Link href="/student/register" className="inline-flex h-12 items-center gap-2 rounded-xl bg-white/10 px-6 font-semibold ring-1 ring-inset ring-white/20 transition hover:bg-white/15">Student sign up</Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/5 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-6 text-sm text-slate-500 sm:flex-row">
          <Logo dark />
          <span>Built with Next.js, Express &amp; MySQL</span>
        </div>
      </footer>
    </div>
  );
}

/** Stylised (static) preview of the teacher's live monitor. */
function ProductPreview() {
  const rows = [
    { n: 'Student A', id: '2203011', s: 'Writing', tone: 'bg-sky-500/15 text-sky-300 ring-sky-400/20', p: 72, v: 0, t: '31:04' },
    { n: 'Student B', id: '2203027', s: 'Locked', tone: 'bg-rose-500/15 text-rose-300 ring-rose-400/20', p: 40, v: 2, t: '28:51' },
    { n: 'Student C', id: '2203035', s: 'Writing', tone: 'bg-sky-500/15 text-sky-300 ring-sky-400/20', p: 88, v: 1, t: '30:12' },
    { n: 'Student D', id: '2203042', s: 'Submitted', tone: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/20', p: 100, v: 0, t: '27/30' },
  ];
  return (
    <div className="relative mx-auto mt-16 max-w-5xl">
      <div className="absolute -inset-x-10 -bottom-10 top-10 rounded-[40px] bg-gradient-to-r from-brand-600/30 via-violet-600/30 to-fuchsia-600/30 blur-3xl" />
      <div className="relative overflow-hidden rounded-2xl bg-ink-900/90 text-left shadow-2xl ring-1 ring-white/10 backdrop-blur">
        <div className="flex items-center gap-2 border-b border-white/[.06] px-4 py-3">
          <span className="h-3 w-3 rounded-full bg-rose-400/80" /><span className="h-3 w-3 rounded-full bg-amber-400/80" /><span className="h-3 w-3 rounded-full bg-emerald-400/80" />
          <span className="ml-3 rounded-md bg-white/[.05] px-3 py-1 text-[11px] text-slate-400">quizforge · Live monitor · CSE Mid-term</span>
        </div>
        <div className="grid gap-4 p-5 md:grid-cols-[1fr_250px]">
          <div className="space-y-2">
            <div className="mb-3 grid grid-cols-4 gap-2">
              {[['Joined', '48'], ['Writing', '41'], ['Locked', '2'], ['Submitted', '5']].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-white/[.04] p-3 ring-1 ring-inset ring-white/[.06]">
                  <p className="text-[10px] text-slate-500">{k}</p>
                  <p className="text-lg font-semibold">{v}</p>
                </div>
              ))}
            </div>
            {rows.map((r) => (
              <div key={r.n} className="flex items-center gap-3 rounded-xl bg-white/[.03] px-3 py-2.5 ring-1 ring-inset ring-white/[.05]">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-violet-500 text-[10px] font-bold">{r.n.slice(-1)}</span>
                <div className="w-28">
                  <p className="text-xs font-medium">{r.n}</p>
                  <p className="font-mono text-[10px] text-slate-500">{r.id}</p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${r.tone}`}>{r.s}</span>
                <div className="hidden flex-1 sm:block"><div className="h-1.5 rounded-full bg-white/10"><div className="h-1.5 rounded-full bg-gradient-to-r from-brand-400 to-fuchsia-400" style={{ width: `${r.p}%` }} /></div></div>
                <span className={`text-[11px] font-semibold ${r.v ? 'text-rose-300' : 'text-slate-500'}`}>⚠ {r.v}</span>
                <span className="w-12 text-right font-mono text-[11px] text-slate-400">{r.t}</span>
              </div>
            ))}
          </div>
          <div className="hidden rounded-xl bg-white/[.03] p-3 ring-1 ring-inset ring-white/[.06] md:block">
            <p className="mb-3 text-xs font-semibold">Activity</p>
            {[['bg-rose-400', 'Student B left the tab'], ['bg-amber-400', 'Student C: paste blocked'], ['bg-emerald-400', 'Teacher allowed Student B'], ['bg-rose-400', 'Student B exited fullscreen']].map(([c, t], i) => (
              <div key={i} className="flex items-start gap-2 py-1.5">
                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${c}`} />
                <p className="text-[11px] leading-snug text-slate-300">{t}<span className="block text-[10px] text-slate-500">{i + 1}m ago</span></p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
