'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarClock, CheckCircle2, Clock, Code2, Copy, Eye, FileText, Gauge, ListChecks, Lock, Maximize, MonitorSmartphone, Rocket, Send, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { startExam } from '@/lib/exam';
import { fmtDate } from '@/lib/format';
import { Alert, Button, Card, PageLoader } from '@/components/ui';
import { ModeBadge } from '@/components/status';

export default function JoinPreviewPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [agree, setAgree] = useState(false);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    api('/student/exams/lookup', { method: 'POST', body: { code: decodeURIComponent(code) } })
      .then(setData)
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Could not find the exam'));
  }, [code]);

  async function start() {
    setStarting(true);
    setError('');
    try {
      const attemptId = await startExam({ code: decodeURIComponent(code) });
      router.push(`/exam/${attemptId}`);
    } catch (e) {
      const err = e as ApiError;
      if (err.code === 'ALREADY_SUBMITTED' && err.data?.attemptId) return router.push(`/student/results/${err.data.attemptId}`);
      setError(err.message ?? 'Could not start');
      setStarting(false);
    }
  }

  if (error && !data) {
    return (
      <div className="mx-auto max-w-lg pt-10">
        <Alert>{error}</Alert>
        <Link href="/student/join" className="mt-4 inline-flex items-center gap-1 text-sm text-brand-600"><ArrowLeft className="h-4 w-4" /> Try another code</Link>
      </div>
    );
  }
  if (!data) return <PageLoader label="Finding exam…" />;
  const { exam, attempt } = data;
  const r = exam.rules;
  const now = Date.now();
  const notYet = exam.startsAt && new Date(exam.startsAt).getTime() > now;
  const ended = exam.status === 'CLOSED' || (exam.endsAt && new Date(exam.endsAt).getTime() < now);

  const rules = [
    r.requireFullscreen && { icon: Maximize, text: 'The exam runs in fullscreen. Leaving fullscreen is a violation.' },
    { icon: Eye, text: 'Switching tabs, windows or apps is detected and reported to your teacher.' },
    r.blockCopyPaste && { icon: Copy, text: 'Copy, paste and right-click are disabled.' },
    r.detectMultiScreen && { icon: MonitorSmartphone, text: 'Using a second monitor is detected.' },
    r.recordTimeline && { icon: Gauge, text: 'Your typing is recorded so your teacher can replay it.' },
    {
      icon: r.violationAction === 'AUTO_SUBMIT' ? Send : r.violationAction === 'LOCK' ? Lock : ShieldCheck,
      text: r.violationAction === 'LOG_ONLY'
        ? 'Violations are logged for your teacher.'
        : `After ${r.maxViolations} warning(s), the next violation ${r.violationAction === 'LOCK' ? 'locks your exam until your teacher lets you continue' : 'submits your exam immediately'}.`,
    },
    { icon: CheckCircle2, text: 'Your answers save automatically every few seconds. You can enter this exam only once.' },
  ].filter(Boolean) as { icon: any; text: string }[];

  return (
    <div className="mx-auto max-w-3xl animate-fade-up">
      <Link href="/student" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" /> Dashboard</Link>
      <Card className="overflow-hidden">
        <div className="relative bg-gradient-to-br from-ink-950 via-brand-950 to-violet-950 p-8 text-white">
          <div className="grid-bg absolute inset-0 opacity-50" />
          <div className="relative">
            <ModeBadge mode={exam.mode} />
            <h1 className="mt-3 text-3xl font-bold tracking-tight">{exam.title}</h1>
            <p className="mt-1 text-white/60">by {exam.teacherName}</p>
            <div className="mt-6 flex flex-wrap gap-6 text-sm">
              <span className="flex items-center gap-2"><Clock className="h-4 w-4 text-violet-300" /> {exam.durationMinutes} minutes</span>
              <span className="flex items-center gap-2"><ListChecks className="h-4 w-4 text-violet-300" /> {exam.questionCount} questions · {exam.totalPoints} points</span>
              {exam.types.includes('CODE') && <span className="flex items-center gap-2"><Code2 className="h-4 w-4 text-violet-300" /> Includes programming</span>}
              {exam.types.includes('WRITTEN') && <span className="flex items-center gap-2"><FileText className="h-4 w-4 text-violet-300" /> Includes written answers</span>}
              {(exam.startsAt || exam.endsAt) && <span className="flex items-center gap-2"><CalendarClock className="h-4 w-4 text-violet-300" /> {fmtDate(exam.startsAt)} → {fmtDate(exam.endsAt)}</span>}
            </div>
          </div>
        </div>
        <div className="space-y-6 p-6 sm:p-8">
          {exam.description && <p className="prose-q rounded-xl bg-slate-50 p-4 text-sm text-slate-700">{exam.description}</p>}
          <div>
            <h2 className="mb-3 flex items-center gap-2 font-semibold text-slate-900"><ShieldCheck className="h-5 w-5 text-brand-600" /> Exam rules</h2>
            <ul className="space-y-2.5">
              {rules.map((rule, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-slate-700">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600"><rule.icon className="h-3.5 w-3.5" /></span>
                  <span className="pt-1">{rule.text}</span>
                </li>
              ))}
            </ul>
          </div>

          {error && <Alert>{error}</Alert>}

          {attempt?.status === 'SUBMITTED' ? (
            <Link href={`/student/results/${attempt.id}`}><Button size="lg" className="w-full">You already took this exam. View result</Button></Link>
          ) : attempt?.status === 'LOCKED' ? (
            <Alert tone="amber">Your exam is locked. Ask your teacher to let you continue, then come back here.</Alert>
          ) : notYet ? (
            <Alert tone="amber">This exam opens at {fmtDate(exam.startsAt)}.</Alert>
          ) : ended ? (
            <Alert>This exam is closed.</Alert>
          ) : (
            <>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm text-slate-700 hover:bg-slate-50">
                <input type="checkbox" className="mt-0.5 h-4 w-4 rounded" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                I have read the rules. I will work alone, stay in this window, and I know violations are reported to my teacher.
              </label>
              <Button size="lg" className="w-full" disabled={!agree} loading={starting} onClick={start}>
                <Rocket className="h-5 w-5" /> {attempt ? 'Continue exam' : 'Start exam'}
              </Button>
              {attempt && !attempt.resumeGranted && <p className="text-center text-xs text-amber-600">You started this exam before. Re-entering is recorded as a violation.</p>}
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
