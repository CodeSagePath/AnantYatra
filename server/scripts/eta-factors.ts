import { PrismaClient } from '@prisma/client';
import { suggestFactors } from '../src/services/eta.service.js';

const prisma = new PrismaClient();
const rows = await prisma.tripFeedback.findMany({ select: { costing: true, predictedMinutes: true, actualMinutes: true } });
const suggested = suggestFactors(rows);
console.log(`Answers: ${rows.length}`);
console.table(suggested);
console.log('Paste into server/.env (review first):');
console.log(`ETA_FACTORS=${JSON.stringify(Object.fromEntries(Object.entries(suggested).map(([mode, s]) => [mode, s.factor])))}`);
await prisma.$disconnect();

