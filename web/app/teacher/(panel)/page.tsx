'use client';

import Link from 'next/link';
import { Activity, AlertTriangle, ArrowRight, ClipboardCheck, FilePlus2, Library, Radio, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { useAuth } from '@/components/auth';
import { Badge, Button, Card, CardHeader, EmptyState, PageLoader, StatCard } from '@/components/ui';
import { ExamStatusBadge, ModeBadge } from '@/components/status';
import { HeroBanner } from '@/components/HeroBanner';
import { useApi } from '@/lib/useApi';
import { EVENT_LABELS, timeAgo } from '@/lib/format';

interface Dashboard {
  stats: { exams: number; published: number; liveStudents: number; pendingReview: number; students: number };
  exams: { id: string; title: string; mode: string; status: string; accessCode: string; questionCount: number; attemptCount: number; liveCount: number; updatedAt: string }[];
  recentEvents: { id: string; type: string; createdAt: string; attemptId: string; studentName: string; examTitle: string }[];
}

export default function TeacherDashboard() {
  const { user } = useAuth();
  const { data } = useApi<Dashboard>('/teacher/dashboard', 10_000);
  if (!data) return <PageLoader />;
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const liveExam = data.exams.find((e) => e.liveCount > 0);

  return (
    <div className="animate-fade-up">
      <HeroBanner
        eyebrow={<><Sparkles className="h-3.5 w-3.5" /> Teacher workspace</>}
        title={`${greet}, ${user!.name.split(' ')[0]}`}
        subtitle="Build exams, watch every student live, and grade in minutes, with anti-cheat on your side."
        actions={
          <>
            <Link href="/teacher/new"><Button variant="white"><FilePlus2 className="h-4 w-4" /> New exam</Button></Link>
            <Link href="/teacher/exams"><Button variant="dark"><Library className="h-4 w-4" /> All exams</Button></Link>
          </>
        }
        aside={
          <div className="w-full rounded-2xl bg-white/[.07] p-5 ring-1 ring-inset ring-white/15 backdrop-blur-xl lg:w-72">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-white/60">Live right now</span>
              <span className="relative flex h-2.5 w-2.5">
                {data.stats.liveStudents > 0 && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />}
                <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${data.stats.liveStudents > 0 ? 'bg-emerald-400' : 'bg-white/30'}`} />
              </span>
            </div>
            <p className="mt-2 text-4xl font-semibold tracking-tight tabular-nums">{data.stats.liveStudents}</p>
            <p className="text-sm text-white/60">students writing an exam</p>
            {liveExam ? (
              <Link href={`/teacher/exams/${liveExam.id}`} className="mt-4 flex items-center justify-between rounded-xl bg-white/10 px-3 py-2 text-sm font-medium ring-1 ring-inset ring-white/10 transition hover:bg-white/15">
                <span className="truncate">Open live monitor</span> <ArrowRight className="h-4 w-4 shrink-0" />
              </Link>
            ) : (
              <p className="mt-4 rounded-xl bg-white/5 px-3 py-2 text-xs text-white/50">No exam is running at the moment.</p>
            )}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={<Library className="h-[18px] w-[18px]" />} label="Exams" value={data.stats.exams} hint={`${data.stats.published} published`} />
        <StatCard icon={<Radio className="h-[18px] w-[18px]" />} label="Taking an exam" value={data.stats.liveStudents} tone="sky" hint="in progress or locked" />
        <StatCard icon={<ClipboardCheck className="h-[18px] w-[18px]" />} label="Waiting for marks" value={data.stats.pendingReview} tone="amber" hint="written answers to grade" />
        <StatCard icon={<Users className="h-[18px] w-[18px]" />} label="Students reached" value={data.stats.students} tone="green" hint="across all exams" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader title="Recent exams" subtitle="Your latest work" icon={<Library className="h-4 w-4" />}
            actions={<Link href="/teacher/exams" className="text-sm font-medium text-brand-600 hover:text-brand-700">View all →</Link>} />
          {data.exams.length === 0 ? (
            <EmptyState icon={<FilePlus2 className="h-6 w-6" />} title="No exams yet" description="Create your first quiz or coding contest in a few minutes."
              action={<Link href="/teacher/new"><Button>Create exam</Button></Link>} />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.exams.map((e) => (
                <li key={e.id}>
                  <Link href={`/teacher/exams/${e.id}`} className="group flex items-center gap-4 px-5 py-4 transition hover:bg-slate-50/80">
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-slate-800 to-ink-950 font-mono text-[11px] font-bold text-white shadow-md ring-1 ring-inset ring-white/10">
                      {e.accessCode.slice(0, 3)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-semibold text-slate-900 group-hover:text-brand-700">{e.title}</p>
                        <ExamStatusBadge status={e.status} />
                        <ModeBadge mode={e.mode} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        <span className="font-mono font-semibold tracking-wider text-slate-700">{e.accessCode}</span> · {e.questionCount} questions · {e.attemptCount} students · updated {timeAgo(e.updatedAt)}
                      </p>
                    </div>
                    {e.liveCount > 0 && <Badge tone="sky" dot>{e.liveCount} live</Badge>}
                    <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-500" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="overflow-hidden">
          <CardHeader title="Integrity alerts" subtitle="Latest anti-cheat violations" icon={<AlertTriangle className="h-4 w-4" />} />
          {data.recentEvents.length === 0 ? (
            <EmptyState icon={<ShieldCheck className="h-6 w-6" />} title="All quiet" description="Violations from your exams will appear here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentEvents.map((ev) => (
                <li key={ev.id}>
                  <Link href={`/teacher/attempts/${ev.attemptId}`} className="flex items-start gap-3 px-5 py-3.5 transition hover:bg-slate-50/80">
                    <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-rose-50 text-rose-500 ring-1 ring-inset ring-rose-100">
                      <Activity className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="text-slate-800"><span className="font-semibold">{ev.studentName}</span> <span className="text-slate-500">·</span> {EVENT_LABELS[ev.type] ?? ev.type}</p>
                      <p className="truncate text-xs text-slate-500">{ev.examTitle} · {timeAgo(ev.createdAt)}</p>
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
