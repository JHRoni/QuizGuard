'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import {
  AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, ChevronDown, Circle, Code2, Copy, Eye, FileText, Gauge, ListChecks,
  Lock, Maximize, MonitorSmartphone, Plus, RefreshCw, Save, Send, Settings2, ShieldCheck, Shuffle, Trash2, Trophy,
} from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { fromLocalInput, LANGUAGE_LABELS, toLocalInput } from '@/lib/format';
import type { ExamDraft, QuestionDraft, QuestionType } from '@/lib/types';
import { Alert, Badge, Button, Card, CardHeader, Field, Input, Select, Textarea, Toggle } from './ui';
import { useToast } from './toast';

const uid = () => Math.random().toString(36).slice(2, 10);

function newQuestion(type: QuestionType): QuestionDraft {
  return {
    key: uid(),
    type,
    title: '',
    prompt: '',
    points: type === 'CODE' ? 10 : type === 'WRITTEN' ? 5 : 1,
    options: type === 'MCQ' ? ['', '', '', ''] : [],
    correctOptions: type === 'MCQ' ? [0] : [],
    allowMultiple: false,
    languages: type === 'CODE' ? ['python', 'cpp', 'c'] : [],
    starterCode: {},
    timeLimitMs: 2000,
    testCases:
      type === 'CODE'
        ? [
            { input: '', expectedOutput: '', isSample: true },
            { input: '', expectedOutput: '', isSample: false },
          ]
        : [],
  };
}

export const emptyExam = (): ExamDraft => ({
  title: '',
  description: '',
  mode: 'QUIZ',
  accessCode: '',
  durationMinutes: 60,
  startsAt: null,
  endsAt: null,
  shuffleQuestions: true,
  shuffleOptions: true,
  showLeaderboard: false,
  requireFullscreen: true,
  blockCopyPaste: true,
  detectMultiScreen: true,
  recordTimeline: true,
  violationAction: 'LOCK',
  maxViolations: 1,
  questions: [newQuestion('MCQ')],
});

const TYPE_META: Record<QuestionType, { label: string; icon: typeof ListChecks; tone: string; hint: string }> = {
  MCQ: { label: 'Multiple choice', icon: ListChecks, tone: 'bg-sky-50 text-sky-700 ring-sky-200', hint: 'Auto-graded' },
  WRITTEN: { label: 'Written', icon: FileText, tone: 'bg-amber-50 text-amber-700 ring-amber-200', hint: 'You grade by hand' },
  CODE: { label: 'Programming', icon: Code2, tone: 'bg-violet-50 text-violet-700 ring-violet-200', hint: 'Judged by test cases' },
};

const ACTIONS = [
  { value: 'LOG_ONLY', icon: Eye, title: 'Log only', text: 'Record every violation for you to review. Never interrupt the student.' },
  { value: 'LOCK', icon: Lock, title: 'Lock & wait for me', text: 'Freeze the exam. You decide in the live monitor whether they may continue.' },
  { value: 'AUTO_SUBMIT', icon: Send, title: 'Auto-submit', text: 'Submit immediately. You can still reopen it for them later.' },
] as const;

type Lang = { id: string; label: string; available: boolean };

export function ExamBuilder({ examId, initial, attemptCount = 0 }: { examId?: string; initial: ExamDraft; attemptCount?: number }) {
  const [exam, setExam] = useState<ExamDraft>(initial);
  const [openKey, setOpenKey] = useState<string | null>(initial.questions[0]?.key ?? null);
  const [langs, setLangs] = useState<Lang[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState<null | 'draft' | 'publish'>(null);
  const router = useRouter();
  const toast = useToast();

  useEffect(() => {
    api<{ languages: Lang[] }>('/teacher/runtimes').then((d) => setLangs(d.languages)).catch(() => {});
    if (!initial.accessCode) {
      api<{ code: string }>('/teacher/access-code').then((d) => setExam((e) => ({ ...e, accessCode: d.code }))).catch(() => {});
    }
  }, [initial.accessCode]);

  const set = <K extends keyof ExamDraft>(k: K, v: ExamDraft[K]) => setExam((e) => ({ ...e, [k]: v }));
  const setQ = (key: string, patch: Partial<QuestionDraft>) =>
    setExam((e) => ({ ...e, questions: e.questions.map((q) => (q.key === key ? { ...q, ...patch } : q)) }));

  function addQuestion(type: QuestionType) {
    const q = newQuestion(type);
    setExam((e) => ({ ...e, questions: [...e.questions, q] }));
    setOpenKey(q.key);
  }
  function move(i: number, d: -1 | 1) {
    setExam((e) => {
      const qs = [...e.questions];
      const j = i + d;
      if (j < 0 || j >= qs.length) return e;
      [qs[i], qs[j]] = [qs[j], qs[i]];
      return { ...e, questions: qs };
    });
  }
  function duplicate(i: number) {
    setExam((e) => {
      const qs = [...e.questions];
      qs.splice(i + 1, 0, { ...structuredClone(qs[i]), id: undefined, key: uid() });
      return { ...e, questions: qs };
    });
  }
  const remove = (key: string) => setExam((e) => ({ ...e, questions: e.questions.filter((q) => q.key !== key) }));

  async function regenerateCode() {
    const d = await api<{ code: string }>('/teacher/access-code');
    set('accessCode', d.code);
  }

  async function save(publish: boolean) {
    setError('');
    setSaving(publish ? 'publish' : 'draft');
    const body = {
      ...exam,
      ...(publish ? { status: 'PUBLISHED' } : examId ? {} : { status: 'DRAFT' }),
      questions: exam.questions.map(({ key: _k, ...q }) => q),
    };
    try {
      const res = examId
        ? await api<{ id: string }>(`/teacher/exams/${examId}`, { method: 'PUT', body })
        : await api<{ id: string }>('/teacher/exams', { method: 'POST', body });
      toast(publish ? 'Exam published: students can join now' : 'Exam saved');
      router.push(`/teacher/exams/${res.id}`);
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Could not save';
      // "questions.2.prompt: Required" -> "Question 3: Required"
      const m = msg.match(/^questions\.(\d+)\.?[\w.]*: (.*)$/);
      setError(m ? `Question ${Number(m[1]) + 1}: ${m[2]}` : msg);
      if (m) setOpenKey(exam.questions[Number(m[1])]?.key ?? null);
      setSaving(null);
    }
  }

  const totalPoints = exam.questions.reduce((s, q) => s + (Number(q.points) || 0), 0);

  return (
    <div className="grid gap-6 pb-28 xl:grid-cols-[1fr_380px]">
      <div className="min-w-0 space-y-6">
        {attemptCount > 0 && (
          <Alert tone="amber">
            <strong>{attemptCount} student(s) already started this exam.</strong> Edits apply to them right away. Changing MCQ answers
            re-grades everyone, and deleting a question deletes their answers to it.
          </Alert>
        )}

        <Card>
          <CardHeader title="Exam details" icon={<Settings2 className="h-4 w-4" />} />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Title" className="sm:col-span-2">
              <Input value={exam.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. CSE 3200 Mid-term" />
            </Field>
            <Field label="Instructions for students" className="sm:col-span-2">
              <Textarea value={exam.description} onChange={(e) => set('description', e.target.value)} placeholder="Rules, allowed materials, marking scheme…" />
            </Field>
            <Field label="Exam type">
              <div className="grid grid-cols-2 gap-2">
                {(['QUIZ', 'CONTEST'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setExam((e) => ({ ...e, mode: m, showLeaderboard: m === 'CONTEST' ? true : e.showLeaderboard }))}
                    className={clsx(
                      'flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition',
                      exam.mode === m ? 'border-brand-400 bg-brand-50 text-brand-700 ring-4 ring-brand-100' : 'border-slate-200 text-slate-600 hover:bg-slate-50',
                    )}
                  >
                    {m === 'QUIZ' ? <ListChecks className="h-4 w-4" /> : <Trophy className="h-4 w-4" />}
                    {m === 'QUIZ' ? 'Quiz / Exam' : 'Coding contest'}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Access code" hint="Students type this to join.">
              <div className="flex gap-2">
                <Input value={exam.accessCode} onChange={(e) => set('accessCode', e.target.value.toUpperCase())} className="font-mono font-semibold tracking-widest" />
                <Button variant="secondary" onClick={regenerateCode} title="Generate a new code">
                  <RefreshCw className="h-4 w-4" />
                </Button>
              </div>
            </Field>
            <Field label="Duration (minutes)" hint="Each student gets this long from the moment they start.">
              <Input type="number" min={1} value={exam.durationMinutes} onChange={(e) => set('durationMinutes', Number(e.target.value))} />
            </Field>
            <div className="hidden sm:block" />
            <Field label="Opens at (optional)">
              <Input type="datetime-local" value={toLocalInput(exam.startsAt)} onChange={(e) => set('startsAt', fromLocalInput(e.target.value))} />
            </Field>
            <Field label="Closes at (optional)" hint="Nobody can work past this time.">
              <Input type="datetime-local" value={toLocalInput(exam.endsAt)} onChange={(e) => set('endsAt', fromLocalInput(e.target.value))} />
            </Field>
          </div>
        </Card>

        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Questions <span className="text-slate-400">({exam.questions.length})</span>
          </h2>
          <span className="text-sm text-slate-500">{totalPoints} points total</span>
        </div>

        {exam.questions.map((q, i) => {
          const meta = TYPE_META[q.type];
          const open = openKey === q.key;
          return (
            <Card key={q.key} className={clsx('overflow-hidden transition', open && 'ring-2 ring-brand-200')}>
              <div className="flex items-center gap-3 px-5 py-3.5">
                <button onClick={() => setOpenKey(open ? null : q.key)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-900 text-sm font-bold text-white">{i + 1}</span>
                  <span className={clsx('hidden items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset sm:inline-flex', meta.tone)}>
                    <meta.icon className="h-3 w-3" /> {meta.label}
                  </span>
                  <span className="truncate text-sm font-medium text-slate-700">
                    {q.title || q.prompt || <span className="text-slate-400">Untitled question</span>}
                  </span>
                </button>
                <span className="shrink-0 text-xs font-semibold text-slate-500">{q.points} pts</span>
                <div className="flex shrink-0 items-center">
                  <IconBtn title="Move up" onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></IconBtn>
                  <IconBtn title="Move down" onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></IconBtn>
                  <IconBtn title="Duplicate" onClick={() => duplicate(i)}><Copy className="h-4 w-4" /></IconBtn>
                  <IconBtn title="Delete" danger onClick={() => remove(q.key)}><Trash2 className="h-4 w-4" /></IconBtn>
                  <IconBtn title={open ? 'Collapse' : 'Expand'} onClick={() => setOpenKey(open ? null : q.key)}>
                    <ChevronDown className={clsx('h-4 w-4 transition', open && 'rotate-180')} />
                  </IconBtn>
                </div>
              </div>
              {open && <QuestionEditor q={q} onChange={(p) => setQ(q.key, p)} langs={langs} />}
            </Card>
          );
        })}

        <div className="grid gap-3 sm:grid-cols-3">
          {(Object.keys(TYPE_META) as QuestionType[]).map((t) => {
            const m = TYPE_META[t];
            return (
              <button
                key={t}
                onClick={() => addQuestion(t)}
                className="group flex items-center gap-3 rounded-2xl border-2 border-dashed border-slate-200 bg-white/50 px-4 py-4 text-left transition hover:border-brand-300 hover:bg-brand-50/40"
              >
                <span className={clsx('grid h-9 w-9 place-items-center rounded-xl ring-1 ring-inset', m.tone)}>
                  <m.icon className="h-4 w-4" />
                </span>
                <span>
                  <span className="flex items-center gap-1 text-sm font-semibold text-slate-800"><Plus className="h-3.5 w-3.5" /> {m.label}</span>
                  <span className="text-xs text-slate-500">{m.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-6 xl:sticky xl:top-6 xl:self-start">
        <Card>
          <CardHeader title="Anti-cheat" subtitle="What happens when a student breaks a rule" icon={<ShieldCheck className="h-4 w-4" />} />
          <div className="space-y-1 p-3">
            <Toggle checked={exam.requireFullscreen} onChange={(v) => set('requireFullscreen', v)}
              label={<span className="flex items-center gap-2"><Maximize className="h-4 w-4 text-slate-400" />Require fullscreen</span>}
              description="Leaving fullscreen counts as a violation." />
            <Toggle checked={exam.blockCopyPaste} onChange={(v) => set('blockCopyPaste', v)}
              label={<span className="flex items-center gap-2"><Copy className="h-4 w-4 text-slate-400" />Block copy, paste & right-click</span>}
              description="Every attempt is still logged." />
            <Toggle checked={exam.detectMultiScreen} onChange={(v) => set('detectMultiScreen', v)}
              label={<span className="flex items-center gap-2"><MonitorSmartphone className="h-4 w-4 text-slate-400" />Detect a second screen</span>}
              description="Works in Chrome and Edge." />
            <Toggle checked={exam.recordTimeline} onChange={(v) => set('recordTimeline', v)}
              label={<span className="flex items-center gap-2"><Gauge className="h-4 w-4 text-slate-400" />Record typing timeline</span>}
              description="Replay how written and code answers were typed." />
          </div>
          <div className="border-t border-slate-100 p-5">
            <p className="label">When the warnings run out</p>
            <div className="space-y-2">
              {ACTIONS.map((a) => (
                <button
                  key={a.value}
                  type="button"
                  onClick={() => set('violationAction', a.value)}
                  className={clsx(
                    'flex w-full items-start gap-3 rounded-xl border p-3 text-left transition',
                    exam.violationAction === a.value ? 'border-brand-400 bg-brand-50/60 ring-4 ring-brand-100' : 'border-slate-200 hover:bg-slate-50',
                  )}
                >
                  {exam.violationAction === a.value ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                  ) : (
                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                  )}
                  <span>
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-800"><a.icon className="h-3.5 w-3.5" />{a.title}</span>
                    <span className="mt-0.5 block text-xs text-slate-500">{a.text}</span>
                  </span>
                </button>
              ))}
            </div>
            {exam.violationAction !== 'LOG_ONLY' && (
              <Field
                label="Warnings before that happens"
                className="mt-4"
                hint={
                  exam.maxViolations === 0
                    ? 'The very first violation triggers it.'
                    : `The student gets ${exam.maxViolations} warning(s) first; violation #${exam.maxViolations + 1} triggers it.`
                }
              >
                <Input type="number" min={0} max={100} value={exam.maxViolations} onChange={(e) => set('maxViolations', Math.max(0, Number(e.target.value)))} />
              </Field>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Delivery" icon={<Shuffle className="h-4 w-4" />} />
          <div className="space-y-1 p-3">
            <Toggle checked={exam.shuffleQuestions} onChange={(v) => set('shuffleQuestions', v)} label="Shuffle question order" description="Each student gets a different order." />
            <Toggle checked={exam.shuffleOptions} onChange={(v) => set('shuffleOptions', v)} label="Shuffle MCQ options" />
            <Toggle checked={exam.showLeaderboard} onChange={(v) => set('showLeaderboard', v)} label="Show live leaderboard" description="Students see the ranking (good for contests)." />
          </div>
        </Card>
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/90 backdrop-blur lg:left-[264px]">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:px-8">
          <div className="flex-1 text-sm">
            {error ? (
              <span className="flex items-center gap-2 font-medium text-rose-600"><AlertTriangle className="h-4 w-4 shrink-0" />{error}</span>
            ) : (
              <span className="text-slate-500">{exam.questions.length} questions · {totalPoints} points · {exam.durationMinutes} minutes</span>
            )}
          </div>
          <Button variant="secondary" onClick={() => save(false)} loading={saving === 'draft'} disabled={!!saving}>
            <Save className="h-4 w-4" /> Save{examId ? '' : ' as draft'}
          </Button>
          <Button onClick={() => save(true)} loading={saving === 'publish'} disabled={!!saving}>
            <Send className="h-4 w-4" /> Save & publish
          </Button>
        </div>
      </div>
    </div>
  );
}

function IconBtn({ children, onClick, title, danger }: { children: React.ReactNode; onClick: () => void; title: string; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} title={title}
      className={clsx('rounded-md p-1.5 text-slate-400', danger ? 'hover:bg-rose-50 hover:text-rose-600' : 'hover:bg-slate-100 hover:text-slate-700')}>
      {children}
    </button>
  );
}

function QuestionEditor({ q, onChange, langs }: { q: QuestionDraft; onChange: (p: Partial<QuestionDraft>) => void; langs: Lang[] }) {
  const [starterLang, setStarterLang] = useState(q.languages[0] ?? 'python');
  const langList: Lang[] = langs.length ? langs : Object.entries(LANGUAGE_LABELS).map(([id, label]) => ({ id, label, available: true }));

  function toggleCorrect(i: number) {
    if (q.allowMultiple) {
      const has = q.correctOptions.includes(i);
      onChange({ correctOptions: has ? q.correctOptions.filter((x) => x !== i) : [...q.correctOptions, i].sort((a, b) => a - b) });
    } else onChange({ correctOptions: [i] });
  }
  function removeOption(i: number) {
    onChange({
      options: q.options.filter((_, j) => j !== i),
      correctOptions: q.correctOptions.filter((x) => x !== i).map((x) => (x > i ? x - 1 : x)),
    });
  }
  const setTest = (i: number, patch: Partial<QuestionDraft['testCases'][number]>) =>
    onChange({ testCases: q.testCases.map((x, j) => (j === i ? { ...x, ...patch } : x)) });

  return (
    <div className="space-y-5 border-t border-slate-100 bg-slate-50/40 p-5">
      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        {q.type === 'CODE' ? (
          <Field label="Problem title">
            <Input value={q.title} onChange={(e) => onChange({ title: e.target.value })} placeholder="e.g. Two Sum" />
          </Field>
        ) : (
          <div className="hidden sm:block" />
        )}
        <Field label="Points">
          <Input type="number" min={0} step="0.5" value={q.points} onChange={(e) => onChange({ points: Number(e.target.value) })} />
        </Field>
      </div>
      <Field label={q.type === 'CODE' ? 'Problem statement' : 'Question'} hint={q.type === 'CODE' ? 'Describe the input and output format and the constraints.' : undefined}>
        <Textarea value={q.prompt} onChange={(e) => onChange({ prompt: e.target.value })} className={q.type === 'CODE' ? 'min-h-[180px]' : ''} placeholder="Type the question…" />
      </Field>

      {q.type === 'MCQ' && (
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="label mb-0">
              Options <span className="font-normal text-slate-400">· click the letter to mark the correct answer</span>
            </p>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                className="rounded"
                checked={q.allowMultiple}
                onChange={(e) => onChange({ allowMultiple: e.target.checked, correctOptions: e.target.checked ? q.correctOptions : q.correctOptions.slice(0, 1) })}
              />
              Multiple correct answers
            </label>
          </div>
          <div className="space-y-2">
            {q.options.map((opt, i) => {
              const correct = q.correctOptions.includes(i);
              return (
                <div key={i} className={clsx('flex items-center gap-2 rounded-xl border bg-white p-1.5 pl-2', correct ? 'border-emerald-300 ring-2 ring-emerald-100' : 'border-slate-200')}>
                  <button
                    type="button"
                    onClick={() => toggleCorrect(i)}
                    title="Mark as correct"
                    className={clsx('grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold transition', correct ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200')}
                  >
                    {correct ? '✓' : String.fromCharCode(65 + i)}
                  </button>
                  <input
                    value={opt}
                    onChange={(e) => onChange({ options: q.options.map((o, j) => (j === i ? e.target.value : o)) })}
                    placeholder={`Option ${String.fromCharCode(65 + i)}`}
                    className="flex-1 bg-transparent px-1 py-1.5 text-sm outline-none"
                  />
                  {q.options.length > 2 && (
                    <button type="button" onClick={() => removeOption(i)} className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {q.options.length < 10 && (
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => onChange({ options: [...q.options, ''] })}>
              <Plus className="h-3.5 w-3.5" /> Add option
            </Button>
          )}
        </div>
      )}

      {q.type === 'CODE' && (
        <>
          <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
            <Field label="Allowed languages">
              <div className="flex flex-wrap gap-2">
                {langList.map((l) => {
                  const on = q.languages.includes(l.id);
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => onChange({ languages: on ? q.languages.filter((x) => x !== l.id) : [...q.languages, l.id] })}
                      className={clsx(
                        'rounded-lg border px-3 py-1.5 text-xs font-semibold transition',
                        on ? 'border-violet-300 bg-violet-50 text-violet-700' : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50',
                      )}
                      title={l.available ? undefined : 'Not installed on the judge server'}
                    >
                      {l.label}
                      {!l.available && ' ⚠'}
                    </button>
                  );
                })}
              </div>
            </Field>
            <Field label="Time limit per test">
              <Select value={q.timeLimitMs} onChange={(e) => onChange({ timeLimitMs: Number(e.target.value) })}>
                {[1000, 2000, 3000, 5000, 10000].map((ms) => (
                  <option key={ms} value={ms}>{ms / 1000} second{ms > 1000 ? 's' : ''}</option>
                ))}
              </Select>
            </Field>
          </div>

          {q.languages.length > 0 && (
            <div>
              <p className="label">Starter code <span className="font-normal text-slate-400">(optional)</span></p>
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex gap-1 border-b border-slate-100 bg-slate-50 p-1">
                  {q.languages.map((l) => (
                    <button key={l} type="button" onClick={() => setStarterLang(l)}
                      className={clsx('rounded-md px-2.5 py-1 text-xs font-medium', starterLang === l ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500')}>
                      {LANGUAGE_LABELS[l] ?? l}
                      {q.starterCode[l] ? ' •' : ''}
                    </button>
                  ))}
                </div>
                <textarea
                  value={q.starterCode[starterLang] ?? ''}
                  spellCheck={false}
                  onChange={(e) => onChange({ starterCode: { ...q.starterCode, [starterLang]: e.target.value } })}
                  className="block min-h-[120px] w-full resize-y bg-ink-950 p-3 font-mono text-[13px] text-slate-100 outline-none"
                  placeholder="// code the student starts with"
                />
              </div>
            </div>
          )}

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="label mb-0">
                Test cases <span className="font-normal text-slate-400">· samples are shown to students, all tests decide the score</span>
              </p>
              <Badge tone="violet">
                {q.testCases.filter((t) => t.isSample).length} sample · {q.testCases.filter((t) => !t.isSample).length} hidden
              </Badge>
            </div>
            <div className="space-y-3">
              {q.testCases.map((t, i) => (
                <div key={i} className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Test #{i + 1}</span>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                        <input type="checkbox" className="rounded" checked={t.isSample} onChange={(e) => setTest(i, { isSample: e.target.checked })} />
                        Sample (visible)
                      </label>
                      <button type="button" onClick={() => onChange({ testCases: q.testCases.filter((_, j) => j !== i) })}
                        className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <textarea value={t.input} spellCheck={false} placeholder="Input (stdin)" onChange={(e) => setTest(i, { input: e.target.value })}
                      className="min-h-[72px] rounded-lg border border-slate-200 bg-slate-50 p-2 font-mono text-xs outline-none focus:border-brand-300" />
                    <textarea value={t.expectedOutput} spellCheck={false} placeholder="Expected output (stdout)" onChange={(e) => setTest(i, { expectedOutput: e.target.value })}
                      className="min-h-[72px] rounded-lg border border-slate-200 bg-slate-50 p-2 font-mono text-xs outline-none focus:border-brand-300" />
                  </div>
                </div>
              ))}
            </div>
            <Button variant="ghost" size="sm" className="mt-2"
              onClick={() => onChange({ testCases: [...q.testCases, { input: '', expectedOutput: '', isSample: false }] })}>
              <Plus className="h-3.5 w-3.5" /> Add test case
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
