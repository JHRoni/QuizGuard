import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { HttpError } from '../lib/http';
import { csvCell, parseChoice, randomCode, round2 } from '../lib/util';
import { examSchema, type ExamInput } from './examSchema';
import { effectiveScore, recomputeAttempt, regradeExam } from '../services/grading';
import { finalizeAttempt } from '../services/attempts';
import { findSimilarPairs } from '../services/similarity';
import { LANGUAGE_LABELS, LANGUAGES, runner } from '../services/runner';

export const teacherRouter = Router();

const me = (req: Request) => req.user!.id;

async function ownExam(req: Request, id: string) {
  const exam = await prisma.exam.findFirst({ where: { id, teacherId: me(req) } });
  if (!exam) throw new HttpError(404, 'Exam not found');
  return exam;
}

async function ownAttempt(req: Request, id: string) {
  const attempt = await prisma.attempt.findFirst({ where: { id, exam: { teacherId: me(req) } }, include: { exam: true } });
  if (!attempt) throw new HttpError(404, 'Attempt not found');
  return attempt;
}

const pendingReviewWhere = { manualScore: null, value: { not: '' }, question: { type: 'WRITTEN' as const } };

/* ----------------------------------------------------------------- dashboard */

teacherRouter.get('/dashboard', async (req, res) => {
  const teacherId = me(req);
  const [exams, liveAttempts, pendingReview, students, recentEvents] = await Promise.all([
    prisma.exam.findMany({
      where: { teacherId },
      orderBy: { updatedAt: 'desc' },
      include: { _count: { select: { questions: true, attempts: true } } },
    }),
    prisma.attempt.groupBy({ by: ['examId'], where: { exam: { teacherId }, status: { in: ['IN_PROGRESS', 'LOCKED'] } }, _count: true }),
    prisma.answer.count({ where: { attempt: { exam: { teacherId }, status: 'SUBMITTED' }, ...pendingReviewWhere } }),
    prisma.attempt.findMany({ where: { exam: { teacherId } }, distinct: ['studentId'], select: { studentId: true } }),
    prisma.proctorEvent.findMany({
      where: { counted: true, attempt: { exam: { teacherId } } },
      orderBy: { createdAt: 'desc' },
      take: 8,
      include: { attempt: { select: { id: true, student: { select: { name: true } }, exam: { select: { title: true } } } } },
    }),
  ]);
  const live = new Map(liveAttempts.map((l) => [l.examId, l._count]));
  res.json({
    stats: {
      exams: exams.length,
      published: exams.filter((e) => e.status === 'PUBLISHED').length,
      liveStudents: liveAttempts.reduce((s, l) => s + l._count, 0),
      pendingReview,
      students: students.length,
    },
    exams: exams.slice(0, 6).map((e) => ({
      id: e.id,
      title: e.title,
      mode: e.mode,
      status: e.status,
      accessCode: e.accessCode,
      questionCount: e._count.questions,
      attemptCount: e._count.attempts,
      liveCount: live.get(e.id) ?? 0,
      updatedAt: e.updatedAt,
    })),
    recentEvents: recentEvents.map((ev) => ({
      id: ev.id,
      type: ev.type,
      createdAt: ev.createdAt,
      attemptId: ev.attempt.id,
      studentName: ev.attempt.student.name,
      examTitle: ev.attempt.exam.title,
    })),
  });
});

teacherRouter.get('/runtimes', async (_req, res) => {
  const available = await runner.available();
  res.json({
    runner: runner.name,
    languages: LANGUAGES.map((id) => ({ id, label: LANGUAGE_LABELS[id], available: available.includes(id) })),
  });
});

teacherRouter.get('/access-code', async (_req, res) => {
  for (let i = 0; i < 10; i++) {
    const code = randomCode(6);
    if (!(await prisma.exam.findUnique({ where: { accessCode: code } }))) {
      res.json({ code });
      return;
    }
  }
  throw new HttpError(500, 'Could not generate a code, try again.');
});

/* --------------------------------------------------------------------- exams */

teacherRouter.get('/exams', async (req, res) => {
  const exams = await prisma.exam.findMany({
    where: { teacherId: me(req) },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { questions: true, attempts: true } }, questions: { select: { points: true } } },
  });
  const live = await prisma.attempt.groupBy({
    by: ['examId'],
    where: { exam: { teacherId: me(req) }, status: { in: ['IN_PROGRESS', 'LOCKED'] } },
    _count: true,
  });
  const liveMap = new Map(live.map((l) => [l.examId, l._count]));
  res.json(
    exams.map((e) => ({
      id: e.id,
      title: e.title,
      mode: e.mode,
      status: e.status,
      accessCode: e.accessCode,
      durationMinutes: e.durationMinutes,
      startsAt: e.startsAt,
      endsAt: e.endsAt,
      resultsPublished: e.resultsPublished,
      questionCount: e._count.questions,
      totalPoints: round2(e.questions.reduce((s, q) => s + q.points, 0)),
      attemptCount: e._count.attempts,
      liveCount: liveMap.get(e.id) ?? 0,
      createdAt: e.createdAt,
    })),
  );
});

async function saveExam(teacherId: string, data: ExamInput, examId?: string) {
  const accessCode = data.accessCode.toUpperCase();
  return prisma.$transaction(
    async (tx) => {
      const clash = await tx.exam.findFirst({ where: { accessCode, ...(examId ? { NOT: { id: examId } } : {}) } });
      if (clash) throw new HttpError(409, 'That access code is already used by another exam. Pick another one.');

      const fields = {
        title: data.title,
        description: data.description,
        mode: data.mode,
        accessCode,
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
        ...(data.status ? { status: data.status } : {}),
      };
      const exam = examId
        ? await tx.exam.update({ where: { id: examId }, data: fields })
        : await tx.exam.create({ data: { ...fields, teacherId } });

      const existing = new Set(
        (await tx.question.findMany({ where: { examId: exam.id }, select: { id: true } })).map((q) => q.id),
      );
      const keep: string[] = [];
      for (const [order, q] of data.questions.entries()) {
        const isMcq = q.type === 'MCQ';
        const isCode = q.type === 'CODE';
        const qData = {
          order,
          type: q.type,
          title: q.title,
          prompt: q.prompt,
          points: q.points,
          options: isMcq ? q.options : [],
          correctOptions: isMcq ? q.correctOptions : [],
          allowMultiple: isMcq && q.allowMultiple,
          languages: isCode ? q.languages : [],
          starterCode: isCode ? q.starterCode : {},
          timeLimitMs: q.timeLimitMs,
        };
        let id: string;
        if (q.id && existing.has(q.id)) {
          await tx.question.update({ where: { id: q.id }, data: qData });
          id = q.id;
        } else {
          id = (await tx.question.create({ data: { ...qData, examId: exam.id } })).id;
        }
        keep.push(id);
        await tx.testCase.deleteMany({ where: { questionId: id } });
        if (isCode && q.testCases.length) {
          await tx.testCase.createMany({
            data: q.testCases.map((t, i) => ({ questionId: id, order: i, input: t.input, expectedOutput: t.expectedOutput, isSample: t.isSample })),
          });
        }
      }
      await tx.question.deleteMany({ where: { examId: exam.id, id: { notIn: keep } } });
      return exam.id;
    },
    { timeout: 30_000 },
  );
}

teacherRouter.post('/exams', async (req, res) => {
  const data = examSchema.parse(req.body);
  const id = await saveExam(me(req), data);
  res.status(201).json({ id });
});

teacherRouter.get('/exams/:id', async (req, res) => {
  await ownExam(req, req.params.id);
  const exam = await prisma.exam.findUniqueOrThrow({
    where: { id: req.params.id },
    include: {
      questions: { orderBy: { order: 'asc' }, include: { testCases: { orderBy: { order: 'asc' } } } },
      _count: { select: { attempts: true } },
    },
  });
  res.json(exam);
});

teacherRouter.put('/exams/:id', async (req, res) => {
  await ownExam(req, req.params.id);
  const data = examSchema.parse(req.body);
  await saveExam(me(req), data, req.params.id);
  await regradeExam(req.params.id);
  res.json({ id: req.params.id });
});

teacherRouter.patch('/exams/:id/status', async (req, res) => {
  const exam = await ownExam(req, req.params.id);
  const { status } = z.object({ status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED']) }).parse(req.body);
  await prisma.exam.update({ where: { id: exam.id }, data: { status } });
  if (status === 'CLOSED') {
    const open = await prisma.attempt.findMany({ where: { examId: exam.id, status: { not: 'SUBMITTED' } }, select: { id: true } });
    for (const a of open) await finalizeAttempt(a.id, { auto: true, reason: 'Exam closed by teacher' });
  }
  res.json({ ok: true });
});

teacherRouter.patch('/exams/:id/results', async (req, res) => {
  const exam = await ownExam(req, req.params.id);
  const { published } = z.object({ published: z.boolean() }).parse(req.body);
  await prisma.exam.update({ where: { id: exam.id }, data: { resultsPublished: published } });
  res.json({ ok: true });
});

teacherRouter.post('/exams/:id/duplicate', async (req, res) => {
  await ownExam(req, req.params.id);
  const src = await prisma.exam.findUniqueOrThrow({
    where: { id: req.params.id },
    include: { questions: { include: { testCases: true } } },
  });
  let code = randomCode(6);
  while (await prisma.exam.findUnique({ where: { accessCode: code } })) code = randomCode(6);
  const {
    id: _id,
    createdAt: _c,
    updatedAt: _u,
    questions,
    ...rest
  } = src;
  const copy = await prisma.exam.create({
    data: {
      ...rest,
      title: `${src.title} (copy)`,
      accessCode: code,
      status: 'DRAFT',
      resultsPublished: false,
      questions: {
        create: questions.map(({ id: _qid, examId: _e, testCases, ...q }) => ({
          ...q,
          options: q.options as string[],
          correctOptions: q.correctOptions as number[],
          languages: q.languages as string[],
          starterCode: q.starterCode as object,
          testCases: { create: testCases.map(({ id: _t, questionId: _q, ...t }) => t) },
        })),
      },
    },
  });
  res.status(201).json({ id: copy.id });
});

teacherRouter.delete('/exams/:id', async (req, res) => {
  const exam = await ownExam(req, req.params.id);
  await prisma.exam.delete({ where: { id: exam.id } });
  res.json({ ok: true });
});

/* ------------------------------------------------------------- live monitor */

teacherRouter.get('/exams/:id/monitor', async (req, res) => {
  const exam = await ownExam(req, req.params.id);
  const [questionCount, attempts, answered, feed] = await Promise.all([
    prisma.question.count({ where: { examId: exam.id } }),
    prisma.attempt.findMany({
      where: { examId: exam.id },
      orderBy: { startedAt: 'asc' },
      include: { student: { select: { name: true, loginId: true } } },
    }),
    prisma.answer.groupBy({ by: ['attemptId'], where: { attempt: { examId: exam.id }, value: { not: '' } }, _count: true }),
    prisma.proctorEvent.findMany({
      where: { attempt: { examId: exam.id }, type: { notIn: ['FULLSCREEN_ENTER', 'ONLINE'] } },
      orderBy: { createdAt: 'desc' },
      take: 40,
      include: { attempt: { select: { id: true, student: { select: { name: true, loginId: true } } } } },
    }),
  ]);
  const answeredMap = new Map(answered.map((a) => [a.attemptId, a._count]));
  const now = Date.now();
  res.json({
    serverNow: new Date(),
    questionCount,
    attempts: attempts.map((a) => ({
      id: a.id,
      student: a.student,
      status: a.status,
      startedAt: a.startedAt,
      deadlineAt: a.deadlineAt,
      submittedAt: a.submittedAt,
      lastSeenAt: a.lastSeenAt,
      online: a.status !== 'SUBMITTED' && now - a.lastSeenAt.getTime() < 20_000,
      violationCount: a.violationCount,
      lockedReason: a.lockedReason,
      autoSubmitted: a.autoSubmitted,
      answered: answeredMap.get(a.id) ?? 0,
      score: a.score,
      maxScore: a.maxScore,
    })),
    feed: feed.map((e) => ({
      id: e.id,
      type: e.type,
      detail: e.detail,
      counted: e.counted,
      createdAt: e.createdAt,
      attemptId: e.attempt.id,
      student: e.attempt.student,
    })),
  });
});

/* ------------------------------------------------------------------ results */

async function resultsData(examId: string) {
  const [questions, attempts] = await Promise.all([
    prisma.question.findMany({ where: { examId }, orderBy: { order: 'asc' }, select: { id: true, type: true, title: true, prompt: true, points: true } }),
    prisma.attempt.findMany({
      where: { examId },
      orderBy: [{ score: 'desc' }, { submittedAt: 'asc' }],
      include: {
        student: { select: { name: true, loginId: true } },
        answers: { select: { questionId: true, value: true, autoScore: true, manualScore: true } },
      },
    }),
  ]);
  return {
    questions,
    attempts: attempts.map((a) => {
      const scores: Record<string, number | null> = {};
      let pending = 0;
      for (const q of questions) {
        const ans = a.answers.find((x) => x.questionId === q.id);
        if (q.type === 'WRITTEN' && ans && ans.value && ans.manualScore === null) pending++;
        scores[q.id] = ans ? effectiveScore(ans) : null;
      }
      return {
        id: a.id,
        student: a.student,
        status: a.status,
        startedAt: a.startedAt,
        submittedAt: a.submittedAt,
        autoSubmitted: a.autoSubmitted,
        violationCount: a.violationCount,
        score: a.score,
        maxScore: a.maxScore,
        pendingReview: a.status === 'SUBMITTED' ? pending : 0,
        scores,
      };
    }),
  };
}

teacherRouter.get('/exams/:id/results', async (req, res) => {
  const exam = await ownExam(req, req.params.id);
  res.json(await resultsData(exam.id));
});

teacherRouter.get('/exams/:id/export.csv', async (req, res) => {
  const exam = await ownExam(req, req.params.id);
  const { questions, attempts } = await resultsData(exam.id);
  const header = ['Name', 'ID', 'Status', 'Started', 'Submitted', 'Auto-submitted', 'Violations',
    ...questions.map((q, i) => `Q${i + 1} (${q.points})`), 'Total', 'Max'];
  const rows = attempts.map((a) => [
    a.student.name, a.student.loginId, a.status, a.startedAt.toISOString(), a.submittedAt?.toISOString() ?? '',
    a.autoSubmitted ? 'yes' : 'no', a.violationCount, ...questions.map((q) => a.scores[q.id] ?? ''), a.score, a.maxScore,
  ]);
  const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  const safeName = exam.title.replace(/[^\w-]+/g, '_').slice(0, 60) || 'exam';
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}_results.csv"`);
  res.send('\uFEFF' + csv);
});

teacherRouter.get('/exams/:id/analytics', async (req, res) => {
  const exam = await ownExam(req, req.params.id);
  const { questions, attempts } = await resultsData(exam.id);
  const done = attempts.filter((a) => a.status === 'SUBMITTED');
  const totals = done.map((a) => a.score).sort((x, y) => x - y);
  const maxScore = round2(questions.reduce((s, q) => s + q.points, 0));
  const avg = totals.length ? totals.reduce((s, v) => s + v, 0) / totals.length : 0;
  const median = totals.length ? (totals[Math.floor((totals.length - 1) / 2)] + totals[Math.ceil((totals.length - 1) / 2)]) / 2 : 0;
  const buckets = Array.from({ length: 10 }, (_, i) => ({ label: `${i * 10}-${i * 10 + 10}%`, count: 0 }));
  for (const t of totals) buckets[Math.min(9, Math.floor((maxScore ? t / maxScore : 0) * 10))].count++;
  const durations = done
    .filter((a) => a.submittedAt)
    .map((a) => (a.submittedAt!.getTime() - a.startedAt.getTime()) / 60000);
  res.json({
    summary: {
      submitted: done.length,
      inProgress: attempts.length - done.length,
      maxScore,
      average: round2(avg),
      median: round2(median),
      highest: totals.length ? totals[totals.length - 1] : 0,
      lowest: totals.length ? totals[0] : 0,
      avgMinutes: durations.length ? round2(durations.reduce((s, v) => s + v, 0) / durations.length) : 0,
      autoSubmitted: done.filter((a) => a.autoSubmitted).length,
    },
    distribution: buckets,
    questions: questions.map((q, i) => {
      const scores = done.map((a) => a.scores[q.id]).filter((s): s is number => s !== null);
      const avgQ = scores.length ? scores.reduce((s, v) => s + v, 0) / scores.length : 0;
      return {
        id: q.id,
        label: `Q${i + 1}`,
        title: q.title || q.prompt.slice(0, 80),
        type: q.type,
        points: q.points,
        answered: scores.length,
        average: round2(avgQ),
        averagePct: q.points ? Math.round((avgQ / q.points) * 100) : 0,
        fullMarks: scores.filter((s) => s >= q.points && q.points > 0).length,
      };
    }),
  });
});

/* ---------------------------------------------------------------- integrity */

teacherRouter.get('/exams/:id/integrity', async (req, res) => {
  const exam = await ownExam(req, req.params.id);
  const [questions, attempts, eventCounts] = await Promise.all([
    prisma.question.findMany({ where: { examId: exam.id, type: { in: ['CODE', 'WRITTEN'] } }, orderBy: { order: 'asc' } }),
    prisma.attempt.findMany({
      where: { examId: exam.id },
      include: { student: { select: { name: true, loginId: true } }, answers: { select: { questionId: true, value: true } } },
    }),
    prisma.proctorEvent.groupBy({ by: ['attemptId', 'type'], where: { attempt: { examId: exam.id } }, _count: true }),
  ]);
  const allQuestionIds = await prisma.question.findMany({ where: { examId: exam.id }, orderBy: { order: 'asc' }, select: { id: true } });
  const qNumber = new Map(allQuestionIds.map((q, i) => [q.id, i + 1]));
  const who = new Map(attempts.map((a) => [a.id, { attemptId: a.id, ...a.student }]));

  const similarity = questions.flatMap((q) => {
    const items = attempts
      .map((a) => ({ attemptId: a.id, value: a.answers.find((x) => x.questionId === q.id)?.value ?? '' }))
      .filter((x) => x.value.trim());
    return findSimilarPairs(q.type as 'CODE' | 'WRITTEN', items).map((p) => ({
      questionId: q.id,
      questionLabel: `Q${qNumber.get(q.id)}${q.title ? ` · ${q.title}` : ''}`,
      type: q.type,
      similarity: p.similarity,
      a: who.get(p.a)!,
      b: who.get(p.b)!,
    }));
  });

  const students = attempts
    .map((a) => {
      const byType: Record<string, number> = {};
      for (const ec of eventCounts.filter((e) => e.attemptId === a.id)) byType[ec.type] = ec._count;
      const riskScore = a.violationCount * 10 + (byType.PASTE ?? 0) * 3 + (byType.PASTE_BLOCKED ?? 0) * 2 +
        (byType.DEVTOOLS_SUSPECTED ?? 0) * 5 + (byType.SHORTCUT_BLOCKED ?? 0);
      return { attemptId: a.id, ...a.student, status: a.status, violationCount: a.violationCount, events: byType, riskScore };
    })
    .sort((x, y) => y.riskScore - x.riskScore);

  res.json({ similarity: similarity.sort((x, y) => y.similarity - x.similarity).slice(0, 100), students });
});

teacherRouter.get('/compare', async (req, res) => {
  const { a, b, questionId } = z.object({ a: z.string(), b: z.string(), questionId: z.string() }).parse(req.query);
  const answers = await prisma.answer.findMany({
    where: { questionId, attemptId: { in: [a, b] }, attempt: { exam: { teacherId: me(req) } } },
    include: { attempt: { select: { student: { select: { name: true, loginId: true } } } } },
  });
  const pick = (id: string) => {
    const ans = answers.find((x) => x.attemptId === id);
    return ans ? { student: ans.attempt.student, value: ans.value, language: ans.language } : null;
  };
  res.json({ a: pick(a), b: pick(b) });
});

/* ------------------------------------------------------------------ attempts */

teacherRouter.get('/attempts/:id', async (req, res) => {
  await ownAttempt(req, req.params.id);
  const attempt = await prisma.attempt.findUniqueOrThrow({
    where: { id: req.params.id },
    include: {
      student: { select: { name: true, loginId: true, email: true } },
      exam: {
        include: {
          questions: { orderBy: { order: 'asc' }, include: { _count: { select: { testCases: true } } } },
        },
      },
      answers: true,
      submissions: { orderBy: { createdAt: 'desc' } },
      events: { orderBy: { createdAt: 'asc' } },
    },
  });
  const snapshotCounts = await prisma.snapshot.groupBy({ by: ['questionId'], where: { attemptId: attempt.id }, _count: true });
  const { exam, sessionToken: _s, questionOrder: _qo, optionOrder: _oo, ...rest } = attempt;
  res.json({
    attempt: rest,
    exam: {
      id: exam.id,
      title: exam.title,
      mode: exam.mode,
      violationAction: exam.violationAction,
      maxViolations: exam.maxViolations,
      recordTimeline: exam.recordTimeline,
    },
    questions: exam.questions.map((q) => ({
      ...q,
      testCaseCount: q._count.testCases,
      snapshotCount: snapshotCounts.find((s) => s.questionId === q.id)?._count ?? 0,
      chosen: q.type === 'MCQ' ? parseChoice(attempt.answers.find((a) => a.questionId === q.id)?.value) : undefined,
    })),
  });
});

teacherRouter.get('/attempts/:id/timeline/:questionId', async (req, res) => {
  await ownAttempt(req, req.params.id);
  const snapshots = await prisma.snapshot.findMany({
    where: { attemptId: req.params.id, questionId: req.params.questionId },
    orderBy: { createdAt: 'asc' },
    take: 5000,
    select: { id: true, content: true, kind: true, createdAt: true },
  });
  res.json(snapshots);
});

teacherRouter.patch('/attempts/:id/questions/:questionId', async (req, res) => {
  const attempt = await ownAttempt(req, req.params.id);
  const question = await prisma.question.findFirst({ where: { id: req.params.questionId, examId: attempt.examId } });
  if (!question) throw new HttpError(404, 'Question not found');
  const body = z
    .object({ manualScore: z.number().min(0).nullable().optional(), feedback: z.string().max(10_000).nullable().optional() })
    .parse(req.body);
  const manualScore =
    body.manualScore === undefined ? undefined : body.manualScore === null ? null : round2(Math.min(body.manualScore, question.points));
  await prisma.answer.upsert({
    where: { attemptId_questionId: { attemptId: attempt.id, questionId: question.id } },
    create: { attemptId: attempt.id, questionId: question.id, value: '', manualScore: manualScore ?? null, feedback: body.feedback ?? null },
    update: { ...(manualScore !== undefined ? { manualScore } : {}), ...(body.feedback !== undefined ? { feedback: body.feedback } : {}) },
  });
  await recomputeAttempt(attempt.id);
  const updated = await prisma.attempt.findUniqueOrThrow({ where: { id: attempt.id }, select: { score: true, maxScore: true } });
  res.json(updated);
});

async function logTeacherAction(attemptId: string, detail: string) {
  await prisma.proctorEvent.create({ data: { attemptId, type: 'TEACHER_ACTION', detail } });
}

/** Lets a locked/submitted student continue (optionally with extra time and a fresh warning count). */
teacherRouter.post('/attempts/:id/resume', async (req, res) => {
  const attempt = await ownAttempt(req, req.params.id);
  const body = z
    .object({ extraMinutes: z.number().int().min(0).max(600).default(0), resetViolations: z.boolean().default(false) })
    .parse(req.body ?? {});
  const now = Date.now();
  let deadline = attempt.deadlineAt.getTime() + body.extraMinutes * 60_000;
  if (deadline < now + 60_000) deadline = now + Math.max(body.extraMinutes, 5) * 60_000;
  await prisma.attempt.update({
    where: { id: attempt.id },
    data: {
      status: 'IN_PROGRESS',
      submittedAt: null,
      autoSubmitted: false,
      lockedReason: null,
      resumeGranted: true,
      deadlineAt: new Date(deadline),
      ...(body.resetViolations ? { violationCount: 0 } : {}),
    },
  });
  await logTeacherAction(
    attempt.id,
    `Teacher allowed the student to continue${body.extraMinutes ? ` (+${body.extraMinutes} min)` : ''}${body.resetViolations ? ', warnings reset' : ''}`,
  );
  res.json({ ok: true });
});

teacherRouter.post('/attempts/:id/lock', async (req, res) => {
  const attempt = await ownAttempt(req, req.params.id);
  if (attempt.status !== 'IN_PROGRESS') throw new HttpError(400, 'Only an exam in progress can be locked.');
  await prisma.attempt.update({ where: { id: attempt.id }, data: { status: 'LOCKED', lockedReason: 'Paused by teacher' } });
  await logTeacherAction(attempt.id, 'Teacher paused the exam');
  res.json({ ok: true });
});

teacherRouter.post('/attempts/:id/submit', async (req, res) => {
  const attempt = await ownAttempt(req, req.params.id);
  await finalizeAttempt(attempt.id, { auto: true, reason: 'Submitted by teacher' });
  await logTeacherAction(attempt.id, 'Teacher submitted the exam');
  res.json({ ok: true });
});

/** Deletes the attempt entirely: the student can start from scratch. */
teacherRouter.delete('/attempts/:id', async (req, res) => {
  const attempt = await ownAttempt(req, req.params.id);
  await prisma.attempt.delete({ where: { id: attempt.id } });
  res.json({ ok: true });
});
