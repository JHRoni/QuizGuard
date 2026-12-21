import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import type { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { HttpError } from '../lib/http';
import { config } from '../config';
import { clearSession, issueSession, readSession } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimits';

export const authRouter = Router();

const portalToRole = (portal: string): Role => {
  if (portal === 'teacher') return 'TEACHER';
  if (portal === 'student') return 'STUDENT';
  throw new HttpError(404, 'Unknown portal');
};

const publicUser = (u: { id: string; name: string; loginId: string; email: string | null; role: Role }) => ({
  id: u.id,
  name: u.name,
  loginId: u.loginId,
  email: u.email,
  role: u.role,
});

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(100),
  loginId: z
    .string()
    .trim()
    .min(2, 'ID is too short')
    .max(64)
    .regex(/^[A-Za-z0-9._@-]+$/, 'ID may only contain letters, numbers and . _ @ -'),
  email: z.union([z.string().trim().email('Invalid email').max(191), z.literal('')]).optional(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(200),
  signupCode: z.string().optional(),
});

authRouter.get('/config', (_req, res) => {
  res.json({ teacherSignupCodeRequired: !!config.teacherSignupCode });
});

authRouter.post('/:portal/register', authLimiter, async (req, res) => {
  const role = portalToRole(String(req.params.portal));
  const body = registerSchema.parse(req.body);
  if (role === 'TEACHER' && config.teacherSignupCode && body.signupCode !== config.teacherSignupCode) {
    throw new HttpError(403, 'Invalid teacher signup code. Ask your administrator for it.');
  }
  const loginId = body.loginId.toLowerCase();
  if (await prisma.user.findUnique({ where: { loginId } })) {
    throw new HttpError(409, 'That ID is already registered.');
  }
  const user = await prisma.user.create({
    data: {
      name: body.name,
      loginId,
      email: body.email || null,
      role,
      passwordHash: await bcrypt.hash(body.password, 10),
    },
  });
  issueSession(res, user);
  res.status(201).json({ user: publicUser(user) });
});

authRouter.post('/:portal/login', authLimiter, async (req, res) => {
  const role = portalToRole(String(req.params.portal));
  const body = z.object({ loginId: z.string().trim().min(1), password: z.string().min(1) }).parse(req.body);
  const user = await prisma.user.findUnique({ where: { loginId: body.loginId.toLowerCase() } });
  if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) {
    throw new HttpError(401, 'Wrong ID or password.');
  }
  if (user.role !== role) {
    const other = user.role === 'TEACHER' ? 'teacher' : 'student';
    throw new HttpError(403, `This is a ${other} account. Please sign in on the ${other} portal.`, 'WRONG_PORTAL');
  }
  issueSession(res, user);
  res.json({ user: publicUser(user) });
});

authRouter.post('/:portal/logout', (req, res) => {
  clearSession(res, portalToRole(String(req.params.portal)));
  res.json({ ok: true });
});

authRouter.get('/:portal/me', async (req, res) => {
  const user = await readSession(req, portalToRole(String(req.params.portal)));
  res.json({ user: user ? publicUser(user) : null });
});

authRouter.patch('/:portal/password', authLimiter, async (req, res) => {
  const me = await readSession(req, portalToRole(String(req.params.portal)));
  if (!me) throw new HttpError(401, 'Please sign in.');
  const body = z
    .object({ currentPassword: z.string().min(1), newPassword: z.string().min(8, 'New password must be at least 8 characters').max(200) })
    .parse(req.body);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: me.id } });
  if (!(await bcrypt.compare(body.currentPassword, user.passwordHash))) throw new HttpError(400, 'Current password is wrong.');
  await prisma.user.update({ where: { id: me.id }, data: { passwordHash: await bcrypt.hash(body.newPassword, 10) } });
  res.json({ ok: true });
});
