/** Upload storage on the shared volume (UPLOAD_DIR, default /data/uploads). */
import { promises as fs } from 'node:fs';
import path from 'node:path';

export function uploadDir(): string {
  return path.resolve(process.env.UPLOAD_DIR || '/data/uploads');
}

/** Delete everything inside UPLOAD_DIR but keep the directory (test reset). */
export async function clearUploads(): Promise<void> {
  const dir = uploadDir();
  let entries: string[] = [];
  try {
    entries = await fs.readdir(dir);
  } catch {
    return;
  }
  await Promise.all(entries.map((e) => fs.rm(path.join(dir, e), { recursive: true, force: true })));
}

/** File name as typed by the user, without any directory part (DESIGN §7 ส่วนที่ 3). */
export function cleanFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  // drop control characters; keep the visible name for data-item
  const s = base.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return (s || 'image').slice(0, 255);
}
