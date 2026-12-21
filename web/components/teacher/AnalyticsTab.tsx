'use client';

import { Award, BarChart3, Clock, Sigma, TrendingDown, TrendingUp } from 'lucide-react';
import clsx from 'clsx';
import { useApi } from '@/lib/useApi';
import { fmtScore } from '@/lib/format';
import { Card, CardHeader, EmptyState, PageLoader, StatCard } from '../ui';

interface Analytics {
  summary: { submitted: number; inProgress: number; maxScore: number; average: number; median: number; highest: number; lowest: number; avgMinutes: number; autoSubmitted: number };
  distribution: { label: string; count: number }[];
  questions: { id: string; label: string; title: string; type: string; points: number; answered: number; average: number; averagePct: number; fullMarks: number }[];
}

export function AnalyticsTab({ examId }: { examId: string }) {
  const { data } = useApi<Analytics>(`/teacher/exams/${examId}/analytics`);
  if (!data) return <PageLoader />;
  const s = data.summary;
  if (s.submitted === 0) return <Card><EmptyState icon={<BarChart3 className="h-6 w-6" />} title="No submissions yet" description="Analytics appear once students submit." /></Card>;
  const maxCount = Math.max(1, ...data.distribution.map((d) => d.count));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard icon={<Sigma className="h-5 w-5" />} label="Average" value={`${fmtScore(s.average)} / ${fmtScore(s.maxScore)}`} hint={`${s.maxScore ? Math.round((s.average / s.maxScore) * 100) : 0}%`} />
        <StatCard icon={<BarChart3 className="h-5 w-5" />} label="Median" value={fmtScore(s.median)} tone="violet" />
        <StatCard icon={<TrendingUp className="h-5 w-5" />} label="Highest" value={fmtScore(s.highest)} tone="green" />
        <StatCard icon={<TrendingDown className="h-5 w-5" />} label="Lowest" value={fmtScore(s.lowest)} tone="red" />
        <StatCard icon={<Clock className="h-5 w-5" />} label="Avg. time" value={`${Math.round(s.avgMinutes)} min`} tone="sky" hint={`${s.autoSubmitted} auto-submitted`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_1.2fr]">
        <Card>
          <CardHeader title="Score distribution" subtitle={`${s.submitted} submissions`} icon={<BarChart3 className="h-4 w-4" />} />
          <div className="flex h-64 items-end gap-2 px-5 pb-5 pt-8">
            {data.distribution.map((d) => (
              <div key={d.label} className="flex flex-1 flex-col items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">{d.count || ''}</span>
                <div className="w-full rounded-t-lg bg-gradient-to-t from-brand-600 to-violet-400 transition-all" style={{ height: `${(d.count / maxCount) * 170}px`, minHeight: d.count ? 6 : 2, opacity: d.count ? 1 : 0.15 }} />
                <span className="text-[10px] text-slate-400">{d.label.split('-')[0]}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Question difficulty" subtitle="Average score per question: low bars show topics to re-teach" icon={<Award className="h-4 w-4" />} />
          <ul className="divide-y divide-slate-100">
            {data.questions.map((q) => (
              <li key={q.id} className="flex items-center gap-4 px-5 py-3">
                <span className="w-8 text-sm font-bold text-slate-400">{q.label}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-slate-800">{q.title}</p>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className={clsx('h-full rounded-full', q.averagePct >= 70 ? 'bg-emerald-500' : q.averagePct >= 40 ? 'bg-amber-500' : 'bg-rose-500')} style={{ width: `${q.averagePct}%` }} />
                  </div>
                </div>
                <div className="w-24 text-right text-xs">
                  <p className="font-semibold text-slate-800">{q.averagePct}%</p>
                  <p className="text-slate-400">{q.fullMarks}/{q.answered} full marks</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
