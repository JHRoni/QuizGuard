import { Router, type Request } from 'express';
import { z } from 'zod';
import { Prisma, type Exam } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { HttpError } from '../lib/http';
import { parseChoice, randomToken, round2, shuffle } from '../lib/util';
import { joinLimiter, runLimiter } from '../middleware/rateLimits';
import { finalizeAttempt } from '../services/attempts';
import { effectiveScore, recomputeAttempt } from '../services/grading';
import { judge } from '../services/judge';
import { recordEvent, EVENT_TYPES } from '../services/proctor';
import { runner, LANGUAGES, type Language } from '../services/runner';

export const studentRouter = Router();

const me = (req: Request) => req.user!;
const SESSION_HEADER = 'x-attempt-session';

/* ----------------------------------------------------------------- dashboard */

studentRouter.get('/dashboard', async (req, res) => {
  const attempts = await prisma.attempt.findMany({
    where: { studentId: me(req).id },
    orderBy: { startedAt: 'desc' },
    include: { exam: { select: { id: true, title: true, mode: true, resultsPublished: true, showLeaderboard: true, teacher: { select: { name: true } } } } },
  });
  res.json(
    attempts.map((a) => ({
      id: a.id,
      examId: a.exam.id,
      title: a.exam.title,
      mode: a.exam.mode,
      teacherName: a.exam.teacher.name,
      status: a.status,
      startedAt: a.startedAt,
      submittedAt: a.submittedAt,
      deadlineAt: a.deadlineAt,
      autoSubmitted: a.autoSubmitted,
      resumeGranted: a.resumeGranted,
      resultsPublished: a.exam.resultsPublished,
      showLeaderboard: a.exam.showLeaderboard,
      score: a.exam.resultsPublished ? a.score : null,
      maxScore: a.maxScore,
    })),
  );
});

/* ------------------------------------------------------------ join an exam */

function checkWindow(exam: Exam) {
  const now = new Date();
  if (exam.status === 'DRAFT') throw new HttpError(404, 'No exam found with that code.');
  if (exam.status === 'CLOSED') throw new HttpError(403, 'This exam is closed.', 'CLOSED');
  if (exam.startsAt && now < exam.startsAt) throw new HttpError(403, 'This exam has not started yet.', 'NOT_STARTED');
  if (exam.endsAt && now > exam.endsAt) throw new HttpError(403, 'This exam has ended.', 'ENDED');
}

async function findExamByCode(code: string) {
  const exam = await prisma.exam.findUnique({
    where: { accessCode: code.trim().toUpperCase() },
    include: { teacher: { select: { name: true } }, questions: { select: { type: true, points: true } } },
  });
  if (!exam || exam.status === 'DRAFT') throw new HttpError(404, 'No exam found with that code.');
  return exam;
}

studentRouter.post('/exams/lookup', joinLimiter, async (req, res) => {
  const { code } = z.object({ code: z.string().trim().min(1).max(32) }).parse(req.body);
  const exam = await findExamByCode(code);
  const attempt = await prisma.attempt.findUnique({
    where: { examId_studentId: { examId: exam.id, studentId: me(req).id } },
    select: { id: true, status: true, resumeGranted: true },
  });
  res.json({
    exam: {
      id: exam.id,
      title: exam.title,
      description: exam.description,
      mode: exam.mode,
      status: exam.status,
      teacherName: exam.teacher.name,
      durationMinutes: exam.durationMinutes,
      startsAt: exam.startsAt,
      endsAt: exam.endsAt,
      questionCount: exam.questions.length,
      totalPoints: round2(exam.questions.reduce((s, q) => s + q.points, 0)),
      types: [...new Set(exam.questions.map((q) => q.type))],
      rules: {
        requireFullscreen: exam.requireFullscreen,
        blockCopyPaste: exam.blockCopyPaste,
        detectMultiScreen: exam.detectMultiScreen,
        recordTimeline: exam.recordTimeline,
        violationAction: exam.violationAction,
        maxViolations: exam.maxViolations,
      },
    },
    attempt,
  });
});

studentRouter.post('/exams/start', joinLimiter, async (req, res) => {
  const body = z.object({ code: z.string().trim().max(32).optional(), examId: z.string().max(40).optional() }).parse(req.body);
  const exam = body.code
    ? await findExamByCode(body.code)
    : await prisma.exam.findUnique({ where: { id: body.examId ?? '' }, include: { teacher: { select: { name: true } }, questions: { select: { type: true, points: true } } } });
  if (!exam) throw new HttpError(404, 'No exam found.');
  const student = me(req);

  const existing = await prisma.attempt.findUnique({ where: { examId_studentId: { examId: exam.id, studentId: student.id } } });
  if (existing) {
    if (existing.status === 'SUBMITTED') {
      throw new HttpError(409, 'You have already submitted this exam.', 'ALREADY_SUBMITTED', { attemptId: existing.id });
    }
    if (existing.status === 'LOCKED') {
      throw new HttpError(423, 'Your exam is locked. Ask your teacher to allow you to continue.', 'LOCKED', { attemptId: existing.id });
    }
    if (exam.status === 'CLOSED') throw new HttpError(403, 'This exam is closed.');
    // Re-entering from a new window/device: the old window is cut off.
    const sessionToken = randomToken();
    const granted = existing.resumeGranted;
    await prisma.attempt.update({ where: { id: existing.id }, data: { sessionToken, resumeGranted: false } });
    if (!granted) {
      const r = await recordEvent({ ...existing, sessionToken }, exam, 'SESSION_REENTRY', 'Exam opened again from a new window or device');
      if (r.status === 'LOCKED') {
        throw new HttpError(423, 'Your exam is locked because it was opened again. Ask your teacher to allow you to continue.', 'LOCKED', { attemptId: existing.id });
      }
      if (r.status === 'SUBMITTED') {
        throw new HttpError(409, 'Your exam was submitted because it was opened again.', 'ALREADY_SUBMITTED', { attemptId: existing.id });
      }
    }
    res.json({ attemptId: existing.id, sessionToken });
    return;
  }

  checkWindow(exam);
  const questions = await prisma.question.findMany({ where: { examId: exam.id }, orderBy: { order: 'asc' } });
  const ids = questions.map((q) => q.id);
  const optionOrder: Record<string, number[]> = {};
  for (const q of questions) {
    if (q.type !== 'MCQ') continue;
    const idx = (q.options as string[]).map((_, i) => i);
    optionOrder[q.id] = exam.shuffleOptions ? shuffle(idx) : idx;
  }
  const now = Date.now();
  let deadline = now + exam.durationMinutes * 60_000;
  if (exam.endsAt) deadline = Math.min(deadline, exam.endsAt.getTime());
  const sessionToken = randomToken();
  try {
    const attempt = await prisma.attempt.create({
      data: {
        examId: exam.id,
        studentId: student.id,
        sessionToken,
        questionOrder: exam.shuffleQuestions ? shuffle(ids) : ids,
        optionOrder,
        deadlineAt: new Date(deadline),
        maxScore: round2(questions.reduce((s, q) => s + q.points, 0)),
      },
    });
    res.status(201).json({ attemptId: attempt.id, sessionToken });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      throw new HttpError(409, 'This exam was just started in another window.');
    }
    throw e;
  }
});

/* ----------------------------------------------------------- exam session */

async function loadSession(req: Request, opts: { allowEnded?: boolean } = {}) {
  const attempt = await prisma.attempt.findFirst({
    where: { id: String(req.params.id), studentId: me(req).id },
    include: { exam: true },
  });
  if (!attempt) throw new HttpError(404, 'Exam session not found.');

  if (attempt.status !== 'SUBMITTED' && attempt.deadlineAt.getTime() < Date.now() - 3000) {
    await finalizeAttempt(attempt.id, { auto: true, reason: 'Time is up' });
    attempt.status = 'SUBMITTED';
  }
  if (attempt.status === 'SUBMITTED' && !opts.allowEnded) {
    throw new HttpError(409, 'This exam has been submitted.', 'SUBMITTED');
  }
  if (attempt.status !== 'SUBMITTED' && attempt.sessionToken !== req.header(SESSION_HEADER)) {
    throw new HttpError(409, 'This exam was opened in another window or device. Only the newest one can continue.', 'SESSION_REPLACED');
  }
  return attempt;
}

const statusPayload = (a: { status: string; deadlineAt: Date; violationCount: number; lockedReason: string | null }) => ({
  status: a.status,
  deadlineAt: a.deadlineAt,
  serverNow: new Date(),
  violationCount: a.violationCount,
  lockedReason: a.lockedReason,
});

studentRouter.get('/attempts/:id/state', async (req, res) => {
  const attempt = await loadSession(req, { allowEnded: true });
  const { exam } = attempt;
  const base = {
    ...statusPayload(attempt),
    attemptId: attempt.id,
    student: { name: me(req).name, loginId: me(req).loginId },
    exam: {
      id: exam.id,
      title: exam.title,
      mode: exam.mode,
      requireFullscreen: exam.requireFullscreen,
      blockCopyPaste: exam.blockCopyPaste,
      detectMultiScreen: exam.detectMultiScreen,
      recordTimeline: exam.recordTimeline,
      violationAction: exam.violationAction,
      maxViolations: exam.maxViolations,
      showLeaderboard: exam.showLeaderboard,
    },
  };
  if (attempt.status !== 'IN_PROGRESS') {
    res.json({ ...base, questions: [], answers: {}, submissions: {} });
    return;
  }

  const [questions, answers, submissions] = await Promise.all([
    prisma.question.findMany({ where: { examId: exam.id }, include: { testCases: { where: { isSample: true }, orderBy: { order: 'asc' } } } }),
    prisma.answer.findMany({ where: { attemptId: attempt.id }, select: { questionId: true, value: true, language: true } }),
    prisma.submission.findMany({
      where: { attemptId: attempt.id },
      orderBy: { createdAt: 'desc' },
      select: { id: true, questionId: true, language: true, verdict: true, passed: true, total: true, score: true, createdAt: true },
    }),
  ]);
  const order = attempt.questionOrder as string[];
  const optionOrder = attempt.optionOrder as Record<string, number[]>;
  const byId = new Map(questions.map((q) => [q.id, q]));
  const ordered = [...order.filter((id) => byId.has(id)), ...questions.filter((q) => !order.includes(q.id)).map((q) => q.id)];

  res.json({
    ...base,
    // Correct options and hidden test cases are never sent to the browser.
    questions: ordered.map((id) => {
      const q = byId.get(id)!;
      const opts = q.options as string[];
      return {
        id: q.id,
        type: q.type,
        title: q.title,
        prompt: q.prompt,
        points: q.points,
        allowMultiple: q.allowMultiple,
        options: q.type === 'MCQ' ? (optionOrder[q.id] ?? opts.map((_, i) => i)).filter((i) => i < opts.length).map((i) => ({ index: i, text: opts[i] })) : [],
        languages: q.languages,
        starterCode: q.starterCode,
        timeLimitMs: q.timeLimitMs,
        samples: q.testCases.map((t) => ({ input: t.input, expectedOutput: t.expectedOutput })),
      };
    }),
    answers: Object.fromEntries(answers.map((a) => [a.questionId, { value: a.value, language: a.language }])),
    submissions: submissions.reduce<Record<string, typeof submissions>>((acc, s) => {
      (acc[s.questionId] ??= []).push(s);
      return acc;
    }, {}),
  });
});

const answerItem = z.object({
  questionId: z.string().max(40),
  value: z.string().max(200_000),
  language: z.enum(LANGUAGES).optional(),
});

async function saveAnswers(attemptId: string, examId: string, items: z.infer<typeof answerItem>[]) {
  if (!items.length) return;
  const valid = new Set((await prisma.question.findMany({ where: { examId }, select: { id: true } })).map((q) => q.id));
  await prisma.$transaction(
    items
      .filter((a) => valid.has(a.questionId))
      .map((a) =>
        prisma.answer.upsert({
          where: { attemptId_questionId: { attemptId, questionId: a.questionId } },
          create: { attemptId, questionId: a.questionId, value: a.value, language: a.language ?? null },
          update: { value: a.value, ...(a.language ? { language: a.language } : {}) },
        }),
      ),
  );
}

/** Autosave + heartbeat. The browser calls this every few seconds. */
studentRouter.put('/attempts/:id/autosave', async (req, res) => {
  const body = z
    .object({
      answers: z.array(answerItem).max(300).default([]),
      snapshots: z
        .array(z.object({ questionId: z.string().max(40), content: z.string().max(200_000), kind: z.enum(['edit', 'paste']), at: z.number() }))
        .max(600)
        .default([]),
    })
    .parse(req.body);
  const attempt = await loadSession(req, { allowEnded: true });
  if (attempt.status !== 'IN_PROGRESS') {
    res.json(statusPayload(attempt));
    return;
  }
  await saveAnswers(attempt.id, attempt.examId, body.answers);
  if (attempt.exam.recordTimeline && body.snapshots.length) {
    const now = Date.now();
    const start = attempt.startedAt.getTime();
    await prisma.snapshot.createMany({
      data: body.snapshots.map((s) => ({
        attemptId: attempt.id,
        questionId: s.questionId,
        content: s.content,
        kind: s.kind,
        createdAt: new Date(Math.min(now, Math.max(start, s.at))),
      })),
    });
  }
  const updated = await prisma.attempt.update({ where: { id: attempt.id }, data: { lastSeenAt: new Date() } });
  res.json(statusPayload(updated));
});

studentRouter.post('/attempts/:id/events', async (req, res) => {
  const body = z.object({ type: z.enum(EVENT_TYPES), detail: z.string().max(500).optional() }).parse(req.body);
  const attempt = await loadSession(req, { allowEnded: true });
  if (attempt.status === 'SUBMITTED') {
    res.json(statusPayload(attempt));
    return;
  }
  if (body.type === 'TEACHER_ACTION') throw new HttpError(400, 'Invalid event');
  const result = await recordEvent(attempt, attempt.exam, body.type, body.detail);
  const fresh = await prisma.attempt.findUniqueOrThrow({ where: { id: attempt.id } });
  res.json({ ...statusPayload(fresh), action: result.action });
});

studentRouter.post('/attempts/:id/submit', async (req, res) => {
  const body = z.object({ answers: z.array(answerItem).max(300).default([]) }).parse(req.body ?? {});
  const attempt = await loadSession(req, { allowEnded: true });
  if (attempt.status === 'IN_PROGRESS') await saveAnswers(attempt.id, attempt.examId, body.answers);
  if (attempt.status === 'LOCKED') throw new HttpError(423, 'Your exam is locked. Wait for your teacher.', 'LOCKED');
  await finalizeAttempt(attempt.id, { auto: false });
  res.json({ ok: true, attemptId: attempt.id });
});

/* -------------------------------------------------------------- code runs */

async function codeQuestion(examId: string, questionId: string) {
  const q = await prisma.question.findFirst({ where: { id: questionId, examId, type: 'CODE' }, include: { testCases: true } });
  if (!q) throw new HttpError(404, 'Question not found');
  return q;
}

const codeBody = z.object({
  questionId: z.string().max(40),
  language: z.enum(LANGUAGES),
  code: z.string().min(1, 'Write some code first').max(100_000),
  customInput: z.string().max(100_000).optional(),
});

studentRouter.post('/attempts/:id/run', runLimiter, async (req, res) => {
  const body = codeBody.parse(req.body);
  const attempt = await loadSession(req);
  if (attempt.status !== 'IN_PROGRESS') throw new HttpError(423, 'Your exam is not active.', 'LOCKED');
  const q = await codeQuestion(attempt.examId, body.questionId);
  if (!(q.languages as string[]).includes(body.language)) throw new HttpError(400, 'Language not allowed for this question.');

  if (body.customInput !== undefined) {
    const r = await runner.runBatch(body.language, body.code, [body.customInput], q.timeLimitMs);
    if (r.compileError) {
      res.json({ mode: 'custom', compileError: r.compileError });
      return;
    }
    const x = r.results[0];
    res.json({ mode: 'custom', stdout: x.stdout.slice(0, 20_000), stderr: x.stderr.slice(0, 5000), timedOut: x.timedOut, timeMs: x.timeMs, exitCode: x.exitCode });
    return;
  }
  const result = await judge(q, body.language as Language, body.code, { samplesOnly: true });
  res.json({ mode: 'samples', ...result });
});

studentRouter.post('/attempts/:id/judge', runLimiter, async (req, res) => {
  const body = codeBody.parse(req.body);
  const attempt = await loadSession(req);
  if (attempt.status !== 'IN_PROGRESS') throw new HttpError(423, 'Your exam is not active.', 'LOCKED');
  const q = await codeQuestion(attempt.examId, body.questionId);
  if (!(q.languages as string[]).includes(body.language)) throw new HttpError(400, 'Language not allowed for this question.');

  await saveAnswers(attempt.id, attempt.examId, [{ questionId: q.id, value: body.code, language: body.language }]);
  const result = await judge(q, body.language as Language, body.code);
  const submission = await prisma.submission.create({
    data: {
      attemptId: attempt.id,
      questionId: q.id,
      language: body.language,
      code: body.code,
      verdict: result.verdict,
      passed: result.passed,
      total: result.total,
      score: result.score,
      details: { tests: result.tests, compileError: result.compileError ?? null } as object,
    },
  });
  // Best submission counts.
  const ans = await prisma.answer.findUniqueOrThrow({ where: { attemptId_questionId: { attemptId: attempt.id, questionId: q.id } } });
  await prisma.answer.update({ where: { id: ans.id }, data: { autoScore: Math.max(ans.autoScore ?? 0, result.score) } });
  await recomputeAttempt(attempt.id);
  res.json({
    id: submission.id,
    createdAt: submission.createdAt,
    verdict: result.verdict,
    passed: result.passed,
    total: result.total,
    score: result.score,
    compileError: result.compileError,
    tests: result.tests.map((t) => (t.sample ? t : { verdict: t.verdict, timeMs: t.timeMs, sample: false })),
  });
});

/* ---------------------------------------------------- results & leaderboard */

studentRouter.get('/attempts/:id/result', async (req, res) => {
  const attempt = await prisma.attempt.findFirst({
    where: { id: req.params.id, studentId: me(req).id },
    include: {
      exam: { include: { teacher: { select: { name: true } }, questions: { orderBy: { order: 'asc' } } } },
      answers: true,
      submissions: { orderBy: { createdAt: 'desc' }, select: { questionId: true, verdict: true, passed: true, total: true, score: true, language: true, createdAt: true } },
    },
  });
  if (!attempt) throw new HttpError(404, 'Result not found.');
  const { exam } = attempt;
  const base = {
    attemptId: attempt.id,
    examId: exam.id,
    title: exam.title,
    mode: exam.mode,
    teacherName: exam.teacher.name,
    status: attempt.status,
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt,
    autoSubmitted: attempt.autoSubmitted,
    lockedReason: attempt.lockedReason,
    violationCount: attempt.violationCount,
    resultsPublished: exam.resultsPublished,
    showLeaderboard: exam.showLeaderboard,
  };
  if (!exam.resultsPublished || attempt.status !== 'SUBMITTED') {
    res.json(base);
    return;
  }
  res.json({
    ...base,
    score: attempt.score,
    maxScore: attempt.maxScore,
    questions: exam.questions.map((q) => {
      const ans = attempt.answers.find((a) => a.questionId === q.id);
      return {
        id: q.id,
        type: q.type,
        title: q.title,
        prompt: q.prompt,
        points: q.points,
        options: q.options,
        correctOptions: q.correctOptions,
        chosen: q.type === 'MCQ' ? parseChoice(ans?.value) : undefined,
        answer: q.type !== 'MCQ' ? ans?.value ?? '' : undefined,
        language: ans?.language,
        score: ans ? effectiveScore(ans) : 0,
        feedback: ans?.feedback ?? null,
        pendingReview: q.type === 'WRITTEN' && !!ans?.value && ans.manualScore === null,
        submissions: attempt.submissions.filter((s) => s.questionId === q.id).slice(0, 5),
      };
    }),
  });
});

studentRouter.get('/exams/:examId/leaderboard', async (req, res) => {
  const exam = await prisma.exam.findUnique({ where: { id: req.params.examId } });
  const mine = exam && (await prisma.attempt.findUnique({ where: { examId_studentId: { examId: exam.id, studentId: me(req).id } } }));
  if (!exam || !mine) throw new HttpError(404, 'Leaderboard not found.');
  if (!exam.showLeaderboard) throw new HttpError(403, 'The leaderboard is hidden for this exam.');
  const attempts = await prisma.attempt.findMany({
    where: { examId: exam.id },
    orderBy: [{ score: 'desc' }, { submittedAt: 'asc' }, { startedAt: 'asc' }],
    include: {
      student: { select: { name: true, loginId: true } },
      submissions: { where: { verdict: 'ACCEPTED' }, select: { questionId: true } },
    },
    take: 500,
  });
  res.json({
    title: exam.title,
    rows: attempts.map((a, i) => ({
      rank: i + 1,
      name: a.student.name,
      loginId: a.student.loginId,
      score: a.score,
      maxScore: a.maxScore,
      solved: new Set(a.submissions.map((s) => s.questionId)).size,
      status: a.status,
      isMe: a.studentId === me(req).id,
    })),
  });
});
