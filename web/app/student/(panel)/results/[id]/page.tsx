'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import clsx from 'clsx';
import { AlertTriangle, ArrowLeft, CheckCircle2, Hourglass, MessageSquare, PartyPopper, Trophy, XCircle } from 'lucide-react';
import { useApi } from '@/lib/useApi';
import { fmtDate, fmtScore, LANGUAGE_LABELS } from '@/lib/format';
import { Alert, Badge, Button, Card, PageLoader } from '@/components/ui';
import { VerdictBadge } from '@/components/status';

export default function ResultPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error } = useApi<any>(`/student/attempts/${id}/result`, 15_000);
  if (error) return <Alert>{error.message}</Alert>;
  if (!data) return <PageLoader />;

  const pct = data.maxScore ? Math.round((data.score / data.maxScore) * 100) : 0;

  return (
    <div className="mx-auto max-w-3xl animate-fade-up">
      <Link href="/student" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" /> Dashboard</Link>

      <Card className="overflow-hidden">
        <div className="relative bg-gradient-to-br from-ink-950 via-brand-950 to-violet-950 px-8 py-10 text-center text-white">
          <div className="grid-bg absolute inset-0 opacity-50" />
          <div className="relative">
            <p className="text-sm text-white/60">{data.teacherName}</p>
            <h1 className="mt-1 text-2xl font-bold">{data.title}</h1>
            {data.status !== 'SUBMITTED' ? (
              <p className="mt-6 text-white/80">This exam is still in progress.</p>
            ) : data.resultsPublished ? (
              <>
                <div className="relative mx-auto mt-8 h-36 w-36">
                  <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
                    <circle cx="18" cy="18" r="15.9" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="3" />
                    <circle cx="18" cy="18" r="15.9" fill="none" stroke="url(#g)" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${pct} 100`} />
                    <defs><linearGradient id="g"><stop offset="0%" stopColor="#818cf8" /><stop offset="100%" stopColor="#e879f9" /></linearGradient></defs>
                  </svg>
                  <div className="absolute inset-0 grid place-items-center">
                    <div>
                      <p className="text-3xl font-bold">{pct}%</p>
                      <p className="text-xs text-white/60">{fmtScore(data.score)} / {fmtScore(data.maxScore)}</p>
                    </div>
                  </div>
                </div>
                <p className="mt-4 flex items-center justify-center gap-2 text-white/80">{pct >= 80 ? <><PartyPopper className="h-4 w-4" /> Excellent work!</> : pct >= 50 ? 'Good effort!' : 'Keep practising, you will get there.'}</p>
              </>
            ) : (
              <div className="mt-8">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-white/10"><Hourglass className="h-7 w-7 text-violet-300" /></div>
                <p className="mt-4 text-lg font-semibold">Submitted successfully</p>
                <p className="mt-1 text-sm text-white/60">Your teacher hasn&apos;t published the results yet. This page updates by itself.</p>
              </div>
            )}
            <p className="mt-6 text-xs text-white/50">Submitted {fmtDate(data.submittedAt)}</p>
          </div>
        </div>
        {(data.autoSubmitted || data.violationCount > 0) && (
          <div className="flex items-start gap-3 border-b border-amber-100 bg-amber-50 px-6 py-3 text-sm text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {data.autoSubmitted ? `Your exam was submitted automatically${data.lockedReason ? ` (${data.lockedReason})` : ''}. ` : ''}
              {data.violationCount > 0 && `${data.violationCount} anti-cheat violation(s) were recorded.`}
            </span>
          </div>
        )}
        {data.showLeaderboard && (
          <div className="border-b border-slate-100 px-6 py-3">
            <Link href={`/student/leaderboard/${data.examId}`}><Button variant="secondary" size="sm"><Trophy className="h-4 w-4" /> View leaderboard</Button></Link>
          </div>
        )}
      </Card>

      {data.questions && (
        <div className="mt-6 space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">Question breakdown</h2>
          {data.questions.map((q: any, i: number) => (
            <Card key={q.id} className="p-5">
              <div className="flex items-start gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-900 text-sm font-bold text-white">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  {q.title && <p className="font-semibold text-slate-900">{q.title}</p>}
                  <p className="prose-q text-sm text-slate-700">{q.prompt}</p>
                </div>
                <div className="text-right">
                  <p className={clsx('text-lg font-bold', q.score >= q.points ? 'text-emerald-600' : q.score > 0 ? 'text-amber-600' : 'text-rose-600')}>
                    {q.pendingReview ? '…' : fmtScore(q.score)}<span className="text-sm text-slate-400">/{q.points}</span>
                  </p>
                  {q.pendingReview && <Badge tone="amber">being graded</Badge>}
                </div>
              </div>
              <div className="mt-4 pl-11">
                {q.type === 'MCQ' && (
                  <ul className="space-y-1.5">
                    {q.options.map((opt: string, k: number) => {
                      const chosen = q.chosen?.includes(k);
                      const correct = q.correctOptions.includes(k);
                      return (
                        <li key={k} className={clsx('flex items-center gap-2 rounded-lg border px-3 py-2 text-sm',
                          correct ? 'border-emerald-200 bg-emerald-50' : chosen ? 'border-rose-200 bg-rose-50' : 'border-slate-100')}>
                          {correct ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : chosen ? <XCircle className="h-4 w-4 text-rose-500" /> : <span className="h-4 w-4" />}
                          <span className="flex-1">{opt}</span>
                          {chosen && <span className="text-xs text-slate-500">your answer</span>}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {q.type === 'WRITTEN' && <p className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{q.answer || <i className="text-slate-400">No answer</i>}</p>}
                {q.type === 'CODE' && (
                  <>
                    <pre className="scrollbar-thin max-h-64 overflow-auto rounded-xl bg-ink-950 p-3 font-mono text-xs text-slate-100">{q.answer || '(no code)'}</pre>
                    {q.submissions[0] && (
                      <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                        Last verdict: <VerdictBadge verdict={q.submissions[0].verdict} passed={q.submissions[0].passed} total={q.submissions[0].total} />
                        <span>{LANGUAGE_LABELS[q.submissions[0].language] ?? q.submissions[0].language}</span>
                      </div>
                    )}
                  </>
                )}
                {q.feedback && (
                  <div className="mt-3 flex gap-2 rounded-xl border border-brand-100 bg-brand-50 p-3 text-sm text-brand-900">
                    <MessageSquare className="mt-0.5 h-4 w-4 shrink-0" /> {q.feedback}
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
