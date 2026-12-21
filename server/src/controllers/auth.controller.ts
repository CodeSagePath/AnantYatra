import { Request, Response } from 'express';
import { PrismaClient, User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { sendError } from '../utils/api-error.js';

const prisma = new PrismaClient();

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const normaliseEmail = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const email = value.trim().toLowerCase();
  return EMAIL_PATTERN.test(email) && email.length <= 254 ? email : undefined;
};

const isAcceptablePassword = (value: unknown): value is string =>
  typeof value === 'string' && value.length >= 8 && value.length <= 128;

const findUserByEmail = async (email: string): Promise<User | null> => {
  const cleanEmail = email.trim();
  const users = await prisma.$queryRaw<User[]>`SELECT * FROM "User" WHERE LOWER("email") = LOWER(${cleanEmail}) LIMIT 1`;
  return users[0] || null;
};

export const register = async (req: Request, res: Response) => {
  try {
    const cleanEmail = normaliseEmail(req.body?.email);
    const password = req.body?.password;
    if (!cleanEmail) return sendError(res, 400, 'invalid_email');
    if (!isAcceptablePassword(password)) return sendError(res, 400, 'weak_password');

    const existingUser = await findUserByEmail(cleanEmail);
    if (existingUser) {
      return sendError(res, 409, 'email_taken');
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Admins are promoted only from the server shell (npm run role:set), never at sign-up.
    const user = await prisma.user.create({
      data: { email: cleanEmail, password: hashedPassword, role: 'USER' },
    });

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET!, {
      expiresIn: '7d',
    });

    res.status(201).json({ token, user: { id: user.id, email: user.email, role: user.role } });
  } catch (error) {
    console.error('register failed', error);
    return sendError(res, 500, 'internal_error');
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const cleanEmail = normaliseEmail(req.body?.email);
    const password = req.body?.password;
    if (!cleanEmail || typeof password !== 'string') return sendError(res, 401, 'invalid_credentials');

    const user = await findUserByEmail(cleanEmail);
    if (!user) {
      return sendError(res, 401, 'invalid_credentials');
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return sendError(res, 401, 'invalid_credentials');
    }

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET!, {
      expiresIn: '7d',
    });

    res.json({ token, user: { id: user.id, email: user.email, role: user.role } });
  } catch (error) {
    console.error('login failed', error);
    return sendError(res, 500, 'internal_error');
  }
};
