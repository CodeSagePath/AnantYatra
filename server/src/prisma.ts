import { PrismaClient } from '@prisma/client';

/** The single database client for the whole API process. */
export const prisma = new PrismaClient();

