import type { Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { config } from '../config';
import { prisma } from '../lib/prisma';
import { HttpError } from '../lib/http';

export interface AuthUser {
  id: string;
  name: string;
  loginId: string;
  email: string | null;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

// Separate cookies per portal: a teacher and a student can be signed in on the same browser.
const COOKIE: Record<Role, string> = { TEACHER: 'qf_teacher', STUDENT: 'qf_student' };

export function issueSession(res: Response, user: { id: string; role: Role }) {
  const token = jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, {
    expiresIn: `${config.sessionHours}h`,
  });
  res.cookie(COOKIE[user.role], token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    path: '/',
    maxAge: config.sessionHours * 3600 * 1000,
  });
}

export function clearSession(res: Response, role: Role) {
  res.clearCookie(COOKIE[role], { path: '/' });
}

export async function readSession(req: Request, role: Role): Promise<AuthUser | null> {
  const token = req.cookies?.[COOKIE[role]];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.jwtSecret) as jwt.JwtPayload;
    if (payload.role !== role || typeof payload.sub !== 'string') return null;
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, name: true, loginId: true, email: true, role: true },
    });
    return user && user.role === role ? user : null;
  } catch {
    return null;
  }
}

export function requireAuth(role: Role): RequestHandler {
  return async (req, _res, next) => {
    const user = await readSession(req, role);
    if (!user) throw new HttpError(401, 'Please sign in.', 'UNAUTHENTICATED');
    req.user = user;
    next();
  };
}
