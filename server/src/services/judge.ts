import type { Question, TestCase } from '@prisma/client';
import { round2 } from '../lib/util';
import { runner, type Language } from './runner';

export type Verdict = 'ACCEPTED' | 'WRONG_ANSWER' | 'TIME_LIMIT' | 'RUNTIME_ERROR' | 'COMPILE_ERROR';

export interface TestResult {
  verdict: Verdict;
  timeMs: number;
  sample: boolean;
  // only filled for sample tests (hidden tests stay hidden from students)
  input?: string;
  expected?: string;
  output?: string;
  stderr?: string;
}

export interface JudgeResult {
  verdict: Verdict;
  passed: number;
  total: number;
  score: number;
  compileError?: string;
  tests: TestResult[];
}

/** Ignore trailing spaces on each line and trailing blank lines. */
export function normalizeOutput(s: string): string {
  return s
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trimEnd())
    .join('\n')
    .trimEnd();
}

export async function judge(
  question: Question & { testCases: TestCase[] },
  language: Language,
  code: string,
  opts: { samplesOnly?: boolean } = {},
): Promise<JudgeResult> {
  const tests = [...question.testCases]
    .sort((a, b) => a.order - b.order)
    .filter((t) => (opts.samplesOnly ? t.isSample : true));
  if (tests.length === 0) {
    return { verdict: 'ACCEPTED', passed: 0, total: 0, score: 0, tests: [] };
  }

  const batch = await runner.runBatch(language, code, tests.map((t) => t.input), question.timeLimitMs);
  if (batch.compileError) {
    return { verdict: 'COMPILE_ERROR', passed: 0, total: tests.length, score: 0, compileError: batch.compileError, tests: [] };
  }

  const results: TestResult[] = batch.results.map((r, i) => {
    const t = tests[i];
    let verdict: Verdict = 'ACCEPTED';
    if (r.timedOut) verdict = 'TIME_LIMIT';
    else if (r.exitCode !== 0) verdict = 'RUNTIME_ERROR';
    else if (normalizeOutput(r.stdout) !== normalizeOutput(t.expectedOutput)) verdict = 'WRONG_ANSWER';
    return {
      verdict,
      timeMs: r.timeMs,
      sample: t.isSample,
      ...(t.isSample
        ? { input: t.input, expected: t.expectedOutput, output: r.stdout.slice(0, 5000), stderr: r.stderr.slice(0, 2000) }
        : {}),
    };
  });

  const passed = results.filter((r) => r.verdict === 'ACCEPTED').length;
  const firstBad = results.find((r) => r.verdict !== 'ACCEPTED');
  return {
    verdict: firstBad ? firstBad.verdict : 'ACCEPTED',
    passed,
    total: tests.length,
    score: round2((question.points * passed) / tests.length),
    tests: results,
  };
}
