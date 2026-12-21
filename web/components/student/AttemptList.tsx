'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowRight, Lock, Play, Trophy } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { startExam } from '@/lib/exam';
import { fmtDate, fmtScore } from '@/lib/format';
import { Badge, Button } from '../ui';
import { AttemptStatusBadge, ModeBadge } from '../status';
import { useToast } from '../toast';

export interface StudentAttempt {
  id: string; examId: string; title: string; mode: string; teacherName: string; status: string; startedAt: string;
  submittedAt: string | null; deadlineAt: string; autoSubmitted: boolean; resumeGranted: boolean; resultsPublished: boolean;
  showLeaderboard: boolean; score: number | null; maxScore: number;
}

export function AttemptList({ attempts }: { attempts: StudentAttempt[] }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  async function resume(a: StudentAttempt) {
    if (!a.resumeGranted && !confirm('Re-opening an exam you already started is recorded and may count as a violation. Continue?')) return;
    setBusy(a.id);
    try {
      const id = await startExam({ examId: a.examId });
      router.push(`/exam/${id}`);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Could not open the exam', 'error');
      setBusy(null);
    }
  }

  return (
    <ul className="divide-y divide-slate-100">
      {attempts.map((a) => {
        const pct = a.score !== null && a.maxScore ? Math.round((a.score / a.maxScore) * 100) : null;
        return (
          <li key={a.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold text-slate-900">{a.title}</p>
                <ModeBadge mode={a.mode} />
                <AttemptStatusBadge status={a.status} autoSubmitted={a.autoSubmitted} />
              </div>
              <p className="mt-1 text-xs text-slate-500">{a.teacherName} · {a.submittedAt ? `submitted ${fmtDate(a.submittedAt)}` : `started ${fmtDate(a.startedAt)}`}</p>
            </div>
            {a.status === 'SUBMITTED' ? (
              <div className="flex items-center gap-3">
                {a.resultsPublished && pct !== null ? (
                  <div className="text-right">
                    <p className="text-lg font-bold text-slate-900">{fmtScore(a.score)}<span className="text-sm text-slate-400">/{fmtScore(a.maxScore)}</span></p>
                    <p className="text-xs text-slate-500">{pct}%</p>
                  </div>
                ) : (
                  <Badge tone="gray">Results pending</Badge>
                )}
                {a.showLeaderboard && (
                  <Link href={`/student/leaderboard/${a.examId}`}><Button size="sm" variant="secondary"><Trophy className="h-3.5 w-3.5" /></Button></Link>
                )}
                <Link href={`/student/results/${a.id}`}><Button size="sm" variant="secondary">View <ArrowRight className="h-3.5 w-3.5" /></Button></Link>
              </div>
            ) : a.status === 'LOCKED' ? (
              <Badge tone="red"><Lock className="h-3 w-3" /> Locked: waiting for teacher</Badge>
            ) : (
              <Button size="sm" onClick={() => resume(a)} loading={busy === a.id}>
                <Play className="h-3.5 w-3.5" /> {a.resumeGranted ? 'Continue (allowed by teacher)' : 'Continue'}
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
