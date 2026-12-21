export const LANGUAGES = ['python', 'cpp', 'c', 'java', 'javascript'] as const;
export type Language = (typeof LANGUAGES)[number];

export const LANGUAGE_LABELS: Record<Language, string> = {
  python: 'Python 3',
  cpp: 'C++',
  c: 'C',
  java: 'Java',
  javascript: 'JavaScript (Node.js)',
};

export interface ExecResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  timeMs: number;
}

export interface RunBatchResult {
  compileError?: string;
  results: ExecResult[];
}

export interface CodeRunner {
  name: string;
  /** Which languages this runner can execute right now. */
  available(): Promise<Language[]>;
  /** Compile once, then run the program once per input. */
  runBatch(language: Language, code: string, inputs: string[], timeLimitMs: number): Promise<RunBatchResult>;
}
