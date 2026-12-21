'use client';

import { ExamBuilder, emptyExam } from '@/components/ExamBuilder';
import { PageHeader } from '@/components/ui';

export default function NewExamPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader title="Create exam" subtitle="Mix MCQ, written and programming questions, then choose your anti-cheat rules." />
      <ExamBuilder initial={emptyExam()} />
    </div>
  );
}
