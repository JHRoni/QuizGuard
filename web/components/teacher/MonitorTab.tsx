'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Activity, AlertTriangle, Lock, Radio, Send, Users } from 'lucide-react';
import { useApi } from '@/lib/useApi';
import { EVENT_LABELS, fmtCountdown, fmtScore, timeAgo } from '@/lib/format';
import { Avatar, Card, CardHeader, EmptyState, PageLoader, Progress, StatCard } from '../ui';
import { AttemptStatusBadge } from '../status';
import { AttemptActions } from './AttemptActions';

interface Monitor {
  serverNow: string;
  questionCount: number;
  attempts: {
    id: string; student: { name: string; loginId: string }; status: string; startedAt: string; deadlineAt: string;
    submittedAt: string | null; lastSeenAt: string; online: boolean; violationCount: number; lockedReason: string | null;
    autoSubmitted: boolean; answered: number; score: number; maxScore: number;
  }[];
  feed: { id: string; type: string; detail: string | null; counted: boolean; createdAt: string; attemptId: string; student: { name: string } }[];
}

export function MonitorTab({ examId }: { examId: string }) {
  const { data, reload } = useApi<Monitor>(`/teacher/exams/${examId}/monitor`, 4000);
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);
  if (!data) return <PageLoader />;

  const offset = new Date(data.serverNow).getTime() - Date.now();
  const active = data.attempts.filter((a) => a.status === 'IN_PROGRESS');
  const locked = data.attempts.filter((a) => a.status === 'LOCKED');
  const done = data.attempts.filter((a) => a.status === 'SUBMITTED');

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={<Users className="h-5 w-5" />} label="Joined" value={data.attempts.length} />
        <StatCard icon={<Radio className="h-5 w-5" />} label="Writing now" value={active.length} tone="sky" hint={`${active.filter((a) => a.online).length} online`} />
        <StatCard icon={<Lock className="h-5 w-5" />} label="Locked" value={locked.length} tone="red" hint={locked.length ? 'waiting for your decision' : 'nobody locked'} />
        <StatCard icon={<Send className="h-5 w-5" />} label="Submitted" value={done.length} tone="green" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <Card className="overflow-hidden">
          <CardHeader title="Students" subtitle="Updates every 4 seconds" icon={<Activity className="h-4 w-4" />} />
          {data.attempts.length === 0 ? (
            <EmptyState icon={<Users className="h-6 w-6" />} title="Nobody has joined yet" description="Share the access code. Students appear here the moment they start." />
          ) : (
            <div className="divide-y divide-slate-100">
              {[...locked, ...active, ...done].map((a) => {
                const left = new Date(a.deadlineAt).getTime() - (Date.now() + offset);
                const pct = data.questionCount ? (a.answered / data.questionCount) * 100 : 0;
                return (
                  <div key={a.id} className={clsx('flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4 transition hover:bg-slate-50/70', a.status === 'LOCKED' && 'bg-rose-50/60 hover:bg-rose-50')}>
                    <Link href={`/teacher/attempts/${a.id}`} className="flex min-w-[200px] flex-1 items-center gap-3">
                      <div className="relative">
                        <Avatar name={a.student.name} />
                        {a.status !== 'SUBMITTED' && (
                          <span className={clsx('absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white', a.online ? 'animate-pulse-ring bg-emerald-500' : 'bg-slate-300')}
                            title={a.online ? 'Online' : `Last seen ${timeAgo(a.lastSeenAt)}`} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900 hover:text-brand-700">{a.student.name}</p>
                        <p className="font-mono text-xs text-slate-500">{a.student.loginId}</p>
                      </div>
                    </Link>
                    <div className="flex shrink-0 flex-wrap items-center gap-5">
                      <AttemptStatusBadge status={a.status} autoSubmitted={a.autoSubmitted} />
                      <div className="w-28">
                        <p className="mb-1 text-[11px] text-slate-500">{a.answered}/{data.questionCount} answered</p>
                        <Progress value={pct} />
                      </div>
                      <span className={clsx('inline-flex items-center gap-1 text-xs font-semibold', a.violationCount ? 'text-rose-600' : 'text-slate-400')}>
                        <AlertTriangle className="h-3.5 w-3.5" /> {a.violationCount}
                      </span>
                      <span className="w-16 font-mono text-xs text-slate-600">
                        {a.status === 'SUBMITTED' ? `${fmtScore(a.score)}/${fmtScore(a.maxScore)}` : fmtCountdown(left)}
                      </span>
                    </div>
                    <AttemptActions attempt={a} onDone={reload} compact />
                    {a.status === 'LOCKED' && a.lockedReason && <p className="w-full text-xs font-medium text-rose-600">{a.lockedReason}</p>}
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="xl:sticky xl:top-6 xl:self-start">
          <CardHeader title="Activity feed" icon={<AlertTriangle className="h-4 w-4" />} />
          {data.feed.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">No events yet.</p>
          ) : (
            <ul className="scrollbar-thin max-h-[560px] divide-y divide-slate-100 overflow-y-auto">
              {data.feed.map((e) => (
                <li key={e.id}>
                  <Link href={`/teacher/attempts/${e.attemptId}`} className="flex gap-3 px-5 py-3 hover:bg-slate-50">
                    <span className={clsx('mt-1.5 h-2 w-2 shrink-0 rounded-full', e.counted ? 'bg-rose-500' : e.type === 'TEACHER_ACTION' ? 'bg-emerald-500' : 'bg-amber-400')} />
                    <div className="min-w-0 text-sm">
                      <p className="text-slate-800"><span className="font-semibold">{e.student.name}</span> · {EVENT_LABELS[e.type] ?? e.type}</p>
                      {e.detail && <p className="truncate text-xs text-slate-500">{e.detail}</p>}
                      <p className="text-xs text-slate-400">{timeAgo(e.createdAt)}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
