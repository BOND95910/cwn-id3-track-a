/**
 * build-stamp (DESIGN §7 ส่วนที่ 4 · every page footer):
 * STUDENT_TAG · AI_MODE · short commit · server time in UTC · (AI_MODE=gpu) Vast.ai instance id.
 * Server Component, rendered per request (connection()) so the time is the server's current time.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { connection } from 'next/server';

let cachedCommit: string | null = null;

function readGitHead(dir: string): string | null {
  try {
    const gitDir = path.join(dir, '.git');
    if (!existsSync(gitDir)) return null;
    const head = readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim();
    if (/^[0-9a-f]{7,40}$/i.test(head)) return head;
    const m = /^ref:\s*(.+)$/.exec(head);
    if (!m) return null;
    const refFile = path.join(gitDir, m[1]);
    if (existsSync(refFile)) return readFileSync(refFile, 'utf8').trim();
    const packed = path.join(gitDir, 'packed-refs');
    if (existsSync(packed)) {
      for (const line of readFileSync(packed, 'utf8').split('\n')) {
        const [sha, ref] = line.trim().split(' ');
        if (ref === m[1] && sha) return sha;
      }
    }
  } catch {
    /* not a git checkout */
  }
  return null;
}

/** Short commit: env GIT_COMMIT / COMMIT_SHA / SOURCE_COMMIT, else a BUILD_COMMIT file, else .git up the tree. */
export function shortCommit(): string {
  if (cachedCommit) return cachedCommit;
  const env = process.env;
  let sha = env.GIT_COMMIT || env.COMMIT_SHA || env.SOURCE_COMMIT || env.GIT_SHA || '';
  if (!sha) {
    try {
      const f = path.join(process.cwd(), 'BUILD_COMMIT');
      if (existsSync(f)) sha = readFileSync(f, 'utf8').trim();
    } catch {
      /* ignore */
    }
  }
  if (!sha) {
    let dir = process.cwd();
    for (let i = 0; i < 5 && !sha; i++) {
      sha = readGitHead(dir) ?? '';
      const up = path.dirname(dir);
      if (up === dir) break;
      dir = up;
    }
  }
  const clean = sha.trim().replace(/[^0-9a-zA-Z]/g, '');
  cachedCommit = clean ? clean.slice(0, 7) : 'nogit';
  return cachedCommit;
}

export default async function BuildStamp() {
  await connection();
  const tag = process.env.STUDENT_TAG || 'unset';
  const mode = (process.env.AI_MODE || 'mock').trim();
  const commit = shortCommit();
  const utc = new Date().toISOString();
  const vast = (process.env.VAST_INSTANCE_ID || '').trim();
  const gpu = mode === 'gpu';
  return (
    <footer
      data-testid="build-stamp"
      data-student-tag={tag}
      data-ai-mode={mode}
      data-commit={commit}
      data-server-utc={utc}
      data-vast-instance-id={gpu ? vast : ''}
      className="mt-8 border-t border-slate-300 bg-slate-50 px-4 py-2 font-mono text-xs text-slate-600"
    >
      STUDENT_TAG={tag} · AI_MODE={mode} · commit={commit} · server UTC {utc}
      {gpu ? ` · Vast.ai instance=${vast || 'unset'}` : ''}
    </footer>
  );
}
