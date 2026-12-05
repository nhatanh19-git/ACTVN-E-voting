import { z } from 'zod';

export const listAuditLogsQuerySchema = z.object({
  electionId: z.string().uuid().optional(),
  eventType: z.string().trim().max(64).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export type ListAuditLogsQuery = z.infer<typeof listAuditLogsQuerySchema>;
