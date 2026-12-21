'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState } from 'react';
import { ClipboardPaste, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { api } from '@/lib/api';
import { fmtTime } from '@/lib/format';
import { Badge, Button, PageLoader } from '../ui';

const CodeEditor = dynamic(() => import('../CodeEditor'), { ssr: false, loading: () => <div className="h-full bg-ink-950" /> });

interface Snap { id: string; content: string; kind: 'edit' | 'paste'; createdAt: string }

/** Plays back how an answer was typed, snapshot by snapshot. Pastes are marked in red. */
export function CodeReplay({ attemptId, questionId, isCode, language }: { attemptId: string; questionId: string; isCode: boolean; language?: string | null }) {
  const [snaps, setSnaps] = useState<Snap[] | null>(null);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(4);

  useEffect(() => {
    api<Snap[]>(`/teacher/attempts/${attemptId}/timeline/${questionId}`).then((s) => {
      setSnaps(s);
      setI(0);
    });
  }, [attemptId, questionId]);

  useEffect(() => {
    if (!playing || !snaps) return;
    if (i >= snaps.length - 1) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setI((x) => x + 1), 1000 / speed);
    return () => clearTimeout(t);
  }, [playing, i, snaps, speed]);

  const chart = useMemo(() => {
    if (!snaps || snaps.length < 2) return null;
    const t0 = new Date(snaps[0].createdAt).getTime();
    const t1 = new Date(snaps[snaps.length - 1].createdAt).getTime() || t0 + 1;
    const maxLen = Math.max(1, ...snaps.map((s) => s.content.length));
    const pts = snaps.map((s) => ({
      x: ((new Date(s.createdAt).getTime() - t0) / Math.max(1, t1 - t0)) * 100,
      y: 100 - (s.content.length / maxLen) * 100,
      paste: s.kind === 'paste',
    }));
    return { pts, path: pts.map((p, k) => `${k ? 'L' : 'M'}${p.x},${p.y}`).join(' ') };
  }, [snaps]);

  if (!snaps) return <PageLoader label="Loading timeline…" />;
  if (snaps.length === 0) return <p className="py-10 text-center text-sm text-slate-500">No typing timeline was recorded for this answer.</p>;

  const cur = snaps[i];
  const prev = i > 0 ? snaps[i - 1].content.length : 0;
  const delta = cur.content.length - prev;
  const pastes = snaps.filter((s) => s.kind === 'paste').length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge tone="brand">{snaps.length} snapshots</Badge>
        <Badge tone={pastes ? 'red' : 'green'}>{pastes} paste(s)</Badge>
        <span className="ml-auto font-mono text-xs text-slate-500">{fmtTime(cur.createdAt)} · {cur.content.length} chars</span>
        <Badge tone={delta > 80 ? 'red' : delta < 0 ? 'amber' : 'gray'}>{delta >= 0 ? '+' : ''}{delta} chars</Badge>
        {cur.kind === 'paste' && <Badge tone="red"><ClipboardPaste className="h-3 w-3" /> pasted here</Badge>}
      </div>

      {chart && (
        <svg viewBox="-2 -6 104 112" preserveAspectRatio="none" className="h-20 w-full cursor-pointer rounded-xl bg-slate-50"
          onClick={(e) => {
            const r = (e.currentTarget as SVGElement).getBoundingClientRect();
            const x = ((e.clientX - r.left) / r.width) * 100;
            let best = 0;
            chart.pts.forEach((p, k) => { if (Math.abs(p.x - x) < Math.abs(chart.pts[best].x - x)) best = k; });
            setI(best);
          }}>
          <path d={chart.path} fill="none" stroke="#6366f1" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
          {chart.pts.map((p, k) => p.paste && <circle key={k} cx={p.x} cy={p.y} r="2.2" fill="#e11d48" />)}
          <line x1={chart.pts[i].x} x2={chart.pts[i].x} y1="-6" y2="106" stroke="#0f172a" strokeWidth="1" vectorEffect="non-scaling-stroke" strokeDasharray="3 3" />
        </svg>
      )}

      <div className="h-[380px] overflow-hidden rounded-xl border border-slate-800">
        {isCode ? (
          <CodeEditor value={cur.content} language={language ?? 'python'} readOnly height="380px" />
        ) : (
          <pre className="scrollbar-thin h-full overflow-auto whitespace-pre-wrap bg-white p-4 text-sm text-slate-800">{cur.content}</pre>
        )}
      </div>

      <div className="flex items-center gap-3">
        <Button size="sm" variant="secondary" onClick={() => setI(0)}><SkipBack className="h-4 w-4" /></Button>
        <Button size="sm" onClick={() => { if (i >= snaps.length - 1) setI(0); setPlaying(!playing); }}>
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {playing ? 'Pause' : 'Play'}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setI(snaps.length - 1)}><SkipForward className="h-4 w-4" /></Button>
        <input type="range" min={0} max={snaps.length - 1} value={i} onChange={(e) => { setPlaying(false); setI(Number(e.target.value)); }} className="flex-1 accent-brand-600" />
        <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="rounded-lg border border-slate-200 px-2 py-1 text-xs">
          {[1, 2, 4, 8, 16].map((s) => <option key={s} value={s}>{s}×</option>)}
        </select>
      </div>
    </div>
  );
}
