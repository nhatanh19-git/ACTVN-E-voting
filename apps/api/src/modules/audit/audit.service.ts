import { sha256Hex } from '../../core/crypto.js';
import type { AuditLogRecord, AuditRepository } from './audit.repository.js';
import type { ListAuditLogsQuery } from './audit.validation.js';

const FORBIDDEN_PAYLOAD_KEYS = new Set([
  'password',
  'passwordhash',
  'token',
  'blindedmessage',
  'choices',
  'selections',
  'candidateid',
  'ciphertext',
  'ip',
  'ipaddress',
]);

function scrubPayload(
  raw: Record<string, unknown>,
): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (FORBIDDEN_PAYLOAD_KEYS.has(key.toLowerCase())) {
      continue;
    }
    clean[key] = value;
  }
  return clean;
}

export function computeAuditRecordHash(input: {
  electionId: string | null;
  actorUserId: string | null;
  eventType: string;
  targetType: string | null;
  targetId: string | null;
  payload: Record<string, unknown>;
  prevHash: string;
}): string {
  const canonical = JSON.stringify({
    electionId: input.electionId,
    actorUserId: input.actorUserId,
    eventType: input.eventType,
    targetType: input.targetType,
    targetId: input.targetId,
    payload: input.payload,
    prevHash: input.prevHash,
  });
  return sha256Hex(canonical);
}

export class AuditService {
  constructor(private readonly repo: AuditRepository) {}

  async logEvent(input: {
    electionId?: string | null;
    actorUserId?: string | null;
    eventType: string;
    targetType?: string | null;
    targetId?: string | null;
    payload?: Record<string, unknown>;
  }): Promise<AuditLogRecord> {
    const cleanPayload = scrubPayload(input.payload ?? {});

    return this.repo.appendWithHashChain((prevHash) => {
      const base = {
        electionId: input.electionId ?? null,
        actorUserId: input.actorUserId ?? null,
        eventType: input.eventType,
        targetType: input.targetType ?? null,
        targetId: input.targetId ?? null,
        payload: cleanPayload,
        prevHash,
      };
      return {
        ...base,
        recordHash: computeAuditRecordHash(base),
      };
    });
  }

  async listLogs(query: ListAuditLogsQuery): Promise<AuditLogRecord[]> {
    return this.repo.list(query);
  }

  async verifyIntegrity(): Promise<{
    valid: boolean;
    checkedCount: number;
    brokenAtSeq?: string;
  }> {
    const records = await this.repo.listAllOrderedAsc();
    let expectedPrevHash = '0'.repeat(64);

    for (const rec of records) {
      if (rec.prevHash !== expectedPrevHash) {
        return {
          valid: false,
          checkedCount: records.length,
          brokenAtSeq: rec.seq.toString(),
        };
      }

      const recomputed = computeAuditRecordHash({
        electionId: rec.electionId,
        actorUserId: rec.actorUserId,
        eventType: rec.eventType,
        targetType: rec.targetType,
        targetId: rec.targetId,
        payload: rec.payload,
        prevHash: rec.prevHash,
      });

      if (rec.recordHash !== recomputed) {
        return {
          valid: false,
          checkedCount: records.length,
          brokenAtSeq: rec.seq.toString(),
        };
      }

      expectedPrevHash = rec.recordHash;
    }

    return { valid: true, checkedCount: records.length };
  }
}
