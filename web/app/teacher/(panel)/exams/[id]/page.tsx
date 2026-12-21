'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeft, BarChart3, Copy, CopyPlus, Download, Eye, EyeOff, Pencil, Radio, ShieldAlert, Square, Table2, Trash2, Zap } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { fmtDate } from '@/lib/format';
import { Alert, Badge, Button, PageHeader, PageLoader, Tabs } from '@/components/ui';
import { ExamStatusBadge, ModeBadge } from '@/components/status';
import { useToast } from '@/components/toast';
import { MonitorTab } from '@/components/teacher/MonitorTab';
import { ResultsTab } from '@/components/teacher/ResultsTab';
import { IntegrityTab } from '@/components/teacher/IntegrityTab';
import { AnalyticsTab } from '@/components/teacher/AnalyticsTab';

type Tab = 'monitor' | 'results' | 'integrity' | 'analytics';

export default function ExamHubPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { data: exam, error, reload } = useApi<any>(`/teacher/exams/${id}`);
  const [tab, setTab] = useState<Tab>('monitor');
  const [busy, setBusy] = useState<string | null>(null);

  if (error) return <Alert>{error.message}</Alert>;
  if (!exam) return <PageLoader />;

  async function act(key: string, fn: () => Promise<unknown>, msg: string) {
    setBusy(key);
    try {
      await fn();
      toast(msg);
      reload();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Failed', 'error');
    } finally {
      setBusy(null);
    }
  }

  const setStatus = (status: string, msg: string) =>
    act(status, () => api(`/teacher/exams/${id}/status`, { method: 'PATCH', body: { status } }), msg);

  const totalPoints = exam.questions.reduce((s: number, q: any) => s + q.points, 0);

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow={<Link href="/teacher/exams" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" /> All exams</Link>}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {exam.title} <ExamStatusBadge status={exam.status} /> <ModeBadge mode={exam.mode} />
          </span>
        }
        subtitle={`${exam.questions.length} questions · ${totalPoints} points · ${exam.durationMinutes} min${exam.startsAt || exam.endsAt ? ` · ${fmtDate(exam.startsAt)} → ${fmtDate(exam.endsAt)}` : ''}`}
        actions={
          <>
            <Link href={`/teacher/exams/${id}/edit`}><Button variant="secondary"><Pencil className="h-4 w-4" /> Edit</Button></Link>
            {exam.status !== 'PUBLISHED' ? (
              <Button loading={busy === 'PUBLISHED'} onClick={() => setStatus('PUBLISHED', 'Exam is live: students can join')}><Zap className="h-4 w-4" /> Publish</Button>
            ) : (
              <Button variant="danger" loading={busy === 'CLOSED'}
                onClick={() => confirm('Close the exam? Everyone still working is submitted automatically.') && setStatus('CLOSED', 'Exam closed')}>
                <Square className="h-4 w-4" /> Close exam
              </Button>
            )}
          </>
        }
      />

      <div className="mb-6 grid gap-4 lg:grid-cols-[auto_1fr]">
        <div className="hero-mesh noise relative flex items-center gap-5 overflow-hidden rounded-2xl px-5 py-4 text-white shadow-glow">
          <div className="grid-bg absolute inset-0 opacity-60" />
          <div className="relative">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">Access code</p>
            <p className="mt-1 font-mono text-3xl font-bold tracking-[0.25em]">{exam.accessCode}</p>
          </div>
          <Button variant="dark" size="sm" className="relative" onClick={() => { navigator.clipboard.writeText(exam.accessCode); toast('Code copied'); }}>
            <Copy className="h-3.5 w-3.5" /> Copy
          </Button>
        </div>
        <div className="card flex flex-wrap items-center gap-2 p-4">
          <Badge tone={exam.violationAction === 'LOG_ONLY' ? 'gray' : exam.violationAction === 'LOCK' ? 'amber' : 'red'}>
            On violation: {exam.violationAction === 'LOG_ONLY' ? 'log only' : exam.violationAction === 'LOCK' ? 'lock' : 'auto-submit'}
            {exam.violationAction !== 'LOG_ONLY' && ` after ${exam.maxViolations} warning(s)`}
          </Badge>
          {exam.requireFullscreen && <Badge>Fullscreen</Badge>}
          {exam.blockCopyPaste && <Badge>No copy/paste</Badge>}
          {exam.recordTimeline && <Badge>Typing replay</Badge>}
          {exam.shuffleQuestions && <Badge>Shuffled</Badge>}
          <div className="ml-auto flex flex-wrap gap-2">
            <Button variant={exam.resultsPublished ? 'secondary' : 'success'} size="sm" loading={busy === 'results'}
              onClick={() => act('results', () => api(`/teacher/exams/${id}/results`, { method: 'PATCH', body: { published: !exam.resultsPublished } }),
                exam.resultsPublished ? 'Results hidden from students' : 'Results published to students')}>
              {exam.resultsPublished ? <><EyeOff className="h-3.5 w-3.5" /> Hide results</> : <><Eye className="h-3.5 w-3.5" /> Publish results</>}
            </Button>
            <a href={`/api/teacher/exams/${id}/export.csv`}><Button variant="secondary" size="sm"><Download className="h-3.5 w-3.5" /> CSV</Button></a>
            <Button variant="secondary" size="sm" loading={busy === 'dup'}
              onClick={() => act('dup', async () => { const r = await api<{ id: string }>(`/teacher/exams/${id}/duplicate`, { method: 'POST' }); router.push(`/teacher/exams/${r.id}/edit`); }, 'Copy created')}>
              <CopyPlus className="h-3.5 w-3.5" /> Duplicate
            </Button>
            <Button variant="ghost" size="sm" className="text-rose-600 hover:bg-rose-50"
              onClick={() => confirm('Delete this exam and ALL student attempts? This cannot be undone.') &&
                act('del', async () => { await api(`/teacher/exams/${id}`, { method: 'DELETE' }); router.push('/teacher/exams'); }, 'Exam deleted')}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>

      {exam.status === 'DRAFT' && <Alert tone="amber" className="mb-6">This exam is a <strong>draft</strong>. Students can&apos;t join until you publish it.</Alert>}

      <div className="mb-5">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          items={[
            { value: 'monitor', label: 'Live monitor', icon: <Radio className="h-4 w-4" /> },
            { value: 'results', label: 'Results & grading', icon: <Table2 className="h-4 w-4" /> },
            { value: 'integrity', label: 'Integrity', icon: <ShieldAlert className="h-4 w-4" /> },
            { value: 'analytics', label: 'Analytics', icon: <BarChart3 className="h-4 w-4" /> },
          ]}
        />
      </div>
      {tab === 'monitor' && <MonitorTab examId={id} />}
      {tab === 'results' && <ResultsTab examId={id} />}
      {tab === 'integrity' && <IntegrityTab examId={id} />}
      {tab === 'analytics' && <AnalyticsTab examId={id} />}
    </div>
  );
}
