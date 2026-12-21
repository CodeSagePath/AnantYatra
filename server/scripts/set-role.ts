import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const ROLES = new Set(['USER', 'ADMIN']);

const readArguments = (): { email: string; role: string } => {
  const [email = '', role = ''] = process.argv.slice(2);
  const cleanRole = role.trim().toUpperCase();
  if (!email.includes('@') || !ROLES.has(cleanRole)) {
    throw new Error('Usage: npm run role:set -- <email> <USER|ADMIN>');
  }
  return { email: email.trim(), role: cleanRole };
};

const setRole = async (): Promise<void> => {
  const { email, role } = readArguments();
  const prisma = new PrismaClient();
  try {
    const updated = await prisma.$executeRaw`UPDATE "User" SET "role" = ${role} WHERE LOWER("email") = LOWER(${email})`;
    if (updated === 0) throw new Error(`No user with email ${email}. Sign up in the app first.`);
    console.log(`${email} is now ${role}`);
  } finally {
    await prisma.$disconnect();
  }
};

await setRole();

