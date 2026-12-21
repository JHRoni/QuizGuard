import { api } from './api';

export const sessionKey = (attemptId: string) => `qf_session_${attemptId}`;

/** Starts (or re-enters) an exam and remembers the session token for this browser tab only. */
export async function startExam(body: { code?: string; examId?: string }) {
  const r = await api<{ attemptId: string; sessionToken: string }>('/student/exams/start', { method: 'POST', body });
  sessionStorage.setItem(sessionKey(r.attemptId), r.sessionToken);
  return r.attemptId;
}
