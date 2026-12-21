import { Badge } from './ui';
import { VERDICT_LABELS } from '@/lib/format';

export function ExamStatusBadge({ status }: { status: string }) {
  if (status === 'PUBLISHED') return <Badge tone="green" dot>Live</Badge>;
  if (status === 'CLOSED') return <Badge tone="gray" dot>Closed</Badge>;
  return <Badge tone="amber" dot>Draft</Badge>;
}

export function AttemptStatusBadge({ status, autoSubmitted }: { status: string; autoSubmitted?: boolean }) {
  if (status === 'IN_PROGRESS') return <Badge tone="sky" dot>In progress</Badge>;
  if (status === 'LOCKED') return <Badge tone="red" dot>Locked</Badge>;
  return autoSubmitted ? <Badge tone="amber">Auto-submitted</Badge> : <Badge tone="green">Submitted</Badge>;
}

export function VerdictBadge({ verdict, passed, total }: { verdict: string; passed?: number; total?: number }) {
  const tone = verdict === 'ACCEPTED' ? 'green' : verdict === 'COMPILE_ERROR' ? 'gray' : verdict === 'TIME_LIMIT' ? 'amber' : 'red';
  return (
    <Badge tone={tone}>
      {VERDICT_LABELS[verdict] ?? verdict}
      {total !== undefined && total > 0 && <span className="opacity-70">· {passed}/{total}</span>}
    </Badge>
  );
}

export function ModeBadge({ mode }: { mode: string }) {
  return mode === 'CONTEST' ? <Badge tone="violet">Contest</Badge> : <Badge tone="brand">Quiz</Badge>;
}
