'use client';

import { useState } from 'react';
import { Pause, Play, RotateCcw, Send } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { Button, Field, Input, Modal, Toggle } from '../ui';
import { useToast } from '../toast';

export interface AttemptLike {
  id: string;
  status: string;
  student: { name: string };
  lockedReason?: string | null;
}

/** Resume / lock / submit / reset buttons for one student's attempt. */
export function AttemptActions({ attempt, onDone, compact }: { attempt: AttemptLike; onDone: () => void; compact?: boolean }) {
  const toast = useToast();
  const [resumeOpen, setResumeOpen] = useState(false);
  const [extra, setExtra] = useState(attempt.status === 'SUBMITTED' ? 10 : 0);
  const [resetV, setResetV] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  async function run(key: string, path: string, method = 'POST', body?: unknown, msg?: string) {
    setBusy(key);
    try {
      await api(path, { method, body });
      if (msg) toast(msg);
      onDone();
      setResumeOpen(false);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Failed', 'error');
    } finally {
      setBusy(null);
    }
  }

  const size = compact ? 'sm' : 'md';
  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        {attempt.status !== 'IN_PROGRESS' && (
          <Button size={size} variant="success" onClick={() => setResumeOpen(true)}>
            <Play className="h-3.5 w-3.5" /> {attempt.status === 'LOCKED' ? 'Allow to continue' : 'Reopen'}
          </Button>
        )}
        {attempt.status === 'IN_PROGRESS' && (
          <>
            <Button size={size} variant="secondary" onClick={() => setResumeOpen(true)} title="Give extra time">+ Time</Button>
            <Button size={size} variant="secondary" loading={busy === 'lock'} onClick={() => run('lock', `/teacher/attempts/${attempt.id}/lock`, 'POST', undefined, 'Exam paused')}>
              <Pause className="h-3.5 w-3.5" /> Pause
            </Button>
          </>
        )}
        {attempt.status !== 'SUBMITTED' && (
          <Button size={size} variant="secondary" loading={busy === 'submit'}
            onClick={() => confirm(`Submit ${attempt.student.name}'s exam now?`) && run('submit', `/teacher/attempts/${attempt.id}/submit`, 'POST', undefined, 'Exam submitted')}>
            <Send className="h-3.5 w-3.5" /> Submit
          </Button>
        )}
        <Button size={size} variant="ghost" className="text-rose-600 hover:bg-rose-50 hover:text-rose-700" loading={busy === 'reset'}
          onClick={() => confirm(`Delete ${attempt.student.name}'s attempt completely? They can then start from scratch.`) && run('reset', `/teacher/attempts/${attempt.id}`, 'DELETE', undefined, 'Attempt deleted: the student can start again')}>
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </Button>
      </div>

      <Modal
        open={resumeOpen}
        onClose={() => setResumeOpen(false)}
        title={attempt.status === 'IN_PROGRESS' ? 'Give extra time' : `Let ${attempt.student.name} continue`}
        description={attempt.lockedReason ?? undefined}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setResumeOpen(false)}>Cancel</Button>
            <Button variant="success" loading={busy === 'resume'}
              onClick={() => run('resume', `/teacher/attempts/${attempt.id}/resume`, 'POST', { extraMinutes: extra, resetViolations: resetV }, 'Student can continue')}>
              <Play className="h-4 w-4" /> Confirm
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Extra minutes" hint="Added to their deadline. If their time already ran out, they get at least 5 minutes.">
            <Input type="number" min={0} max={600} value={extra} onChange={(e) => setExtra(Number(e.target.value))} />
          </Field>
          <Toggle checked={resetV} onChange={setResetV} label="Reset warnings" description="Start their violation count from zero again." />
          {attempt.status !== 'IN_PROGRESS' && (
            <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
              Their saved answers are kept. If their exam window is still open it unlocks by itself within a few seconds. Otherwise they can continue from their dashboard.
            </p>
          )}
        </div>
      </Modal>
    </>
  );
}
