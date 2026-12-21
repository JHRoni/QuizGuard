'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ArrowRight, Award, BookOpenCheck, KeyRound, Radio, ShieldCheck, Target } from 'lucide-react';
import { useAuth } from '@/components/auth';
import { Button, Card, CardHeader, EmptyState, PageLoader, StatCard } from '@/components/ui';
import { HeroBanner } from '@/components/HeroBanner';
import { AttemptList, type StudentAttempt } from '@/components/student/AttemptList';
import { useApi } from '@/lib/useApi';

export default function StudentDashboard() {
  const { user } = useAuth();
  const router = useRouter();
  const { data } = useApi<StudentAttempt[]>('/student/dashboard', 10_000);
  const [code, setCode] = useState('');

  function go(e: FormEvent) {
    e.preventDefault();
    if (code.trim()) router.push(`/student/join/${encodeURIComponent(code.trim().toUpperCase())}`);
  }

  if (!data) return <PageLoader />;
  const graded = data.filter((a) => a.score !== null && a.maxScore);
  const avg = graded.length ? Math.round(graded.reduce((s, a) => s + (a.score! / a.maxScore) * 100, 0) / graded.length) : null;
  const active = data.filter((a) => a.status !== 'SUBMITTED');

  return (
    <div className="animate-fade-up">
      <HeroBanner
        eyebrow={<><ShieldCheck className="h-3.5 w-3.5" /> Student space</>}
        title={`Hi ${user!.name.split(' ')[0]}, ready for your next exam?`}
        subtitle="Enter the access code your teacher shared. Your answers save automatically while you work."
        aside={
          <form onSubmit={go} className="w-full rounded-2xl bg-white/[.07] p-5 ring-1 ring-inset ring-white/15 backdrop-blur-xl lg:w-[400px]">
            <label className="text-xs font-medium uppercase tracking-wider text-white/60">Access code</label>
            <div className="mt-2 flex gap-2">
              <div className="relative flex-1">
                <KeyRound className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
                <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. DEMO24"
                  className="h-12 w-full rounded-xl bg-white/10 pl-10 pr-3 font-mono text-base font-semibold tracking-[0.2em] text-white outline-none ring-1 ring-inset ring-white/15 transition placeholder:tracking-normal placeholder:text-white/40 focus:bg-white/15 focus:ring-white/40" />
              </div>
              <Button type="submit" size="lg" variant="white">Join <ArrowRight className="h-4 w-4" /></Button>
            </div>
          </form>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard icon={<BookOpenCheck className="h-[18px] w-[18px]" />} label="Exams taken" value={data.length} hint="all time" />
        <StatCard icon={<Target className="h-[18px] w-[18px]" />} label="Average score" value={avg === null ? '—' : `${avg}%`} tone="green" hint={`${graded.length} graded exam(s)`} />
        <StatCard icon={<Radio className="h-[18px] w-[18px]" />} label="In progress" value={active.length} tone="sky" hint={active.length ? 'continue below' : 'nothing open'} />
      </div>

      <Card className="overflow-hidden">
        <CardHeader title="Recent exams" subtitle="Your latest attempts and results" icon={<Award className="h-4 w-4" />} />
        {data.length === 0 ? (
          <EmptyState icon={<KeyRound className="h-6 w-6" />} title="No exams yet" description="When you join an exam with a code, it shows up here." />
        ) : (
          <AttemptList attempts={data.slice(0, 8)} />
        )}
      </Card>
    </div>
  );
}
