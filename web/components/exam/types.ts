export interface ExamQuestion {
  id: string;
  type: 'MCQ' | 'WRITTEN' | 'CODE';
  title: string;
  prompt: string;
  points: number;
  allowMultiple: boolean;
  options: { index: number; text: string }[];
  languages: string[];
  starterCode: Record<string, string>;
  timeLimitMs: number;
  samples: { input: string; expectedOutput: string }[];
}

export interface Submission {
  id: string;
  questionId: string;
  language: string;
  verdict: string;
  passed: number;
  total: number;
  score: number;
  createdAt: string;
}

export interface ExamState {
  attemptId: string;
  status: 'IN_PROGRESS' | 'LOCKED' | 'SUBMITTED';
  deadlineAt: string;
  serverNow: string;
  violationCount: number;
  lockedReason: string | null;
  student: { name: string; loginId: string };
  exam: {
    id: string;
    title: string;
    mode: 'QUIZ' | 'CONTEST';
    requireFullscreen: boolean;
    blockCopyPaste: boolean;
    detectMultiScreen: boolean;
    recordTimeline: boolean;
    violationAction: 'LOG_ONLY' | 'LOCK' | 'AUTO_SUBMIT';
    maxViolations: number;
    showLeaderboard: boolean;
  };
  questions: ExamQuestion[];
  answers: Record<string, { value: string; language: string | null }>;
  submissions: Record<string, Submission[]>;
}

export type AnswerMap = Record<string, { value: string; language?: string }>;
