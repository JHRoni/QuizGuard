'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { ExamBuilder } from '@/components/ExamBuilder';
import { Alert, PageHeader, PageLoader } from '@/components/ui';
import { useApi } from '@/lib/useApi';
import type { ExamDraft, QuestionDraft } from '@/lib/types';

export default function EditExamPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error } = useApi<any>(`/teacher/exams/${id}`);
  if (error) return <Alert>{error.message}</Alert>;
  if (!data) return <PageLoader />;

  const initial: ExamDraft = {
    title: data.title,
    description: data.description ?? '',
    mode: data.mode,
    accessCode: data.accessCode,
    durationMinutes: data.durationMinutes,
    startsAt: data.startsAt,
    endsAt: data.endsAt,
    shuffleQuestions: data.shuffleQuestions,
    shuffleOptions: data.shuffleOptions,
    showLeaderboard: data.showLeaderboard,
    requireFullscreen: data.requireFullscreen,
    blockCopyPaste: data.blockCopyPaste,
    detectMultiScreen: data.detectMultiScreen,
    recordTimeline: data.recordTimeline,
    violationAction: data.violationAction,
    maxViolations: data.maxViolations,
    questions: data.questions.map(
      (q: any): QuestionDraft => ({
        id: q.id,
        key: q.id,
        type: q.type,
        title: q.title,
        prompt: q.prompt,
        points: q.points,
        options: q.options ?? [],
        correctOptions: q.correctOptions ?? [],
        allowMultiple: q.allowMultiple,
        languages: q.languages ?? [],
        starterCode: q.starterCode ?? {},
        timeLimitMs: q.timeLimitMs,
        testCases: q.testCases.map((t: any) => ({ input: t.input, expectedOutput: t.expectedOutput, isSample: t.isSample })),
      }),
    ),
  };

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow={
          <Link href={`/teacher/exams/${id}`} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
            <ArrowLeft className="h-4 w-4" /> Back to exam
          </Link>
        }
        title="Edit exam"
        subtitle={data.title}
      />
      <ExamBuilder examId={id} initial={initial} attemptCount={data._count.attempts} />
    </div>
  );
}
