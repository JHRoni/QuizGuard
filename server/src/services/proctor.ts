import type { Attempt, Exam } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { finalizeAttempt } from './attempts';

/** Events that count as a violation (when the matching exam setting is on). */
export const VIOLATION_TYPES = ['TAB_HIDDEN', 'WINDOW_BLUR', 'FULLSCREEN_EXIT', 'MULTI_SCREEN', 'SESSION_REENTRY'] as const;

/** Events that are only logged for the teacher. */
export const INFO_TYPES = [
  'FULLSCREEN_ENTER',
  'PASTE',
  'PASTE_BLOCKED',
  'COPY_BLOCKED',
  'CONTEXT_MENU',
  'SHORTCUT_BLOCKED',
  'DEVTOOLS_SUSPECTED',
  'SPLIT_SCREEN',
  'OFFLINE',
  'ONLINE',
  'PRINT_SCREEN',
  'TEACHER_ACTION',
] as const;

export const EVENT_TYPES = [...VIOLATION_TYPES, ...INFO_TYPES] as const;
export type EventType = (typeof EVENT_TYPES)[number];

function counts(exam: Exam, type: string): boolean {
  if (!(VIOLATION_TYPES as readonly string[]).includes(type)) return false;
  if (type === 'FULLSCREEN_EXIT') return exam.requireFullscreen;
  if (type === 'MULTI_SCREEN') return exam.detectMultiScreen;
  return true;
}

const LABEL: Record<string, string> = {
  TAB_HIDDEN: 'left the exam tab',
  WINDOW_BLUR: 'switched to another window',
  FULLSCREEN_EXIT: 'exited fullscreen',
  MULTI_SCREEN: 'used a second screen',
  SESSION_REENTRY: 're-opened the exam in a new window',
};

/**
 * Records a proctoring event. If it is a violation and the student has used up their warnings,
 * applies the exam's policy (lock until the teacher allows, or submit right away).
 */
export async function recordEvent(attempt: Attempt, exam: Exam, type: string, detail?: string) {
  let counted = attempt.status === 'IN_PROGRESS' && counts(exam, type);

  // One action often fires several browser events (alt-tab = blur + hidden). Count them once.
  if (counted) {
    const recent = await prisma.proctorEvent.findFirst({
      where: { attemptId: attempt.id, counted: true, createdAt: { gt: new Date(Date.now() - 2500) } },
    });
    if (recent) counted = false;
  }

  await prisma.proctorEvent.create({
    data: { attemptId: attempt.id, type, detail: detail?.slice(0, 500), counted },
  });
  if (!counted) return { status: attempt.status, violationCount: attempt.violationCount, action: 'NONE' as const };

  const updated = await prisma.attempt.update({
    where: { id: attempt.id },
    data: { violationCount: { increment: 1 } },
  });
  const over = updated.violationCount > exam.maxViolations;
  const reason = `Anti-cheat: ${LABEL[type] ?? type} (violation ${updated.violationCount})`;

  if (over && exam.violationAction === 'LOCK') {
    await prisma.attempt.updateMany({
      where: { id: attempt.id, status: 'IN_PROGRESS' },
      data: { status: 'LOCKED', lockedReason: reason },
    });
    return { status: 'LOCKED' as const, violationCount: updated.violationCount, action: 'LOCKED' as const };
  }
  if (over && exam.violationAction === 'AUTO_SUBMIT') {
    await finalizeAttempt(attempt.id, { auto: true, reason });
    return { status: 'SUBMITTED' as const, violationCount: updated.violationCount, action: 'SUBMITTED' as const };
  }
  return { status: updated.status, violationCount: updated.violationCount, action: 'WARNED' as const };
}
