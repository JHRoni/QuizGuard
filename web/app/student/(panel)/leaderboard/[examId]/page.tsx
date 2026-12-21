'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import clsx from 'clsx';
import { ArrowLeft, Crown, Medal, Trophy } from 'lucide-react';
import { useApi } from '@/lib/useApi';
import { fmtScore } from '@/lib/format';
import { Alert, Avatar, Badge, Card, PageHeader, PageLoader } from '@/components/ui';

export default function LeaderboardPage() {
  const { examId } = useParams<{ examId: string }>();
  const { data, error } = useApi<any>(`/student/exams/${examId}/leaderboard`, 10_000);
  if (error) return <Alert>{error.message}</Alert>;
  if (!data) return <PageLoader />;

  return (
    <div className="mx-auto max-w-3xl animate-fade-up">
      <Link href="/student" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" /> Dashboard</Link>
      <PageHeader title={<span className="flex items-center gap-3"><Trophy className="h-7 w-7 text-amber-500" /> Leaderboard</span>} subtitle={`${data.title} · updates live`} />
      <Card className="overflow-hidden">
        <ul className="divide-y divide-slate-100">
          {data.rows.map((r: any) => (
            <li key={r.rank} className={clsx('flex items-center gap-4 px-5 py-3.5', r.isMe && 'bg-brand-50/70')}>
              <span className={clsx('grid h-9 w-9 place-items-center rounded-xl text-sm font-bold',
                r.rank === 1 ? 'bg-amber-100 text-amber-700' : r.rank === 2 ? 'bg-slate-200 text-slate-700' : r.rank === 3 ? 'bg-orange-100 text-orange-700' : 'text-slate-400')}>
                {r.rank === 1 ? <Crown className="h-4 w-4" /> : r.rank <= 3 ? <Medal className="h-4 w-4" /> : r.rank}
              </span>
              <Avatar name={r.name} className="h-8 w-8" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-slate-900">{r.name} {r.isMe && <Badge tone="brand">you</Badge>}</p>
                <p className="text-xs text-slate-500">{r.solved} problem(s) solved{r.status !== 'SUBMITTED' && ' · still working'}</p>
              </div>
              <p className="font-mono text-lg font-bold text-slate-900">{fmtScore(r.score)}<span className="text-sm text-slate-400">/{fmtScore(r.maxScore)}</span></p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
