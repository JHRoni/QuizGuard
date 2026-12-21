/**
 * LOCAL runner: compiles and runs student code on THIS machine.
 * Fine for development and trusted LAN labs. For real exams use Judge0 (sandboxed),
 * because student code here can read files / use the network like any program.
 */
import { spawn } from 'child_process';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { config } from '../../config';
import type { CodeRunner, ExecResult, Language, RunBatchResult } from './types';

const MAX_OUTPUT = 256 * 1024;
const COMPILE_TIMEOUT = 20_000;
const exe = process.platform === 'win32' ? 'main.exe' : './main';

interface LangSpec {
  file: string;
  probe: [string, string[]];
  compile?: (dir: string) => [string, string[]];
  run: (dir: string) => [string, string[]];
}

const SPECS: Record<Language, LangSpec> = {
  python: {
    file: 'main.py',
    probe: [config.pythonCmd, ['--version']],
    run: () => [config.pythonCmd, ['main.py']],
  },
  javascript: {
    file: 'main.js',
    probe: [process.execPath, ['--version']],
    run: () => [process.execPath, ['main.js']],
  },
  c: {
    file: 'main.c',
    probe: ['gcc', ['--version']],
    compile: () => ['gcc', ['main.c', '-O2', '-std=c11', '-o', 'main', '-lm']],
    run: (dir) => [path.join(dir, exe), []],
  },
  cpp: {
    file: 'main.cpp',
    probe: ['g++', ['--version']],
    compile: () => ['g++', ['main.cpp', '-O2', '-std=c++14', '-o', 'main']],
    run: (dir) => [path.join(dir, exe), []],
  },
  java: {
    file: 'Main.java',
    probe: ['javac', ['-version']],
    compile: () => ['javac', ['Main.java']],
    run: () => ['java', ['-cp', '.', 'Main']],
  },
};

function exec(cmd: string, args: string[], opts: { cwd: string; input?: string; timeoutMs: number }): Promise<ExecResult> {
  return new Promise((resolve) => {
    const started = Date.now();
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let child;
    try {
      child = spawn(cmd, args, { cwd: opts.cwd, windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    } catch (e) {
      resolve({ stdout: '', stderr: String(e), exitCode: -1, timedOut: false, timeMs: 0 });
      return;
    }
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, opts.timeoutMs);
    child.stdout.on('data', (d: Buffer) => {
      if (stdout.length < MAX_OUTPUT) stdout += d.toString();
      else child.kill('SIGKILL');
    });
    child.stderr.on('data', (d: Buffer) => {
      if (stderr.length < MAX_OUTPUT) stderr += d.toString();
    });
    child.on('error', (e) => {
      stderr += String(e.message);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ stdout, stderr, exitCode: code, timedOut, timeMs: Date.now() - started });
    });
    child.stdin.on('error', () => {});
    child.stdin.end(opts.input ?? '');
  });
}

// Simple concurrency limit so a whole class pressing "Run" does not freeze the server.
const MAX_JOBS = Math.max(2, Math.min(os.cpus().length, 6));
let running = 0;
const queue: (() => void)[] = [];
async function withSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (running >= MAX_JOBS) await new Promise<void>((r) => queue.push(r));
  running++;
  try {
    return await fn();
  } finally {
    running--;
    queue.shift()?.();
  }
}

let availableCache: Language[] | null = null;

export const localRunner: CodeRunner = {
  name: 'local',

  async available() {
    if (availableCache) return availableCache;
    const result: Language[] = [];
    for (const [lang, spec] of Object.entries(SPECS) as [Language, LangSpec][]) {
      const r = await exec(spec.probe[0], spec.probe[1], { cwd: os.tmpdir(), timeoutMs: 5000 });
      if (r.exitCode === 0) result.push(lang);
    }
    availableCache = result;
    return result;
  },

  runBatch(language, code, inputs, timeLimitMs) {
    return withSlot(async (): Promise<RunBatchResult> => {
      const spec = SPECS[language];
      const dir = path.join(os.tmpdir(), 'quizforge-runs', crypto.randomUUID());
      await fs.mkdir(dir, { recursive: true });
      try {
        await fs.writeFile(path.join(dir, spec.file), code);
        if (spec.compile) {
          const [cmd, args] = spec.compile(dir);
          const c = await exec(cmd, args, { cwd: dir, timeoutMs: COMPILE_TIMEOUT });
          if (c.exitCode !== 0) {
            return { compileError: (c.stderr || c.stdout || 'Compilation failed').slice(0, 8000), results: [] };
          }
        }
        const results: ExecResult[] = [];
        for (const input of inputs) {
          const [cmd, args] = spec.run(dir);
          results.push(await exec(cmd, args, { cwd: dir, input, timeoutMs: timeLimitMs }));
        }
        return { results };
      } finally {
        fs.rm(dir, { recursive: true, force: true }).catch(() => {});
      }
    });
  },
};
