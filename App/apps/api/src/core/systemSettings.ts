import { prisma } from './db.js';

export async function readSystemSettings() {
  const data = await prisma.systemSettings.findUnique({ where: { id: 1 } });
  return data ?? { sessionTimeoutMinutes: 15, timeBucketMinutes: 15, maxConcurrentSessions: 500 };
}
