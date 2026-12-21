import 'dotenv/config';

const isProd = process.env.NODE_ENV === 'production';

function jwtSecret(): string {
  const s = process.env.JWT_SECRET;
  if (s && s.length >= 16) return s;
  if (isProd) throw new Error('JWT_SECRET must be set (at least 16 characters) in production.');
  console.warn('[config] JWT_SECRET is missing or short: using an insecure development secret.');
  return 'dev-only-insecure-secret-change-me';
}

export const config = {
  isProd,
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: jwtSecret(),
  sessionHours: 12,
  teacherSignupCode: process.env.TEACHER_SIGNUP_CODE ?? '',
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:3000',
  runner: (process.env.CODE_RUNNER ?? 'local') as 'local' | 'judge0' | 'disabled',
  pythonCmd: process.env.PYTHON_CMD ?? (process.platform === 'win32' ? 'python' : 'python3'),
  judge0: {
    url: process.env.JUDGE0_URL ?? '',
    key: process.env.JUDGE0_KEY ?? '',
    keyHeader: process.env.JUDGE0_KEY_HEADER ?? 'X-Auth-Token',
  },
};
