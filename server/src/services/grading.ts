import type { Prisma, Question } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { parseChoice, round2 } from '../lib/util';

type Tx = Prisma.TransactionClient | typeof prisma;

export function gradeMcq(q: Pick<Question, 'points' | 'correctOptions'>, value: string): number {
  const chosen = parseChoice(value);
  const correct = [...((q.correctOptions as number[]) ?? [])].sort((a, b) => a - b);
  if (chosen.length === 0 || chosen.length !== correct.length) return 0;
  return chosen.every((c, i) => c === correct[i]) ? q.points : 0;
}

/** A teacher's manual score always wins over the automatic one. */
export const effectiveScore = (a: { autoScore: number | null; manualScore: number | null }) =>
  a.manualScore ?? a.autoScore ?? 0;

/** Re-grades MCQ answers and recalculates the attempt's total score. */
export async function recomputeAttempt(attemptId: string, db: Tx = prisma, { gradeMcqNow = false } = {}) {
  const attempt = await db.attempt.findUnique({
    where: { id: attemptId },
    include: { answers: true, exam: { include: { questions: true } } },
  });
  if (!attempt) return;

  const shouldGradeMcq = gradeMcqNow || attempt.status === 'SUBMITTED';
  let score = 0;
  for (const q of attempt.exam.questions) {
    const ans = attempt.answers.find((a) => a.questionId === q.id);
    if (!ans) continue;
    if (q.type === 'MCQ' && shouldGradeMcq) {
      const auto = gradeMcq(q, ans.value);
      if (auto !== ans.autoScore) {
        await db.answer.update({ where: { id: ans.id }, data: { autoScore: auto } });
        ans.autoScore = auto;
      }
    }
    score += effectiveScore(ans);
  }
  const maxScore = attempt.exam.questions.reduce((s, q) => s + q.points, 0);
  await db.attempt.update({ where: { id: attemptId }, data: { score: round2(score), maxScore: round2(maxScore) } });
}

export async function regradeExam(examId: string) {
  const attempts = await prisma.attempt.findMany({ where: { examId }, select: { id: true } });
  for (const a of attempts) await recomputeAttempt(a.id);
}
