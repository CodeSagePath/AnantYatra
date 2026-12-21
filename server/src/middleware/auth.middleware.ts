import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface AuthRequest extends Request {
  user?: { id: string; email: string; role: string };
}

export const authMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: No token provided' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { id: string; email: string; role: string };
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

const readCurrentRole = async (userId: string): Promise<string | undefined> => {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  return user?.role;
};

/** Use AFTER authMiddleware. Looks the role up on every call so demotions apply at once. */
export const requireAdmin = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ errorCode: 'unauthorized' });
  try {
    const role = await readCurrentRole(userId);
    if (role !== 'ADMIN') return res.status(403).json({ errorCode: 'admin_required' });
    return next();
  } catch {
    return res.status(500).json({ errorCode: 'role_check_failed' });
  }
};
