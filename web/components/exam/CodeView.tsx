'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { CheckCircle2, ChevronDown, Clock, Loader2, Play, Send, Terminal, XCircle } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { fmtScore, fmtTime, LANGUAGE_LABELS, VERDICT_LABELS } from '@/lib/format';
import { Button } from '../ui';
import { VerdictBadge } from '../status';
import type { ExamQuestion } from './types';

const CodeEditor = dynamic(() => import('../CodeEditor'), { ssr: false, loading: () => <div className="h-full bg-[#1a1b26]" /> });

interface Props {
  q: ExamQuestion;
  index: number;
  attemptId: string;
  headers: () => Record<string, string>;
  answer?: { value: string; language?: string };
  initialSubmissions: any[];
  onChange: (value: string, language: string) => void;
  onPaste: (length: number) => void;
  onError: (e: unknown) => void;
  onStatus: (s: any) => void;
}

type Output =
  | { kind: 'samples'; result: any }
  | { kind: 'custom'; result: any }
  | { kind: 'judge'; result: any }
  | { kind: 'error'; message: string };

export function CodeView({ q, index, attemptId, headers, answer, initialSubmissions, onChange, onPaste, onError }: Props) {
  const language = answer?.language && q.languages.includes(answer.language) ? answer.language : q.languages[0];
  const code = answer?.value ?? q.starterCode[language] ?? '';
  const [busy, setBusy] = useState<null | 'run' | 'judge'>(null);
  const [output, setOutput] = useState<Output | null>(null);
  const [tab, setTab] = useState<'samples' | 'custom'>('samples');
  const [customInput, setCustomInput] = useState(q.samples[0]?.input ?? '');
  const [history, setHistory] = useState<any[]>(initialSubmissions);
  const [consoleOpen, setConsoleOpen] = useState(true);

  // remember the language even before the first keystroke
  useEffect(() => {
    if (!answer) onChange(code, language);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function switchLanguage(l: string) {
    const isStarter = !code.trim() || Object.values(q.starterCode).includes(code);
    onChange(isStarter ? q.starterCode[l] ?? '' : code, l);
  }

  async function run() {
    setBusy('run');
    setConsoleOpen(true);
    try {
      const body = { questionId: q.id, language, code, ...(tab === 'custom' ? { customInput } : {}) };
      const r = await api(`/student/attempts/${attemptId}/run`, { method: 'POST', body, headers: headers() });
      setOutput({ kind: tab, result: r });
    } catch (e) {
      setOutput({ kind: 'error', message: e instanceof ApiError ? e.message : 'Run failed' });
      onError(e);
    } finally {
      setBusy(null);
    }
  }

  async function judge() {
    setBusy('judge');
    setConsoleOpen(true);
    try {
      const r = await api(`/student/attempts/${attemptId}/judge`, { method: 'POST', body: { questionId: q.id, language, code }, headers: headers() });
      setOutput({ kind: 'judge', result: r });
      setHistory((h) => [{ ...r, language }, ...h]);
    } catch (e) {
      setOutput({ kind: 'error', message: e instanceof ApiError ? e.message : 'Submit failed' });
      onError(e);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid h-full min-h-0 lg:grid-cols-[minmax(320px,2fr)_3fr]">
      {/* problem */}
      <section className="scrollbar-thin min-h-0 overflow-y-auto border-r border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-sm font-bold text-white">Q{index + 1}</span>
          <span className="text-sm text-slate-500">{fmtScore(q.points)} points · {q.timeLimitMs / 1000}s per test</span>
        </div>
        {q.title && <h2 className="mt-4 text-xl font-bold text-slate-900">{q.title}</h2>}
        <p className="prose-q mt-3 text-[15px] text-slate-700">{q.prompt}</p>
        {q.samples.map((s, i) => (
          <div key={i} className="mt-5">
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">Sample {i + 1}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-[11px] text-slate-400">Input</p>
                <pre className="min-h-[44px] rounded-lg bg-slate-100 p-3 font-mono text-xs text-slate-800">{s.input}</pre>
              </div>
              <div>
                <p className="mb-1 text-[11px] text-slate-400">Output</p>
                <pre className="min-h-[44px] rounded-lg bg-slate-100 p-3 font-mono text-xs text-slate-800">{s.expectedOutput}</pre>
              </div>
            </div>
          </div>
        ))}
        {history.length > 0 && (
          <div className="mt-6">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Your submissions</p>
            <ul className="space-y-1.5">
              {history.map((h, i) => (
                <li key={i} className="flex items-center gap-2 text-xs">
                  <VerdictBadge verdict={h.verdict} passed={h.passed} total={h.total} />
                  <span className="text-slate-400">{LANGUAGE_LABELS[h.language]}</span>
                  <span className="ml-auto font-mono text-slate-400">{fmtTime(h.createdAt)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* editor + console */}
      <section className="flex min-h-0 flex-col bg-[#1a1b26]">
        <div className="flex items-center gap-2 border-b border-white/5 px-3 py-2">
          <select value={language} onChange={(e) => switchLanguage(e.target.value)}
            className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 outline-none">
            {q.languages.map((l) => <option key={l} value={l} className="text-slate-900">{LANGUAGE_LABELS[l] ?? l}</option>)}
          </select>
          <div className="flex-1" />
          <Button size="sm" variant="dark" onClick={run} loading={busy === 'run'} disabled={!!busy}><Play className="h-3.5 w-3.5" /> Run</Button>
          <Button size="sm" variant="success" onClick={judge} loading={busy === 'judge'} disabled={!!busy}><Send className="h-3.5 w-3.5" /> Submit</Button>
        </div>
        <div className="min-h-0 flex-1 select-text" style={{ userSelect: 'text' }}>
          <CodeEditor value={code} language={language} onChange={(v) => onChange(v, language)} onPaste={onPaste} height="100%" />
        </div>
        <div className={clsx('flex shrink-0 flex-col border-t border-white/10 bg-ink-950 text-slate-200', consoleOpen ? 'h-[38%]' : 'h-10')}>
          <div className="flex items-center gap-1 px-2 py-1.5">
            <Terminal className="ml-1 h-4 w-4 text-slate-500" />
            {(['samples', 'custom'] as const).map((t) => (
              <button key={t} onClick={() => { setTab(t); setConsoleOpen(true); }}
                className={clsx('rounded-md px-2.5 py-1 text-xs font-medium', tab === t ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white')}>
                {t === 'samples' ? 'Sample tests' : 'Custom input'}
              </button>
            ))}
            <button onClick={() => setConsoleOpen(!consoleOpen)} className="ml-auto rounded p-1 text-slate-500 hover:text-white">
              <ChevronDown className={clsx('h-4 w-4 transition', !consoleOpen && 'rotate-180')} />
            </button>
          </div>
          {consoleOpen && (
            <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-4 pb-4 font-mono text-xs">
              {tab === 'custom' && (
                <textarea value={customInput} onChange={(e) => setCustomInput(e.target.value)} placeholder="Type input for your program, then press Run"
                  className="mb-3 h-20 w-full select-text resize-none rounded-lg border border-white/10 bg-white/5 p-2 text-slate-200 outline-none" style={{ userSelect: 'text' }} />
              )}
              {busy && <p className="flex items-center gap-2 text-slate-400"><Loader2 className="h-3.5 w-3.5 animate-spin" /> {busy === 'run' ? 'Running…' : 'Judging against all test cases…'}</p>}
              {!busy && !output && <p className="text-slate-500">Run your code to see the output. Submit to be judged on all test cases.</p>}
              {!busy && output && <ConsoleOutput output={output} />}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function ConsoleOutput({ output }: { output: Output }) {
  if (output.kind === 'error') return <p className="text-rose-400">{output.message}</p>;
  const r = output.result;
  if (r.compileError) {
    return (
      <div>
        <p className="mb-2 font-sans text-sm font-semibold text-rose-400">Compilation error</p>
        <pre className="whitespace-pre-wrap text-rose-300/90">{r.compileError}</pre>
      </div>
    );
  }
  if (output.kind === 'custom') {
    return (
      <div className="space-y-2">
        <p className="flex items-center gap-2 font-sans text-xs text-slate-400"><Clock className="h-3.5 w-3.5" /> {r.timeMs} ms {r.timedOut && <span className="text-amber-400">· time limit exceeded</span>}</p>
        <pre className="whitespace-pre-wrap text-slate-100">{r.stdout || <span className="text-slate-500">(no output)</span>}</pre>
        {r.stderr && <pre className="whitespace-pre-wrap text-rose-300">{r.stderr}</pre>}
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 font-sans">
        {r.verdict === 'ACCEPTED' ? <CheckCircle2 className="h-5 w-5 text-emerald-400" /> : <XCircle className="h-5 w-5 text-rose-400" />}
        <span className={clsx('text-sm font-semibold', r.verdict === 'ACCEPTED' ? 'text-emerald-400' : 'text-rose-400')}>{VERDICT_LABELS[r.verdict] ?? r.verdict}</span>
        <span className="text-xs text-slate-400">{r.passed}/{r.total} tests passed{output.kind === 'judge' && ` · ${fmtScore(r.score)} points`}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {r.tests.map((t: any, i: number) => (
          <span key={i} title={`${VERDICT_LABELS[t.verdict]} · ${t.timeMs} ms`}
            className={clsx('rounded-md px-2 py-1 font-sans text-[11px] font-semibold', t.verdict === 'ACCEPTED' ? 'bg-emerald-500/15 text-emerald-300' : t.verdict === 'TIME_LIMIT' ? 'bg-amber-500/15 text-amber-300' : 'bg-rose-500/15 text-rose-300')}>
            {t.sample ? 'Sample' : 'Test'} {i + 1}
          </span>
        ))}
      </div>
      {r.tests.filter((t: any) => t.sample && t.verdict !== 'ACCEPTED').slice(0, 2).map((t: any, i: number) => (
        <div key={i} className="grid gap-2 rounded-lg bg-white/5 p-3 sm:grid-cols-3">
          <div><p className="mb-1 font-sans text-[10px] uppercase text-slate-500">Input</p><pre className="whitespace-pre-wrap">{t.input}</pre></div>
          <div><p className="mb-1 font-sans text-[10px] uppercase text-slate-500">Expected</p><pre className="whitespace-pre-wrap text-emerald-300">{t.expected}</pre></div>
          <div><p className="mb-1 font-sans text-[10px] uppercase text-slate-500">Your output</p><pre className="whitespace-pre-wrap text-rose-300">{t.output || '(none)'}</pre>{t.stderr && <pre className="mt-1 whitespace-pre-wrap text-rose-400/80">{t.stderr}</pre>}</div>
        </div>
      ))}
      {output.kind === 'judge' && r.verdict !== 'ACCEPTED' && <p className="font-sans text-xs text-slate-500">Hidden test details are not shown. Check edge cases.</p>}
    </div>
  );
}
