import { randomUUID, randomBytes, createCipheriv, scryptSync } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { promisify } from 'node:util';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../core/db.js';
import { csrfProtection } from '../../core/csrf.js';
import { ConflictError, NotFoundError } from '../../core/errors.js';
import { readSystemSettings } from '../../core/systemSettings.js';
import { validateBody } from '../../core/validate.js';
import { requireRole } from '../access/access.routes.js';
import { requireAuth } from '../auth/auth.routes.js';
import { auditService } from '../audit/audit.routes.js';
import type { AuthenticatedRequest } from '../auth/auth.controller.js';

const settingsSchema = z.object({
  sessionTimeoutMinutes: z.number().int().min(5).max(120),
  timeBucketMinutes: z.number().int().min(5).max(60),
  maxConcurrentSessions: z.number().int().min(100).max(5000),
});
const filenamePattern = /^actvn-\d{8}T\d{6}Z-[a-f0-9]{8}\.dump\.enc$/;
const dump = promisify(execFile);
let backupRunning = false;

function backupDirectory() {
  return resolve(process.env.BACKUP_DIR ?? '../../backups');
}

async function backupInfo(id: string) {
  const info = await stat(join(backupDirectory(), id));
  return { id, createdAt: info.mtime, sizeLabel: `${Math.ceil(info.size / 1024)} KiB` };
}

export const settingsRouter = Router();
settingsRouter.use(requireAuth, requireRole(['SYSTEM_ADMIN']));

settingsRouter.get('/', async (_req, res, next) => {
  try {
    res.json({ data: await readSystemSettings() });
  } catch (error) { next(error); }
});

settingsRouter.put('/', csrfProtection, validateBody(settingsSchema), async (req, res, next) => {
  try {
    const settings = settingsSchema.parse(req.body);
    res.json({ data: await prisma.systemSettings.upsert({
      where: { id: 1 }, create: { id: 1, ...settings }, update: settings,
    }) });
  } catch (error) { next(error); }
});

settingsRouter.get('/backups', async (_req, res, next) => {
  try {
    await mkdir(backupDirectory(), { recursive: true });
    const files = await readdir(backupDirectory());
    const data = await Promise.all(files.filter((id) => filenamePattern.test(id)).sort().reverse().map(backupInfo));
    res.json({ data });
  } catch (error) { next(error); }
});

settingsRouter.get('/backups/:id', async (req, res, next) => {
  try {
    if (!filenamePattern.test(req.params.id)) throw new NotFoundError('Không tìm thấy bản sao lưu.');
    const contents = await readFile(join(backupDirectory(), req.params.id)).catch(() => {
      throw new NotFoundError('Không tìm thấy bản sao lưu.');
    });
    res.attachment(req.params.id).send(contents);
  } catch (error) { next(error); }
});

settingsRouter.post('/backups', csrfProtection, async (req: AuthenticatedRequest, res, next) => {
  if (backupRunning) return next(new ConflictError('Một bản sao lưu đang được tạo.'));
  backupRunning = true;
  try {
    const password = process.env.BACKUP_ENCRYPTION_KEY;
    const database = process.env.DATABASE_URL;
    if (!password || password.length < 16 || !database) {
      throw new ConflictError('Cần cấu hình BACKUP_ENCRYPTION_KEY tối thiểu 16 ký tự và DATABASE_URL.');
    }
    const url = new URL(database);
    const env = {
      ...process.env,
      PGHOST: url.hostname, PGPORT: url.port || '5432',
      PGUSER: decodeURIComponent(url.username), PGPASSWORD: decodeURIComponent(url.password),
      PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
      PGSSLMODE: url.searchParams.get('sslmode') ?? 'prefer',
      DATABASE_URL: '',
    };
    const output = await dump(process.env.PG_DUMP_PATH ?? 'pg_dump',
      ['--format=custom', '--no-owner', '--no-privileges', '--no-password'],
      { env, encoding: 'buffer', maxBuffer: 64 * 1024 * 1024, timeout: 60_000, windowsHide: true },
    ).catch(() => {
      throw new ConflictError('pg_dump không tạo được bản sao lưu. Kiểm tra kết nối PostgreSQL và phiên bản pg_dump.');
    });
    const salt = randomBytes(16);
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', scryptSync(password, salt, 32), iv);
    const encrypted = Buffer.concat([cipher.update(output.stdout), cipher.final()]);
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);
    const id = `actvn-${stamp}Z-${randomUUID().slice(0, 8)}.dump.enc`;
    await mkdir(backupDirectory(), { recursive: true });
    const temporary = join(backupDirectory(), id + '.partial');
    try {
      await writeFile(temporary, Buffer.concat([
        Buffer.from('ACTVNBACKUP1'), salt, iv, cipher.getAuthTag(), encrypted,
      ]), { flag: 'wx', mode: 0o600 });
      await rename(temporary, join(backupDirectory(), id));
    } finally {
      await rm(temporary, { force: true });
    }
    await auditService.logEvent({
      actorUserId: req.authUser!.id, eventType: 'BACKUP_DONE', targetType: 'BACKUP', targetId: id,
    });
    res.status(201).json({ data: await backupInfo(id) });
  } catch (error) { next(error); }
  finally { backupRunning = false; }
});

