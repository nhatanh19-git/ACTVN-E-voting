import { createDecipheriv, scryptSync } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const [source, destination] = process.argv.slice(2);
const password = process.env.BACKUP_ENCRYPTION_KEY;
if (!source || !destination || !password) {
  throw new Error('Cần BACKUP_ENCRYPTION_KEY và hai đường dẫn: tệp .dump.enc, tệp .dump.');
}

const bytes = await readFile(source);
const magic = Buffer.from('ACTVNBACKUP1');
if (!bytes.subarray(0, magic.length).equals(magic) || bytes.length <= magic.length + 44) {
  throw new Error('Định dạng tệp sao lưu không hợp lệ.');
}

const salt = bytes.subarray(magic.length, magic.length + 16);
const iv = bytes.subarray(magic.length + 16, magic.length + 28);
const tag = bytes.subarray(magic.length + 28, magic.length + 44);
const decipher = createDecipheriv('aes-256-gcm', scryptSync(password, salt, 32), iv);
decipher.setAuthTag(tag);
const plaintext = Buffer.concat([decipher.update(bytes.subarray(magic.length + 44)), decipher.final()]);
await writeFile(destination, plaintext, { flag: 'wx', mode: 0o600 });
console.log('Đã giải mã bản sao lưu.');
