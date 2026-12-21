export type Portal = 'teacher' | 'student';
export type QuestionType = 'MCQ' | 'WRITTEN' | 'CODE';
export type AttemptStatus = 'IN_PROGRESS' | 'LOCKED' | 'SUBMITTED';
export type ExamStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED';
export type ViolationAction = 'LOG_ONLY' | 'LOCK' | 'AUTO_SUBMIT';

export interface User {
  id: string;
  name: string;
  loginId: string;
  email: string | null;
  role: 'TEACHER' | 'STUDENT';
}

export interface TestCaseDraft {
  input: string;
  expectedOutput: string;
  isSample: boolean;
}

export interface QuestionDraft {
  id?: string;
  key: string; // client-only
  type: QuestionType;
  title: string;
  prompt: string;
  points: number;
  options: string[];
  correctOptions: number[];
  allowMultiple: boolean;
  languages: string[];
  starterCode: Record<string, string>;
  timeLimitMs: number;
  testCases: TestCaseDraft[];
}

export interface ExamDraft {
  title: string;
  description: string;
  mode: 'QUIZ' | 'CONTEST';
  accessCode: string;
  durationMinutes: number;
  startsAt: string | null;
  endsAt: string | null;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  showLeaderboard: boolean;
  requireFullscreen: boolean;
  blockCopyPaste: boolean;
  detectMultiScreen: boolean;
  recordTimeline: boolean;
  violationAction: ViolationAction;
  maxViolations: number;
  questions: QuestionDraft[];
}
