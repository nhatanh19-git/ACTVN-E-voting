import { PrismaClient } from '@prisma/client';

/**
 * PrismaClient cho API Server (chạy bằng DB role app_core).
 * Theo kiến trúc tách schema, role này không có quyền truy cập ballotbox.
 */
export const prisma = new PrismaClient();
