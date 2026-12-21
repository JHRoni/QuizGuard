'use client';

import clsx from 'clsx';
import { Check } from 'lucide-react';
import type { ExamQuestion } from './types';

function parse(value?: string): number[] {
  try {
    const v = JSON.parse(value ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function McqView({ q, value, onChange }: { q: ExamQuestion; value?: string; onChange: (v: string) => void }) {
  const chosen = parse(value);
  function pick(i: number) {
    const next = q.allowMultiple ? (chosen.includes(i) ? chosen.filter((x) => x !== i) : [...chosen, i]) : [i];
    onChange(JSON.stringify(next.sort((a, b) => a - b)));
  }
  return (
    <div>
      <p className="prose-q text-lg font-medium text-slate-900">{q.prompt}</p>
      <div className="mt-6 space-y-3">
        {q.options.map((o, k) => {
          const on = chosen.includes(o.index);
          return (
            <button key={o.index} onClick={() => pick(o.index)}
              className={clsx('flex w-full items-center gap-4 rounded-2xl border-2 bg-white px-5 py-4 text-left transition',
                on ? 'border-brand-500 bg-brand-50/50 shadow-glow' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50')}>
              <span className={clsx('grid h-8 w-8 shrink-0 place-items-center text-sm font-bold transition',
                q.allowMultiple ? 'rounded-lg' : 'rounded-full',
                on ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500')}>
                {on ? <Check className="h-4 w-4" /> : String.fromCharCode(65 + k)}
              </span>
              <span className="text-[15px] text-slate-800">{o.text}</span>
            </button>
          );
        })}
      </div>
      {chosen.length > 0 && (
        <button onClick={() => onChange('[]')} className="mt-4 text-sm text-slate-400 hover:text-slate-600">Clear selection</button>
      )}
    </div>
  );
}

export function WrittenView({ q, value, onChange, onPaste }: { q: ExamQuestion; value: string; onChange: (v: string) => void; onPaste: (length: number) => void }) {
  const words = value.trim() ? value.trim().split(/\s+/).length : 0;
  return (
    <div>
      <p className="prose-q text-lg font-medium text-slate-900">{q.prompt}</p>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onPaste={(e) => onPaste(e.clipboardData.getData('text').length)}
        spellCheck={false}
        autoComplete="off"
        placeholder="Write your answer here…"
        className="mt-6 block min-h-[340px] w-full select-text rounded-2xl border-2 border-slate-200 bg-white p-5 text-[15px] leading-relaxed text-slate-800 shadow-sm outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
        style={{ userSelect: 'text' }}
      />
      <p className="mt-2 text-right text-xs text-slate-400">{words} words · {value.length} characters</p>
    </div>
  );
}
