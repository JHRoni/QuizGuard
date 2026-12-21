'use client';

import Link from 'next/link';
import { useState } from 'react';
import clsx from 'clsx';
import { Fingerprint, GitCompare, ShieldCheck, Siren } from 'lucide-react';
import { api } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { EVENT_LABELS } from '@/lib/format';
import { Avatar, Badge, Button, Card, CardHeader, EmptyState, Modal, PageLoader } from '../ui';

interface Integrity {
  similarity: {
    questionId: string; questionLabel: string; type: string; similarity: number;
    a: { attemptId: string; name: string; loginId: string }; b: { attemptId: string; name: string; loginId: string };
  }[];
  students: { attemptId: string; name: string; loginId: string; status: string; violationCount: number; events: Record<string, number>; riskScore: number }[];
}

export function IntegrityTab({ examId }: { examId: string }) {
  const { data } = useApi<Integrity>(`/teacher/exams/${examId}/integrity`);
  const [compare, setCompare] = useState<Integrity['similarity'][number] | null>(null);
  const [pair, setPair] = useState<{ a: any; b: any } | null>(null);

  async function openCompare(p: Integrity['similarity'][number]) {
    setCompare(p);
    setPair(null);
    setPair(await api(`/teacher/compare?a=${p.a.attemptId}&b=${p.b.attemptId}&questionId=${p.questionId}`));
  }

  if (!data) return <PageLoader label="Comparing answers…" />;
  const risky = data.students.filter((s) => s.riskScore > 0);

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader title="Similar answers" subtitle="Compared by structure: renamed variables and moved comments still match" icon={<GitCompare className="h-4 w-4" />} />
        {data.similarity.length === 0 ? (
          <EmptyState icon={<ShieldCheck className="h-6 w-6" />} title="No suspicious matches" description="No two written or code answers are more than 55% alike." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.similarity.map((p, i) => (
              <li key={i} className="flex items-center gap-4 px-5 py-3.5">
                <div className={clsx('grid h-12 w-12 shrink-0 place-items-center rounded-xl text-sm font-bold',
                  p.similarity >= 85 ? 'bg-rose-100 text-rose-700' : p.similarity >= 70 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-700')}>
                  {p.similarity}%
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-medium text-slate-900">{p.a.name} <span className="text-slate-400">↔</span> {p.b.name}</p>
                  <p className="truncate text-xs text-slate-500">{p.questionLabel} · {p.type === 'CODE' ? 'code' : 'written'}</p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => openCompare(p)}>Compare</Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeader title="Risk ranking" subtitle="Violations, pastes and blocked shortcuts per student" icon={<Siren className="h-4 w-4" />} />
        {risky.length === 0 ? (
          <EmptyState icon={<Fingerprint className="h-6 w-6" />} title="Clean so far" description="No student has triggered any anti-cheat event." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {risky.map((s) => (
              <li key={s.attemptId}>
                <Link href={`/teacher/attempts/${s.attemptId}`} className="flex items-start gap-3 px-5 py-3.5 hover:bg-slate-50">
                  <Avatar name={s.name} className="h-8 w-8" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-slate-900">{s.name}</p>
                      <span className="font-mono text-xs text-slate-400">{s.loginId}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {Object.entries(s.events).filter(([t]) => t !== 'FULLSCREEN_ENTER' && t !== 'ONLINE').map(([t, n]) => (
                        <Badge key={t} tone={['TAB_HIDDEN', 'WINDOW_BLUR', 'FULLSCREEN_EXIT', 'MULTI_SCREEN', 'SESSION_REENTRY'].includes(t) ? 'red' : t === 'TEACHER_ACTION' ? 'green' : 'amber'}>
                          {EVENT_LABELS[t] ?? t} ×{n}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-slate-900">{s.riskScore}</p>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">risk</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Modal open={!!compare} onClose={() => setCompare(null)} size="xl" title={`${compare?.similarity}% similar`} description={compare?.questionLabel}>
        {!pair ? <PageLoader /> : (
          <div className="grid gap-4 md:grid-cols-2">
            {[pair.a, pair.b].map((side, i) => (
              <div key={i} className="min-w-0">
                <p className="mb-2 text-sm font-semibold text-slate-800">{side?.student.name} <span className="font-mono text-xs font-normal text-slate-400">{side?.student.loginId}</span></p>
                <pre className="scrollbar-thin max-h-[60vh] overflow-auto rounded-xl bg-ink-950 p-4 font-mono text-xs leading-relaxed text-slate-100">{side?.value || '(empty)'}</pre>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
