'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle, ArrowLeft, ArrowRight, Bookmark, CheckCircle2, Clock, Cloud, CloudOff, Loader2, Lock, Maximize, MonitorX, Send, ShieldCheck, Trophy,
} from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { sessionKey } from '@/lib/exam';
import { fmtCountdown, fmtScore } from '@/lib/format';
import { useProctor } from '@/lib/useProctor';
import { LogoMark } from '../Logo';
import { Button, Modal, PageLoader } from '../ui';
import { McqView, WrittenView } from './QuestionViews';
import { CodeView } from './CodeView';
import type { ExamState, ExamQuestion, AnswerMap } from './types';

type Phase = 'loading' | 'no-session' | 'replaced' | 'active' | 'locked' | 'submitting' | 'error';

const SAVE_EVERY = 4000;
const SNAPSHOT_EVERY = 1500;

export function ExamRoom() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [state, setState] = useState<ExamState | null>(null);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [current, setCurrent] = useState(0);
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [deadline, setDeadline] = useState(0);
  const [offset, setOffset] = useState(0);
  const [violations, setViolations] = useState(0);
  const [lockedReason, setLockedReason] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'offline'>('saved');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [warning, setWarning] = useState<{ count: number } | null>(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [leaderboard, setLeaderboard] = useState<any>(null);
  const [, setTick] = useState(0);

  const token = useRef<string | null>(null);
  const answersRef = useRef<AnswerMap>({});
  answersRef.current = answers;
  const dirty = useRef<Set<string>>(new Set());
  const snapshots = useRef<{ questionId: string; content: string; kind: 'edit' | 'paste'; at: number }[]>([]);
  const lastSnap = useRef<Record<string, string>>({});
  const pastePending = useRef<Set<string>>(new Set());
  const suspended = useRef(false);
  const phaseRef = useRef<Phase>('loading');
  phaseRef.current = phase;
  const offsetRef = useRef(0);
  offsetRef.current = offset;

  const headers = useCallback(() => ({ 'x-attempt-session': token.current ?? '' }), []);

  /* ------------------------------------------------------------ server state */

  const applyStatus = useCallback(
    (s: { status: string; deadlineAt: string; serverNow: string; violationCount: number; lockedReason: string | null }, fromLoad = false) => {
      setDeadline(new Date(s.deadlineAt).getTime());
      setOffset(new Date(s.serverNow).getTime() - Date.now());
      setViolations(s.violationCount);
      setLockedReason(s.lockedReason);
      if (s.status === 'SUBMITTED') {
        suspended.current = true;
        sessionStorage.removeItem(sessionKey(attemptId));
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        router.replace(`/student/results/${attemptId}`);
      } else if (s.status === 'LOCKED') {
        setPhase('locked');
      } else if (s.status === 'IN_PROGRESS' && phaseRef.current === 'locked' && !fromLoad) {
        loadState(); // unlocked by the teacher: reload questions
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [attemptId, router],
  );

  const handleError = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError) {
        if (e.code === 'SESSION_REPLACED') return setPhase('replaced');
        if (e.code === 'SUBMITTED') return router.replace(`/student/results/${attemptId}`);
        if (e.status === 0 || e.status >= 500) return setSaveState('offline');
      }
      setSaveState('offline');
    },
    [attemptId, router],
  );

  const loadState = useCallback(async () => {
    try {
      const s = await api<ExamState>(`/student/attempts/${attemptId}/state`, { headers: headers() });
      applyStatus(s, true);
      if (s.status === 'SUBMITTED') return;
      setState(s);
      if (s.status === 'IN_PROGRESS') {
        const loaded: AnswerMap = {};
        for (const [qid, a] of Object.entries(s.answers)) loaded[qid] = { value: a.value, language: a.language ?? undefined };
        // keep anything typed locally that was not saved yet
        for (const qid of dirty.current) if (answersRef.current[qid]) loaded[qid] = answersRef.current[qid];
        setAnswers(loaded);
        for (const [qid, a] of Object.entries(loaded)) lastSnap.current[qid] ??= a.value;
        setPhase('active');
      }
    } catch (e) {
      if (e instanceof ApiError && e.code !== 'SESSION_REPLACED' && e.code !== 'SUBMITTED') {
        setErrorMsg(e.message);
        setPhase('error');
      } else handleError(e);
    }
  }, [attemptId, headers, applyStatus, handleError]);

  useEffect(() => {
    token.current = sessionStorage.getItem(sessionKey(attemptId));
    if (!token.current) {
      setPhase('no-session');
      return;
    }
    try {
      setFlagged(new Set(JSON.parse(localStorage.getItem(`qf_flags_${attemptId}`) ?? '[]')));
    } catch {}
    setIsFullscreen(!!document.fullscreenElement);
    loadState();
  }, [attemptId, loadState]);

  /* ------------------------------------------------------- autosave + heartbeat */

  const flush = useCallback(async () => {
    if (!token.current || phaseRef.current === 'replaced' || phaseRef.current === 'no-session') return;
    const ids = [...dirty.current];
    const snaps = snapshots.current.splice(0, 600);
    const payload = {
      answers: ids.map((questionId) => ({ questionId, value: answersRef.current[questionId]?.value ?? '', language: answersRef.current[questionId]?.language })),
      snapshots: snaps,
    };
    if (ids.length) setSaveState('saving');
    try {
      const s = await api(`/student/attempts/${attemptId}/autosave`, { method: 'PUT', body: payload, headers: headers() });
      ids.forEach((id) => {
        if (answersRef.current[id]?.value === payload.answers.find((a) => a.questionId === id)?.value) dirty.current.delete(id);
      });
      setSaveState('saved');
      applyStatus(s);
    } catch (e) {
      snapshots.current.unshift(...snaps); // retry next time
      handleError(e);
    }
  }, [attemptId, headers, applyStatus, handleError]);

  useEffect(() => {
    if (phase !== 'active' && phase !== 'locked') return;
    const t = setInterval(flush, SAVE_EVERY);
    return () => clearInterval(t);
  }, [phase, flush]);

  // typing timeline snapshots
  useEffect(() => {
    if (phase !== 'active' || !state?.exam.recordTimeline) return;
    const textQs = state.questions.filter((q) => q.type !== 'MCQ').map((q) => q.id);
    const t = setInterval(() => {
      for (const qid of textQs) {
        const v = answersRef.current[qid]?.value;
        if (v === undefined || v === lastSnap.current[qid]) continue;
        snapshots.current.push({ questionId: qid, content: v, kind: pastePending.current.has(qid) ? 'paste' : 'edit', at: Date.now() + offsetRef.current });
        lastSnap.current[qid] = v;
        pastePending.current.delete(qid);
      }
    }, SNAPSHOT_EVERY);
    return () => clearInterval(t);
  }, [phase, state]);

  // timer
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const remaining = deadline ? deadline - (Date.now() + offset) : 0;

  /* -------------------------------------------------------------- anti-cheat */

  const report = useCallback(
    async (type: string, detail?: string) => {
      try {
        const r = await api(`/student/attempts/${attemptId}/events`, { method: 'POST', body: { type, detail }, headers: headers(), keepalive: true });
        applyStatus(r);
        if (r.action === 'WARNED') setWarning({ count: r.violationCount });
      } catch (e) {
        handleError(e);
      }
    },
    [attemptId, headers, applyStatus, handleError],
  );

  const exam = state?.exam;
  useProctor({
    active: phase === 'active',
    requireFullscreen: !!exam?.requireFullscreen,
    blockCopyPaste: !!exam?.blockCopyPaste,
    detectMultiScreen: !!exam?.detectMultiScreen,
    suspendedRef: suspended,
    report,
    onFullscreenChange: setIsFullscreen,
  });

  async function enterFullscreen() {
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      setIsFullscreen(true);
      report('FULLSCREEN_ENTER');
    } catch {
      setIsFullscreen(!!document.fullscreenElement);
    }
  }

  /* ----------------------------------------------------------------- answers */

  const setAnswer = useCallback((qid: string, value: string, language?: string) => {
    setAnswers((prev) => ({ ...prev, [qid]: { value, language: language ?? prev[qid]?.language } }));
    dirty.current.add(qid);
  }, []);

  const onPasted = useCallback(
    (qid: string, length: number, label: string) => {
      pastePending.current.add(qid);
      report('PASTE', `${length} characters pasted into ${label}`);
    },
    [report],
  );

  function toggleFlag(qid: string) {
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(qid)) next.delete(qid);
      else next.add(qid);
      localStorage.setItem(`qf_flags_${attemptId}`, JSON.stringify([...next]));
      return next;
    });
  }

  const submit = useCallback(async () => {
    if (phaseRef.current === 'submitting') return;
    setConfirmSubmit(false);
    setPhase('submitting');
    suspended.current = true;
    const all = Object.entries(answersRef.current).map(([questionId, a]) => ({ questionId, value: a.value, language: a.language }));
    try {
      await api(`/student/attempts/${attemptId}/submit`, { method: 'POST', body: { answers: all }, headers: headers() });
      sessionStorage.removeItem(sessionKey(attemptId));
      localStorage.removeItem(`qf_flags_${attemptId}`);
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      router.replace(`/student/results/${attemptId}`);
    } catch (e) {
      suspended.current = false;
      if (e instanceof ApiError && e.code === 'LOCKED') setPhase('locked');
      else if (e instanceof ApiError && e.code === 'SUBMITTED') router.replace(`/student/results/${attemptId}`);
      else {
        setPhase('active');
        setSaveState('offline');
        alert('Could not submit: check your connection and try again. Your answers are still here.');
      }
    }
  }, [attemptId, headers, router]);

  // time up -> submit
  useEffect(() => {
    if (phase === 'active' && deadline && remaining <= 0) submit();
  }, [phase, deadline, remaining, submit]);

  async function openLeaderboard() {
    if (!exam) return;
    try {
      setLeaderboard(await api(`/student/exams/${exam.id}/leaderboard`));
    } catch {}
  }

  /* ------------------------------------------------------------------ render */

  const questions = state?.questions ?? [];
  const q: ExamQuestion | undefined = questions[current];
  const answeredCount = useMemo(
    () => questions.filter((x) => (answers[x.id]?.value ?? '').trim() && answers[x.id]?.value !== '[]').length,
    [questions, answers],
  );

  if (phase === 'loading') return <div className="min-h-screen bg-ink-950"><PageLoader label="Opening your exam…" /></div>;
  if (phase === 'no-session' || phase === 'replaced' || phase === 'error') {
    return (
      <FullMessage
        icon={<MonitorX className="h-8 w-8" />}
        title={phase === 'replaced' ? 'This exam is open somewhere else' : phase === 'error' ? 'Could not open the exam' : 'Exam session not found in this window'}
        text={
          phase === 'replaced'
            ? 'The exam was opened in another window or device, so this one was closed. Only the newest window can continue, and the switch was recorded.'
            : phase === 'error'
              ? errorMsg
              : 'For security, an exam only runs in the window where you started it. Go back to your dashboard to continue (re-entering is recorded).'
        }
        action={<Link href="/student"><Button variant="dark">Go to dashboard</Button></Link>}
      />
    );
  }
  if (!state || !exam) return null;

  const needFs = exam.requireFullscreen && !isFullscreen;
  const limitText = exam.violationAction === 'LOG_ONLY' ? `${violations}` : `${violations}/${exam.maxViolations + 1}`;
  const lowTime = remaining < 5 * 60_000;

  return (
    <div className={clsx('flex h-screen flex-col overflow-hidden bg-slate-100', exam.blockCopyPaste && 'no-select')}>
      {/* watermark: discourages photographing / sharing the screen */}
      <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden opacity-[0.045]" aria-hidden>
        <div className="absolute -inset-1/2 flex rotate-[-24deg] flex-wrap content-start gap-x-24 gap-y-16">
          {Array.from({ length: 140 }).map((_, i) => (
            <span key={i} className="whitespace-nowrap text-sm font-bold text-slate-900">{state.student.name} · {state.student.loginId}</span>
          ))}
        </div>
      </div>

      {/* top bar */}
      <header className="z-40 flex h-14 shrink-0 items-center gap-3 border-b border-white/5 bg-ink-950 px-4 text-white">
        <LogoMark className="h-8 w-8" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{exam.title}</p>
          <p className="text-[11px] text-slate-400">{answeredCount}/{questions.length} answered · {state.student.name}</p>
        </div>
        <span className="hidden items-center gap-1.5 text-xs text-slate-400 sm:flex">
          {saveState === 'saving' ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving</> : saveState === 'offline' ? <><CloudOff className="h-3.5 w-3.5 text-amber-400" /> Offline: will retry</> : <><Cloud className="h-3.5 w-3.5 text-emerald-400" /> Saved</>}
        </span>
        <span title="Anti-cheat violations" className={clsx('flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold', violations ? 'bg-rose-500/15 text-rose-300' : 'bg-white/5 text-slate-400')}>
          <ShieldCheck className="h-3.5 w-3.5" /> {limitText}
        </span>
        {exam.showLeaderboard && (
          <button onClick={openLeaderboard} className="rounded-lg bg-white/5 p-2 text-amber-300 hover:bg-white/10" title="Leaderboard"><Trophy className="h-4 w-4" /></button>
        )}
        <span className={clsx('flex items-center gap-1.5 rounded-lg px-3 py-1 font-mono text-sm font-bold tabular-nums', lowTime ? 'animate-pulse bg-rose-500 text-white' : 'bg-white/10')}>
          <Clock className="h-4 w-4" /> {fmtCountdown(remaining)}
        </span>
        <Button size="sm" onClick={() => setConfirmSubmit(true)} disabled={phase !== 'active'}><Send className="h-3.5 w-3.5" /> Submit</Button>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* question navigator */}
        <aside className="hidden w-56 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
          <p className="px-4 pb-2 pt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Questions</p>
          <div className="scrollbar-thin grid grid-cols-4 gap-2 overflow-y-auto px-4 pb-4">
            {questions.map((x, i) => {
              const done = (answers[x.id]?.value ?? '').trim() && answers[x.id]?.value !== '[]';
              return (
                <button key={x.id} onClick={() => setCurrent(i)}
                  className={clsx('relative grid h-10 place-items-center rounded-lg text-sm font-semibold transition',
                    i === current ? 'bg-slate-900 text-white ring-2 ring-brand-400 ring-offset-2' : done ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-slate-500 hover:bg-slate-200')}>
                  {i + 1}
                  {flagged.has(x.id) && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-white" />}
                </button>
              );
            })}
          </div>
          <div className="mt-auto space-y-1.5 border-t border-slate-100 p-4 text-[11px] text-slate-500">
            <p className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-brand-100" /> Answered</p>
            <p className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-slate-100" /> Not answered</p>
            <p className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Marked for review</p>
          </div>
        </aside>

        {/* question */}
        <main className="flex min-w-0 flex-1 flex-col">
          {q && (
            <div className="min-h-0 flex-1">
              {q.type === 'CODE' ? (
                <CodeView key={q.id} q={q} index={current} attemptId={attemptId} headers={headers} answer={answers[q.id]}
                  initialSubmissions={state.submissions[q.id] ?? []}
                  onChange={(v, lang) => setAnswer(q.id, v, lang)} onPaste={(n) => onPasted(q.id, n, `Q${current + 1}`)}
                  onError={handleError} onStatus={applyStatus} />
              ) : (
                <div className="scrollbar-thin h-full overflow-y-auto">
                  <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8">
                    <div className="mb-4 flex items-center gap-3">
                      <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-sm font-bold text-white">Q{current + 1}</span>
                      <span className="text-sm text-slate-500">{fmtScore(q.points)} point{q.points === 1 ? '' : 's'}{q.type === 'MCQ' && q.allowMultiple ? ' · select all that apply' : ''}</span>
                    </div>
                    {q.type === 'MCQ' ? (
                      <McqView q={q} value={answers[q.id]?.value} onChange={(v) => setAnswer(q.id, v)} />
                    ) : (
                      <WrittenView q={q} value={answers[q.id]?.value ?? ''} onChange={(v) => setAnswer(q.id, v)} onPaste={(n) => onPasted(q.id, n, `Q${current + 1}`)} />
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
          <footer className="flex shrink-0 items-center gap-2 border-t border-slate-200 bg-white px-4 py-2.5">
            <Button variant="secondary" size="sm" disabled={current === 0} onClick={() => setCurrent(current - 1)}><ArrowLeft className="h-4 w-4" /> Previous</Button>
            {q && (
              <Button variant="ghost" size="sm" onClick={() => toggleFlag(q.id)} className={clsx(flagged.has(q.id) && 'text-amber-600')}>
                <Bookmark className={clsx('h-4 w-4', flagged.has(q.id) && 'fill-amber-400')} /> {flagged.has(q.id) ? 'Marked' : 'Mark for review'}
              </Button>
            )}
            <span className="flex-1 text-center text-xs text-slate-400 lg:hidden">{current + 1} / {questions.length}</span>
            <div className="hidden flex-1 lg:block" />
            {current < questions.length - 1 ? (
              <Button size="sm" onClick={() => setCurrent(current + 1)}>Next <ArrowRight className="h-4 w-4" /></Button>
            ) : (
              <Button size="sm" variant="success" onClick={() => setConfirmSubmit(true)}><CheckCircle2 className="h-4 w-4" /> Finish</Button>
            )}
          </footer>
        </main>
      </div>

      {/* overlays */}
      {phase === 'active' && needFs && (
        <Overlay>
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-brand-500/20 text-brand-300"><Maximize className="h-8 w-8" /></div>
          <h2 className="mt-5 text-2xl font-bold">{violations > 0 || state.questions.length === 0 ? 'Return to fullscreen' : 'Fullscreen is required'}</h2>
          <p className="mt-2 text-slate-400">This exam only runs in fullscreen. Leaving fullscreen is reported to your teacher.</p>
          <Button size="lg" className="mt-6" onClick={enterFullscreen}><Maximize className="h-5 w-5" /> Enter fullscreen</Button>
        </Overlay>
      )}
      {phase === 'locked' && (
        <Overlay>
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-rose-500/20 text-rose-300"><Lock className="h-8 w-8" /></div>
          <h2 className="mt-5 text-2xl font-bold">Your exam is paused</h2>
          <p className="mt-2 text-slate-400">{lockedReason ?? 'Your teacher paused your exam.'}</p>
          <p className="mt-4 text-sm text-slate-500">Your answers are saved. Stay on this screen: if your teacher lets you continue, the exam unlocks by itself.</p>
          <p className="mt-6 flex items-center justify-center gap-2 text-sm text-slate-400"><Loader2 className="h-4 w-4 animate-spin" /> Waiting for your teacher…</p>
        </Overlay>
      )}
      {phase === 'submitting' && (
        <Overlay>
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-brand-400" />
          <h2 className="mt-5 text-xl font-bold">Submitting your exam…</h2>
        </Overlay>
      )}

      <Modal open={!!warning && phase === 'active'} onClose={() => setWarning(null)} size="sm"
        title={<span className="flex items-center gap-2 text-rose-600"><AlertTriangle className="h-5 w-5" /> Warning {warning?.count}</span>}
        footer={<Button onClick={() => setWarning(null)}>I understand</Button>}>
        <p className="text-sm text-slate-700">You left the exam (switched tab or window, or left fullscreen). This has been recorded and your teacher can see it.</p>
        {exam.violationAction !== 'LOG_ONLY' && warning && (
          <p className="mt-3 rounded-lg bg-rose-50 p-3 text-sm font-medium text-rose-700">
            {exam.maxViolations + 1 - warning.count <= 1
              ? `One more and your exam will be ${exam.violationAction === 'LOCK' ? 'locked' : 'submitted'}.`
              : `${exam.maxViolations + 1 - warning.count} more and your exam will be ${exam.violationAction === 'LOCK' ? 'locked' : 'submitted'}.`}
          </p>
        )}
      </Modal>

      <Modal open={confirmSubmit} onClose={() => setConfirmSubmit(false)} size="sm" title="Submit your exam?"
        footer={<><Button variant="secondary" onClick={() => setConfirmSubmit(false)}>Keep working</Button><Button onClick={submit}><Send className="h-4 w-4" /> Submit now</Button></>}>
        <div className="space-y-3 text-sm text-slate-700">
          <p>You answered <strong>{answeredCount}</strong> of <strong>{questions.length}</strong> questions.</p>
          {answeredCount < questions.length && <p className="rounded-lg bg-amber-50 p-3 text-amber-800">{questions.length - answeredCount} question(s) are still empty.</p>}
          {flagged.size > 0 && <p className="rounded-lg bg-amber-50 p-3 text-amber-800">{flagged.size} question(s) are marked for review.</p>}
          {questions.some((x) => x.type === 'CODE') && <p className="text-slate-500">Code you never pressed &quot;Submit&quot; on is judged automatically.</p>}
          <p className="text-slate-500">You can&apos;t change your answers after submitting.</p>
        </div>
      </Modal>

      <Modal open={!!leaderboard} onClose={() => setLeaderboard(null)} title="Leaderboard" size="sm">
        <ul className="divide-y divide-slate-100">
          {leaderboard?.rows.map((r: any) => (
            <li key={r.rank} className={clsx('flex items-center gap-3 py-2 text-sm', r.isMe && 'font-semibold text-brand-700')}>
              <span className="w-6 text-slate-400">{r.rank}</span>
              <span className="flex-1 truncate">{r.name}</span>
              <span className="font-mono">{fmtScore(r.score)}</span>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-ink-950/95 p-6 text-center text-white backdrop-blur">
      <div className="max-w-md animate-fade-up">{children}</div>
    </div>
  );
}

function FullMessage({ icon, title, text, action }: { icon: React.ReactNode; title: string; text: string; action: React.ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center bg-ink-950 p-6 text-center text-white">
      <div className="max-w-md">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-white/10 text-violet-300">{icon}</div>
        <h1 className="mt-5 text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-slate-400">{text}</p>
        <div className="mt-6">{action}</div>
      </div>
    </div>
  );
}
