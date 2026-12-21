import { config } from '../../config';
import { HttpError } from '../../lib/http';
import { judge0Runner } from './judge0';
import { localRunner } from './local';
import type { CodeRunner } from './types';

export * from './types';

const disabled: CodeRunner = {
  name: 'disabled',
  async available() {
    return [];
  },
  async runBatch() {
    throw new HttpError(503, 'Code execution is turned off on this server.');
  },
};

export const runner: CodeRunner =
  config.runner === 'judge0' && config.judge0.url ? judge0Runner : config.runner === 'disabled' ? disabled : localRunner;
