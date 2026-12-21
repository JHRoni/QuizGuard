'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import clsx from 'clsx';
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock, Code2, FileText, History, ListChecks, MessageSquare, PlayCircle, ShieldAlert, XCircle } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { EVENT_LABELS, fmtDate, fmtScore, fmtTime, LANGUAGE_LABELS } from '@/lib/format';
import { Alert, Avatar, Badge, Button, Card, CardHeader, Input, Modal, PageLoader, Textarea } from '@/components/ui';
import { AttemptStatusBadge, VerdictBadge } from '@/components/status';
import { AttemptActions } from '@/components/teacher/AttemptActions';
import { CodeReplay } from '@/components/teacher/CodeReplay';
import { useToast } from '@/components/toast';

const CodeEditor = dynamic(() => import('@/components/CodeEditor'), { ssr: false, loading: () => <div className="h-full bg-ink-950" /> });

const TYPE_ICON = { MCQ: ListChecks, WRITTEN: FileText, CODE: Code2 } as const;

export default function AttemptReviewPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, reload } = useApi<any>(`/teacher/attempts/${id}`);
  const [replay, setReplay] = useState<any>(null);

  if (error) return <Alert>{error.message}</Alert>;
  if (!data) return <PageLoader />;
  const { attempt, exam, questions } = data;
  const answers = new Map<string, any>(attempt.answers.map((a: any) => [a.questionId, a]));
  const minutes = attempt.submittedAt ? Math.round((new Date(attempt.submittedAt).getTime() - new Date(attempt.startedAt).getTime()) / 60000) : null;
  const violations = attempt.events.filter((e: any) => e.counted).length;

  return (
    <div className="animate-fade-up">
      <Link href={`/teacher/exams/${exam.id}`} className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="h-4 w-4" /> {exam.title}
      </Link>

      <Card className="mb-6 p-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
          <div className="flex flex-1 items-center gap-4">
            <Avatar name={attempt.student.name} className="h-14 w-14 text-base" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900">{attempt.student.name}</h1>
                <AttemptStatusBadge status={attempt.status} autoSubmitted={attempt.autoSubmitted} />
              </div>
              <p className="text-sm text-slate-500">
                <span className="font-mono">{attempt.student.loginId}</span> · started {fmtDate(attempt.startedAt)}
                {minutes !== null && ` · took ${minutes} min`}
              </p>
              {attempt.lockedReason && <p className="mt-1 text-sm font-medium text-rose-600">{attempt.lockedReason}</p>}
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-slate-900">{fmtScore(attempt.score)}<span className="text-lg text-slate-400">/{fmtScore(attempt.maxScore)}</span></p>
              <p className="text-xs uppercase tracking-wider text-slate-400">score</p>
            </div>
            <div className="text-center">
              <p className={clsx('text-3xl font-bold', violations ? 'text-rose-600' : 'text-emerald-600')}>{violations}</p>
              <p className="text-xs uppercase tracking-wider text-slate-400">violations</p>
            </div>
          </div>
        </div>
        <div className="mt-4 border-t border-slate-100 pt-4">
          <AttemptActions attempt={attempt} onDone={reload} />
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-5">
          {questions.map((q: any, i: number) => (
            <QuestionReview key={q.id} index={i} q={q} answer={answers.get(q.id)} attempt={attempt} recordTimeline={exam.recordTimeline}
              submissions={attempt.submissions.filter((s: any) => s.questionId === q.id)} onSaved={reload}
              onReplay={() => setReplay({ q, answer: answers.get(q.id) })} />
          ))}
        </div>

        <Card className="xl:sticky xl:top-6 xl:self-start">
          <CardHeader title="Proctoring timeline" subtitle={`${attempt.events.length} events`} icon={<ShieldAlert className="h-4 w-4" />} />
          {attempt.events.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">No events: a clean session.</p>
          ) : (
            <ol className="scrollbar-thin relative max-h-[70vh] overflow-y-auto px-5 py-4">
              <span className="absolute bottom-4 left-[27px] top-4 w-px bg-slate-200" />
              {attempt.events.map((e: any) => (
                <li key={e.id} className="relative flex gap-3 pb-4 last:pb-0">
                  <span className={clsx('relative z-10 mt-1 h-3.5 w-3.5 shrink-0 rounded-full border-2 border-white ring-1',
                    e.counted ? 'bg-rose-500 ring-rose-200' : e.type === 'TEACHER_ACTION' ? 'bg-emerald-500 ring-emerald-200' : 'bg-amber-400 ring-amber-200')} />
                  <div className="min-w-0 text-sm">
                    <p className="font-medium text-slate-800">{EVENT_LABELS[e.type] ?? e.type}{e.counted && <Badge tone="red" className="ml-2">violation</Badge>}</p>
                    {e.detail && <p className="text-xs text-slate-500">{e.detail}</p>}
                    <p className="font-mono text-[11px] text-slate-400">{fmtTime(e.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      <Modal open={!!replay} onClose={() => setReplay(null)} size="lg" title="Typing replay"
        description={replay ? `${replay.q.title || replay.q.prompt.slice(0, 80)}` : ''}>
        {replay && <CodeReplay attemptId={attempt.id} questionId={replay.q.id} isCode={replay.q.type === 'CODE'} language={replay.answer?.language} />}
      </Modal>
    </div>
  );
}

function QuestionReview({ q, index, answer, attempt, submissions, onSaved, onReplay, recordTimeline }: any) {
  const toast = useToast();
  const [score, setScore] = useState<string>(answer?.manualScore != null ? String(answer.manualScore) : '');
  const [feedback, setFeedback] = useState<string>(answer?.feedback ?? '');
  const [saving, setSaving] = useState(false);
  const Icon = TYPE_ICON[q.type as keyof typeof TYPE_ICON];
  const effective = answer ? answer.manualScore ?? answer.autoScore ?? 0 : 0;
  const pending = q.type === 'WRITTEN' && answer?.value && answer.manualScore == null;

  async function save() {
    setSaving(true);
    try {
      await api(`/teacher/attempts/${attempt.id}/questions/${q.id}`, {
        method: 'PATCH',
        body: { manualScore: score === '' ? null : Number(score), feedback: feedback || null },
      });
      toast('Grade saved');
      onSaved();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Failed', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className={clsx(pending && 'ring-2 ring-amber-200')}>
      <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-900 text-sm font-bold text-white">{index + 1}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={q.type === 'MCQ' ? 'sky' : q.type === 'WRITTEN' ? 'amber' : 'violet'}><Icon className="h-3 w-3" /> {q.type === 'MCQ' ? 'MCQ' : q.type === 'WRITTEN' ? 'Written' : 'Code'}</Badge>
            {q.title && <span className="font-semibold text-slate-900">{q.title}</span>}
            {pending && <Badge tone="amber">Needs grading</Badge>}
          </div>
          <p className="prose-q mt-2 text-sm text-slate-700">{q.prompt}</p>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold text-slate-900">{fmtScore(effective)}<span className="text-sm text-slate-400">/{q.points}</span></p>
          {answer?.manualScore != null && <p className="text-[10px] uppercase text-brand-600">manual</p>}
        </div>
      </div>

      <div className="space-y-4 p-5">
        {q.type === 'MCQ' && (
          <ul className="space-y-1.5">
            {(q.options as string[]).map((opt, i) => {
              const chosen = q.chosen?.includes(i);
              const correct = (q.correctOptions as number[]).includes(i);
              return (
                <li key={i} className={clsx('flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm',
                  correct ? 'border-emerald-200 bg-emerald-50' : chosen ? 'border-rose-200 bg-rose-50' : 'border-slate-100')}>
                  {correct ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : chosen ? <XCircle className="h-4 w-4 text-rose-500" /> : <span className="h-4 w-4" />}
                  <span className="flex-1">{opt}</span>
                  {chosen && <Badge tone={correct ? 'green' : 'red'}>student</Badge>}
                </li>
              );
            })}
            {!q.chosen?.length && <p className="text-sm italic text-slate-400">Not answered</p>}
          </ul>
        )}

        {q.type === 'WRITTEN' && (
          <div className="rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
            {answer?.value ? <p className="whitespace-pre-wrap">{answer.value}</p> : <p className="italic text-slate-400">Not answered</p>}
            {answer?.value && <p className="mt-2 text-xs text-slate-400">{answer.value.trim().split(/\s+/).length} words</p>}
          </div>
        )}

        {q.type === 'CODE' && (
          <>
            {answer?.value ? (
              <div>
                <p className="mb-2 text-xs font-medium text-slate-500">Final code · {LANGUAGE_LABELS[answer.language] ?? answer.language}</p>
                <div className="h-72 overflow-hidden rounded-xl"><CodeEditor value={answer.value} language={answer.language} readOnly height="288px" /></div>
              </div>
            ) : <p className="text-sm italic text-slate-400">No code written</p>}
            {submissions.length > 0 && (
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500"><History className="h-3.5 w-3.5" /> Submissions ({submissions.length})</p>
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                  {submissions.map((s: any) => (
                    <li key={s.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                      <VerdictBadge verdict={s.verdict} passed={s.passed} total={s.total} />
                      <span className="text-xs text-slate-500">{LANGUAGE_LABELS[s.language] ?? s.language}</span>
                      {s.details?.final && <Badge>auto at submit</Badge>}
                      <span className="ml-auto font-mono text-xs text-slate-400"><Clock className="mr-1 inline h-3 w-3" />{fmtTime(s.createdAt)}</span>
                      <span className="w-12 text-right text-xs font-semibold">{fmtScore(s.score)} pts</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}

        {q.type !== 'MCQ' && recordTimeline && (
          <Button variant="secondary" size="sm" onClick={onReplay} disabled={!q.snapshotCount}>
            <PlayCircle className="h-4 w-4" /> Replay typing {q.snapshotCount ? `(${q.snapshotCount} snapshots)` : '(none recorded)'}
          </Button>
        )}

        <div className="grid gap-3 rounded-xl border border-dashed border-slate-200 p-3 sm:grid-cols-[150px_1fr_auto] sm:items-start">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">{q.type === 'WRITTEN' ? 'Marks' : 'Override marks'}</label>
            <Input type="number" min={0} max={q.points} step="0.5" value={score} placeholder={q.type === 'WRITTEN' ? `0–${q.points}` : `auto: ${fmtScore(answer?.autoScore ?? 0)}`}
              onChange={(e) => setScore(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-medium text-slate-500"><MessageSquare className="h-3 w-3" /> Feedback for the student</label>
            <Textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} className="min-h-[42px]" rows={1} placeholder="Optional" />
          </div>
          <Button className="sm:mt-5" onClick={save} loading={saving}>Save</Button>
        </div>
        {attempt.status !== 'SUBMITTED' && q.type === 'WRITTEN' && (
          <p className="flex items-center gap-1.5 text-xs text-amber-600"><AlertTriangle className="h-3.5 w-3.5" /> The student is still working: you can grade after they submit.</p>
        )}
      </div>
    </Card>
  );
}
