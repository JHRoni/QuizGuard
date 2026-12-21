import { prisma } from '../lib/prisma';
import { recomputeAttempt } from './grading';
import { judge } from './judge';
import type { Language } from './runner';
import { round2 } from '../lib/util';

/** Closes an attempt for good. Safe to call twice: only the first call does anything. */
export async function finalizeAttempt(attemptId: string, opts: { auto: boolean; reason?: string }) {
  const claimed = await prisma.attempt.updateMany({
    where: { id: attemptId, status: { not: 'SUBMITTED' } },
    data: {
      status: 'SUBMITTED',
      submittedAt: new Date(),
      autoSubmitted: opts.auto,
      resumeGranted: false,
      ...(opts.reason ? { lockedReason: opts.reason } : {}),
    },
  });
  if (claimed.count === 0) return false;
  await recomputeAttempt(attemptId);
  // Code the student wrote but never pressed "Submit" on still gets judged, in the background.
  judgeUnsubmittedCode(attemptId).catch((e) => console.error('[judge] background judging failed', e));
  return true;
}

export async function judgeUnsubmittedCode(attemptId: string) {
  const attempt = await prisma.attempt.findUnique({
    where: { id: attemptId },
    include: {
      answers: true,
      exam: { include: { questions: { where: { type: 'CODE' }, include: { testCases: true } } } },
    },
  });
  if (!attempt) return;
  let changed = false;
  for (const q of attempt.exam.questions) {
    const ans = attempt.answers.find((a) => a.questionId === q.id);
    if (!ans || !ans.value.trim() || !ans.language) continue;
    const latest = await prisma.submission.findFirst({
      where: { attemptId, questionId: q.id },
      orderBy: { createdAt: 'desc' },
    });
    if (latest && latest.code === ans.value && latest.language === ans.language) continue;
    const result = await judge(q, ans.language as Language, ans.value);
    await prisma.submission.create({
      data: {
        attemptId,
        questionId: q.id,
        language: ans.language,
        code: ans.value,
        verdict: result.verdict,
        passed: result.passed,
        total: result.total,
        score: result.score,
        details: { tests: result.tests, compileError: result.compileError ?? null, final: true } as object,
      },
    });
    const best = Math.max(result.score, ans.autoScore ?? 0);
    await prisma.answer.update({ where: { id: ans.id }, data: { autoScore: round2(best) } });
    changed = true;
  }
  if (changed) await recomputeAttempt(attemptId);
}

/** Submits attempts whose time ran out (also covers students who closed the browser). */
export async function sweepExpiredAttempts() {
  const expired = await prisma.attempt.findMany({
    where: { status: { in: ['IN_PROGRESS', 'LOCKED'] }, deadlineAt: { lt: new Date(Date.now() - 5000) } },
    select: { id: true },
    take: 200,
  });
  for (const a of expired) await finalizeAttempt(a.id, { auto: true, reason: 'Time is up' });
}

export function startSweeper() {
  const tick = () => sweepExpiredAttempts().catch((e) => console.error('[sweeper]', e));
  setInterval(tick, 15_000).unref();
  tick();
}
