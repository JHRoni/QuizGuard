'use client';

import Link from 'next/link';
import { ClipboardCheck, Table2 } from 'lucide-react';
import clsx from 'clsx';
import { useApi } from '@/lib/useApi';
import { fmtDate, fmtScore } from '@/lib/format';
import { Avatar, Badge, Card, EmptyState, PageLoader } from '../ui';
import { AttemptStatusBadge } from '../status';

interface Results {
  questions: { id: string; type: string; title: string; prompt: string; points: number }[];
  attempts: {
    id: string; student: { name: string; loginId: string }; status: string; submittedAt: string | null; autoSubmitted: boolean;
    violationCount: number; score: number; maxScore: number; pendingReview: number; scores: Record<string, number | null>;
  }[];
}

export function ResultsTab({ examId }: { examId: string }) {
  const { data } = useApi<Results>(`/teacher/exams/${examId}/results`, 10_000);
  if (!data) return <PageLoader />;
  if (data.attempts.length === 0) return <Card><EmptyState icon={<Table2 className="h-6 w-6" />} title="No results yet" description="Results appear as students submit." /></Card>;
  const pending = data.attempts.reduce((s, a) => s + a.pendingReview, 0);

  return (
    <div className="space-y-4">
      {pending > 0 && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <ClipboardCheck className="h-4 w-4" /> {pending} written answer(s) are waiting for your marks. Open a student to grade them.
        </div>
      )}
      <Card className="overflow-hidden">
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">#</th>
                <th className="px-3 py-3">Student</th>
                <th className="px-3 py-3">Status</th>
                {data.questions.map((q, i) => (
                  <th key={q.id} className="px-2 py-3 text-center" title={q.title || q.prompt}>
                    Q{i + 1}<span className="block text-[10px] font-normal normal-case text-slate-400">{q.points}p</span>
                  </th>
                ))}
                <th className="px-3 py-3 text-right">Total</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.attempts.map((a, rank) => (
                <tr key={a.id} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3 text-xs font-semibold text-slate-400">{rank + 1}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={a.student.name} className="h-8 w-8" />
                      <div>
                        <p className="font-medium text-slate-900">{a.student.name}</p>
                        <p className="font-mono text-xs text-slate-500">{a.student.loginId}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-col items-start gap-1">
                      <AttemptStatusBadge status={a.status} autoSubmitted={a.autoSubmitted} />
                      {a.violationCount > 0 && <span className="text-[11px] font-medium text-rose-600">{a.violationCount} violation(s)</span>}
                    </div>
                  </td>
                  {data.questions.map((q) => {
                    const s = a.scores[q.id];
                    const full = s !== null && s >= q.points && q.points > 0;
                    return (
                      <td key={q.id} className="px-2 py-3 text-center">
                        <span className={clsx('inline-block min-w-[2.25rem] rounded-md px-1.5 py-0.5 font-mono text-xs',
                          s === null ? 'text-slate-300' : full ? 'bg-emerald-50 text-emerald-700' : s === 0 ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-700')}>
                          {s === null ? '–' : fmtScore(s)}
                        </span>
                      </td>
                    );
                  })}
                  <td className="px-3 py-3 text-right">
                    <span className="font-semibold text-slate-900">{fmtScore(a.score)}</span>
                    <span className="text-slate-400">/{fmtScore(a.maxScore)}</span>
                    {a.pendingReview > 0 && <Badge tone="amber" className="ml-2">{a.pendingReview} to grade</Badge>}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Link href={`/teacher/attempts/${a.id}`} className="text-sm font-semibold text-brand-600 hover:text-brand-700">Review →</Link>
                    <p className="text-[11px] text-slate-400">{fmtDate(a.submittedAt)}</p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
