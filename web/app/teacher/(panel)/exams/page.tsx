'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Clock, FilePlus2, Library, Search, Users } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Input, PageHeader, PageLoader } from '@/components/ui';
import { ExamStatusBadge, ModeBadge } from '@/components/status';
import { useApi } from '@/lib/useApi';
import { fmtDate } from '@/lib/format';

interface ExamRow {
  id: string; title: string; mode: string; status: string; accessCode: string; durationMinutes: number;
  startsAt: string | null; endsAt: string | null; resultsPublished: boolean; questionCount: number; totalPoints: number;
  attemptCount: number; liveCount: number; createdAt: string;
}

export default function ExamsPage() {
  const { data } = useApi<ExamRow[]>('/teacher/exams', 15_000);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'PUBLISHED' | 'DRAFT' | 'CLOSED'>('ALL');
  if (!data) return <PageLoader />;
  const rows = data.filter((e) => (filter === 'ALL' || e.status === filter) && e.title.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="animate-fade-up">
      <PageHeader title="My exams" subtitle={`${data.length} exams in total`}
        actions={<Link href="/teacher/new"><Button><FilePlus2 className="h-4 w-4" /> New exam</Button></Link>} />
      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search exams…" className="pl-10" />
        </div>
        <div className="flex gap-1 rounded-xl border border-slate-200 bg-white p-1">
          {(['ALL', 'PUBLISHED', 'DRAFT', 'CLOSED'] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${filter === f ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
              {f === 'ALL' ? 'All' : f === 'PUBLISHED' ? 'Live' : f[0] + f.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>
      {rows.length === 0 ? (
        <Card><EmptyState icon={<Library className="h-6 w-6" />} title="No exams found" description="Try another filter, or create a new exam." /></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((e) => (
            <Link key={e.id} href={`/teacher/exams/${e.id}`} className="card group flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
              <div className="flex items-center gap-2">
                <ExamStatusBadge status={e.status} />
                <ModeBadge mode={e.mode} />
                {e.liveCount > 0 && <Badge tone="sky" dot className="ml-auto">{e.liveCount} live</Badge>}
              </div>
              <h3 className="mt-3 line-clamp-2 text-lg font-semibold text-slate-900 group-hover:text-brand-700">{e.title}</h3>
              <div className="mt-3 inline-flex w-fit items-center gap-2 rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-sm font-semibold tracking-widest text-slate-700">
                {e.accessCode}
              </div>
              <div className="mt-auto grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
                <span className="flex items-center gap-1.5"><Library className="h-3.5 w-3.5" />{e.questionCount} Q · {e.totalPoints} pts</span>
                <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" />{e.durationMinutes} min</span>
                <span className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5" />{e.attemptCount} students</span>
              </div>
              {(e.startsAt || e.endsAt) && <p className="mt-2 text-xs text-slate-400">Window: {fmtDate(e.startsAt)} → {fmtDate(e.endsAt)}</p>}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
