import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import { ConflictError } from '../../core/errors.js';

const FORMAT = Buffer.from('ACTVN1');

function electionKey(electionId: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new ConflictError('Khóa lưu trữ phiếu chưa được cấu hình.');
  return createHmac('sha256', secret).update(`actvn-ballot-storage:${electionId}`).digest();
}

export function sealBallot(payload: Buffer, electionId: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', electionKey(electionId), iv);
  const body = Buffer.concat([cipher.update(payload), cipher.final()]);
  return Buffer.concat([FORMAT, iv, cipher.getAuthTag(), body]);
}

export function readBallot(payload: Uint8Array, electionId: string) {
  const bytes = Buffer.from(payload);
  // Dữ liệu demo cũ được lưu dưới dạng JSON UTF-8.
  if (!bytes.subarray(0, FORMAT.length).equals(FORMAT)) return bytes;
  const ivStart = FORMAT.length;
  const tagStart = ivStart + 12;
  const bodyStart = tagStart + 16;
  try {
    const decipher = createDecipheriv('aes-256-gcm', electionKey(electionId), bytes.subarray(ivStart, tagStart));
    decipher.setAuthTag(bytes.subarray(tagStart, bodyStart));
    return Buffer.concat([decipher.update(bytes.subarray(bodyStart)), decipher.final()]);
  } catch {
    throw new ConflictError('Không đọc được phiếu đã lưu. Kiểm tra khóa SESSION_SECRET trước khi kiểm đếm.');
  }
}
