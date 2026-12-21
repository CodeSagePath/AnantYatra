import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const RETENTION_DAYS = Number(process.env.CHECKIN_RETENTION_DAYS || 30);

const cutoffDate = (days: number): Date => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

const pruneOldCheckins = async (): Promise<void> => {
  const prisma = new PrismaClient();
  try {
    const { count } = await prisma.checkin.deleteMany({ where: { createdAt: { lt: cutoffDate(RETENTION_DAYS) } } });
    console.log(`pruned ${count} check-ins older than ${RETENTION_DAYS} days`);
  } finally {
    await prisma.$disconnect();
  }
};

await pruneOldCheckins();

