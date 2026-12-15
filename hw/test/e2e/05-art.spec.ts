// TEST-PLAN 2.3 · TC-ART-1: checks committed training files, not the web (no RESET, no browser, no GIF).
// Skipped with 'รอระยะ M' until hw/results/train/ exists (phase M has not run yet).
// NOTE: key names below are a best guess; confirm them against the real files after phase M.
import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const TRAIN = path.resolve(__dirname, '../../results/train');
const FILES = ['train-config.json', 'model-card.json', 'split.json'];
const HEARTBEAT = [path.resolve(__dirname, '../../evidence/live/heartbeat.jsonl'), path.resolve(__dirname, '../../../evidence/live/heartbeat.jsonl')];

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

test('TC-ART-1 ผลการเทรนครบตามกติกา (ตรวจไฟล์ใน repository)', async () => {
  test.skip(!FILES.every((f) => fs.existsSync(path.join(TRAIN, f))), 'รอระยะ M');
  const hb = HEARTBEAT.find((p) => fs.existsSync(p));
  expect(hb, 'evidence/live/heartbeat.jsonl').toBeTruthy();
  const hbText = fs.readFileSync(hb!, 'utf8');
  const json: Record<string, any> = {};
  for (const f of FILES) {
    const bytes = fs.readFileSync(path.join(TRAIN, f));
    expect(hbText, `sha256 of ${f} locked in heartbeat`).toContain(createHash('sha256').update(bytes).digest('hex'));
    json[f] = JSON.parse(bytes.toString('utf8'));
  }
  const cfg = json['train-config.json'];
  const card = json['model-card.json'];
  const split = json['split.json'];
  expect(Number(find(cfg, ['seed', 'SEED']))).toBe(4201905768);
  expect(Number(find(cfg, ['epochs', 'epochs_done', 'epoch']) ?? find(card, ['epochs', 'epochs_done']))).toBeGreaterThanOrEqual(10);
  const minutes = find(card, ['train_minutes']) ?? find(cfg, ['train_minutes']) ?? (find(card, ['train_seconds', 'train_time_s']) ?? find(cfg, ['train_seconds', 'train_time_s'])) / 60;
  expect(Number(minutes)).toBeLessThanOrEqual(60);
  const conf = find(card, ['conf_threshold']) ?? find(cfg, ['conf_threshold']);
  expect(typeof conf, 'conf_threshold is one number').toBe('number');
  expect(String(find(card, ['selected_checkpoint']) ?? find(cfg, ['selected_checkpoint']) ?? ''), 'selected_checkpoint').not.toBe('');
  expect(size(find(split, ['train', 'training']))).toBe(1547);
  expect(size(find(split, ['val', 'valid', 'validation']))).toBe(486);
  expect(size(find(split, ['test'])) || 0, 'no Test Set entries').toBe(0);
});
