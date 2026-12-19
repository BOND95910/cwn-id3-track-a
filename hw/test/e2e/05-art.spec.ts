// TEST-PLAN 2.3 · TC-ART-1: checks committed training files, not the web (no RESET). Every check is shown on
// the page first, so the run has a video and a GIF (D4a), then asserted. Skipped with 'รอระยะ M' until
// hw/results/train/ exists. Heartbeat: $HEARTBEAT, else branch evidence-live (git fetch origin evidence-live).
// Key names were checked against the files of a full CPU rehearsal of train.py.
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { show } from './helpers';

const TRAIN = path.resolve(__dirname, '../../results/train');
const FILES = ['train-config.json', 'model-card.json', 'split.json'];
function heartbeat(): { from: string; text: string } | null {
  const env = process.env.HEARTBEAT;
  if (env && fs.existsSync(env)) return { from: env, text: fs.readFileSync(env, 'utf8') };
  for (const ref of ['origin/evidence-live', 'evidence-live']) {
    try {
      const text = execFileSync('git', ['show', `${ref}:evidence/live/heartbeat.jsonl`], { cwd: __dirname, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
      return { from: `${ref}:evidence/live/heartbeat.jsonl`, text };
    } catch {
      /* try the next ref */
    }
  }
  return null;
}

/** Latest sha256 per path in heartbeat.jsonl (README: the committed file must match the LATEST value).
 *  recorder.py writes files = {"<label>/<path>": {sha256, bytes}} for new or changed files only. */
function latestSha(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split('\n')) {
    if (line.trim()) for (const [p, h] of Object.entries<any>(JSON.parse(line).files ?? {})) out[p] = h.sha256;
  }
  return out;
}

/** First value found for any of the keys, searching nested objects. */
function find(o: any, keys: string[]): any {
  if (!o || typeof o !== 'object') return undefined;
  for (const k of keys) if (k in o) return o[k];
  for (const v of Object.values(o)) {
    const hit = find(v, keys);
    if (hit !== undefined) return hit;
  }
  return undefined;
}
const size = (v: any) => (Array.isArray(v) ? v.length : typeof v === 'number' ? v : v && typeof v === 'object' ? Object.keys(v).length : NaN);

test('TC-ART-1 ผลการเทรนครบตามกติกา (ตรวจไฟล์ใน repository)', async ({ page }) => {
  test.skip(!FILES.every((f) => fs.existsSync(path.join(TRAIN, f))), 'รอระยะ M');
  const hb = heartbeat();
  const latest = hb ? latestSha(hb.text) : {};
  const locked = (f: string) => latest[`results/train/${f}`];
  const json: Record<string, any> = {};
  const sha: Record<string, string> = {};
  for (const f of FILES) {
    const bytes = fs.readFileSync(path.join(TRAIN, f));
    sha[f] = createHash('sha256').update(bytes).digest('hex');
    json[f] = JSON.parse(bytes.toString('utf8'));
  }
  const cfg = json['train-config.json'];
  const card = json['model-card.json'];
  const split = json['split.json'];
  const seed = Number(find(cfg, ['seed', 'SEED']));
  const epochs = Number(find(cfg, ['epochs', 'epochs_done', 'epoch']) ?? find(card, ['epochs', 'epochs_done']));
  const minutes = Number(find(card, ['train_minutes']) ?? find(cfg, ['train_minutes']) ?? (find(card, ['train_seconds', 'train_time_s']) ?? find(cfg, ['train_seconds', 'train_time_s'])) / 60);
  const conf = find(card, ['conf_threshold']) ?? find(cfg, ['conf_threshold']);
  const selected = String(find(card, ['selected_checkpoint']) ?? find(cfg, ['selected_checkpoint']) ?? '');
  const nTrain = size(find(split, ['train', 'training']));
  const nVal = size(find(split, ['val', 'valid', 'validation']));
  const nTest = size(find(split, ['test'])) || 0;
  const mark = (ok: boolean) => (ok ? 'PASS' : 'FAIL');
  await show(page, 'TC-ART-1 · hw/results/train (committed) + heartbeat of evidence-live', [
    `heartbeat: ${hb ? hb.from : 'NOT FOUND'}`,
    ...FILES.map((f) => `${mark(locked(f) === sha[f])}  sha256 ${f} ${sha[f].slice(0, 16)}… = latest in heartbeat (${(locked(f) ?? 'none').slice(0, 16)}…)`),
    `${mark(seed === 4201905768)}  seed ${seed} (4201905768)`,
    `${mark(epochs >= 10)}  epochs ${epochs} (>= 10)`,
    `${mark(minutes <= 60)}  train minutes ${minutes.toFixed(1)} (<= 60)`,
    `${mark(typeof conf === 'number')}  conf_threshold ${conf} (one number)`,
    `${mark(/validation/i.test(selected))}  selected_checkpoint ${selected || '-'} (chosen on Validation)`,
    `${mark(nTrain === 1547)}  split train ${nTrain} (1547) · ${mark(nVal === 486)} val ${nVal} (486) · ${mark(nTest === 0)} test ${nTest} (0)`,
  ]);
  expect(hb, 'evidence/live/heartbeat.jsonl (set HEARTBEAT or git fetch origin evidence-live)').toBeTruthy();
  for (const f of FILES) expect(locked(f), `sha256 of ${f} = its latest value in heartbeat`).toBe(sha[f]);
  expect(seed).toBe(4201905768);
  expect(epochs).toBeGreaterThanOrEqual(10);
  expect(minutes).toBeLessThanOrEqual(60);
  expect(typeof conf, 'conf_threshold is one number').toBe('number');
  expect(selected, 'selected_checkpoint names the Validation Set (TEST-PLAN: เลือกจาก Validation)').toMatch(/validation/i);
  expect(nTrain).toBe(1547);
  expect(nVal).toBe(486);
  expect(nTest, 'no Test Set entries').toBe(0);
});
