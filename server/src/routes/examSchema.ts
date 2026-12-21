import { z } from 'zod';
import { LANGUAGES } from '../services/runner';

const testCase = z.object({
  input: z.string().max(200_000).default(''),
  expectedOutput: z.string().max(200_000),
  isSample: z.boolean().default(false),
});

export const questionSchema = z
  .object({
    id: z.string().max(40).optional(),
    type: z.enum(['MCQ', 'WRITTEN', 'CODE']),
    title: z.string().trim().max(200).default(''),
    prompt: z.string().trim().min(1, 'Every question needs text').max(50_000),
    points: z.number().min(0).max(1000),
    options: z.array(z.string().trim().min(1, 'Options cannot be empty').max(2000)).max(12).default([]),
    correctOptions: z.array(z.number().int().min(0)).default([]),
    allowMultiple: z.boolean().default(false),
    languages: z.array(z.enum(LANGUAGES)).default([]),
    starterCode: z.record(z.string().max(50_000)).default({}),
    timeLimitMs: z.number().int().min(100).max(15_000).default(2000),
    testCases: z.array(testCase).max(60).default([]),
  })
  .superRefine((q, ctx) => {
    if (q.type === 'MCQ') {
      if (q.options.length < 2) ctx.addIssue({ code: 'custom', message: 'An MCQ needs at least 2 options', path: ['options'] });
      if (q.correctOptions.length === 0)
        ctx.addIssue({ code: 'custom', message: 'Mark the correct option', path: ['correctOptions'] });
      if (q.correctOptions.some((i) => i >= q.options.length))
        ctx.addIssue({ code: 'custom', message: 'Correct option is out of range', path: ['correctOptions'] });
      if (!q.allowMultiple && q.correctOptions.length > 1)
        ctx.addIssue({ code: 'custom', message: 'Only one correct option unless "multiple answers" is on', path: ['correctOptions'] });
    }
    if (q.type === 'CODE') {
      if (q.languages.length === 0) ctx.addIssue({ code: 'custom', message: 'Pick at least one language', path: ['languages'] });
      if (q.testCases.length === 0) ctx.addIssue({ code: 'custom', message: 'Add at least one test case', path: ['testCases'] });
    }
  });

const optionalDate = z
  .union([z.string(), z.null()])
  .optional()
  .transform((s, ctx) => {
    if (!s) return null;
    const d = new Date(s);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: 'custom', message: 'Invalid date' });
      return z.NEVER;
    }
    return d;
  });

export const examSchema = z
  .object({
    title: z.string().trim().min(3, 'Title is too short').max(200),
    description: z.string().trim().max(20_000).optional().default(''),
    mode: z.enum(['QUIZ', 'CONTEST']).default('QUIZ'),
    accessCode: z
      .string()
      .trim()
      .min(4, 'Access code must be at least 4 characters')
      .max(32)
      .regex(/^[A-Za-z0-9-]+$/, 'Access code may only contain letters, numbers and -'),
    durationMinutes: z.number().int().min(1).max(1440),
    startsAt: optionalDate,
    endsAt: optionalDate,
    shuffleQuestions: z.boolean().default(false),
    shuffleOptions: z.boolean().default(false),
    showLeaderboard: z.boolean().default(false),
    requireFullscreen: z.boolean().default(true),
    blockCopyPaste: z.boolean().default(true),
    detectMultiScreen: z.boolean().default(true),
    recordTimeline: z.boolean().default(true),
    violationAction: z.enum(['LOG_ONLY', 'LOCK', 'AUTO_SUBMIT']).default('LOCK'),
    maxViolations: z.number().int().min(0).max(100).default(0),
    status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED']).optional(),
    questions: z.array(questionSchema).min(1, 'Add at least one question').max(300),
  })
  .refine((e) => !e.startsAt || !e.endsAt || e.endsAt > e.startsAt, {
    message: 'End time must be after start time',
    path: ['endsAt'],
  });

export type ExamInput = z.infer<typeof examSchema>;
