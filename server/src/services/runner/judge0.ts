/** Judge0 runner: sends code to a Judge0 server, which runs it inside a sandbox. */
import { config } from '../../config';
import type { CodeRunner, ExecResult, Language } from './types';

// Judge0 CE language ids
const LANGUAGE_IDS: Record<Language, number> = {
  python: 71,
  cpp: 54,
  c: 50,
  java: 62,
  javascript: 63,
};

const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64');
const unb64 = (s?: string | null) => (s ? Buffer.from(s, 'base64').toString('utf8') : '');

async function submit(language: Language, code: string, input: string, timeLimitMs: number) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (config.judge0.key) headers[config.judge0.keyHeader] = config.judge0.key;
  const res = await fetch(`${config.judge0.url.replace(/\/$/, '')}/submissions?base64_encoded=true&wait=true`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      source_code: b64(code),
      language_id: LANGUAGE_IDS[language],
      stdin: b64(input),
      cpu_time_limit: Math.max(0.5, timeLimitMs / 1000),
      wall_time_limit: Math.max(1, (timeLimitMs / 1000) * 3),
    }),
  });
  if (!res.ok) throw new Error(`Judge0 error ${res.status}`);
  return (await res.json()) as {
    stdout?: string;
    stderr?: string;
    compile_output?: string;
    time?: string;
    status: { id: number; description: string };
  };
}

export const judge0Runner: CodeRunner = {
  name: 'judge0',

  async available() {
    return Object.keys(LANGUAGE_IDS) as Language[];
  },

  async runBatch(language, code, inputs, timeLimitMs) {
    const results: ExecResult[] = [];
    for (const input of inputs) {
      const r = await submit(language, code, input, timeLimitMs);
      if (r.status.id === 6) return { compileError: unb64(r.compile_output) || 'Compilation failed', results: [] };
      const timedOut = r.status.id === 5;
      const runtimeError = r.status.id >= 7;
      results.push({
        stdout: unb64(r.stdout),
        stderr: unb64(r.stderr) || (runtimeError ? r.status.description : ''),
        exitCode: runtimeError ? 1 : 0,
        timedOut,
        timeMs: Math.round(Number(r.time ?? 0) * 1000),
      });
    }
    return { results };
  },
};
