// README ขั้นที่ 6 · GPU scenes (evidence/gif/gpu-*.gif) against the web on OUR machine in GPU mode.
// Each scene runs only when GPU_SCENE names it, during the matching phase on the rented machine:
//   GPU_SCENE=e2e       serve    · C1: first 10 items of ORDER through the web → final status · /telemetry both GPU groups up
//   GPU_SCENE=load      load c3  · /telemetry while loadgen runs: counters of both GPU groups rise
//   GPU_SCENE=failover  failover · /telemetry seconds ~25–45: GPU 1 group goes down, GPU 0 group keeps serving
// HIDDEN_DIR = folder of the hidden images (never committed) · ORDER10 = the 10 ids, space separated.
// The GIFs come from `python make_gifs.py results-gpu-<scene>.json` (title's first word = file name).
import fs from 'node:fs';
import path from 'node:path';
import { test, expect, login, rec, recEnd, note, upstreamRows, sleep, seed, names } from './helpers';

const SCENE = process.env.GPU_SCENE ?? '';
const scene = (name: string) => (SCENE === name ? test : test.skip);

const VAST_ID = process.env.VAST_INSTANCE_ID ?? '';
async function stamp(page: import('@playwright/test').Page) {
  expect(VAST_ID, 'VAST_INSTANCE_ID set for the run').not.toBe('');
  const s = page.getByTestId('build-stamp');
  await expect(s, 'build-stamp shows GPU mode').toContainText('gpu');
  await expect(s, 'build-stamp shows the Vast instance id').toContainText(VAST_ID);
  await s.scrollIntoViewIfNeeded();
}
const groups = (rows: { upstream: string; state: string; count: number }[]) => ({
  g0: rows.filter((r) => /:81\d\d$/.test(r.upstream)),
  g1: rows.filter((r) => /:82\d\d$/.test(r.upstream)),
});
const sum = (rs: { count: number }[]) => rs.reduce((s, r) => s + r.count, 0);

scene('e2e')('gpu-e2e · C1: 10 items of ORDER through the web, both GPU groups up', async ({ page }) => {
  test.setTimeout(300_000);
  const dir = process.env.HIDDEN_DIR!;
  const ids = (process.env.ORDER10 ?? '').split(/\s+/).filter(Boolean);
  expect(ids, 'ORDER10 has 10 ids').toHaveLength(10);
  const files = ids.map((i) => {
    const f = fs.readdirSync(dir).find((n) => n.startsWith(i + '.'));
    expect(f, `hidden image for ${i}`).toBeTruthy();
    return path.join(dir, f!);
  });
  await login(page, 'staff1');
  rec(page);
  await page.goto('/submit');
  await page.getByTestId('submit-files').setInputFiles(files);
  const [resp] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith('/api/submit') && r.request().method() === 'POST'),
    page.getByTestId('submit-send').click(),
  ]);
  expect(resp.status(), 'submit 10 items').toBe(201);
  await page.goto('/results');
  for (const f of files.map((p) => path.basename(p))) // data-item = original file name (lib/results.ts)
    await expect(page.locator(`[data-testid="result-row"][data-item="${f}"]`), `final ${f}`)
      .toHaveAttribute('data-status', /^(OK|WARN|ALERT|INVALID|ERROR)$/, { timeout: 120_000 });
  await stamp(page);
  await page.waitForTimeout(1500);
  await login(page, 'admin1');
  await page.goto('/telemetry');
  await page.waitForTimeout(1000);
  const g = groups(await upstreamRows(page));
  note('upstreams', JSON.stringify(g));
  expect(g.g0.length && g.g0.every((r) => r.state === 'up'), 'GPU 0 group up').toBeTruthy();
  expect(g.g1.length && g.g1.every((r) => r.state === 'up'), 'GPU 1 group up').toBeTruthy();
  await stamp(page);
  await page.waitForTimeout(2000);
  recEnd(page);
});

// loadgen talks to NGINX on the rented machine directly, so the web's counters move only with the web's own
// traffic: submit a batch of repo fixture images (not the hidden set) while the load runs.
scene('load')('gpu-load · /telemetry during load c3: counters of both GPU groups rise', async ({ page, playwright }) => {
  test.setTimeout(120_000);
  await login(page, 'admin1');
  await page.goto('/telemetry');
  rec(page);
  const before = groups(await upstreamRows(page));
  await seed(playwright, 'staff1', names('gpu_load_', 1, 40, 2));
  await page.waitForTimeout(12_000); // the page refreshes itself
  await page.reload();
  const after = groups(await upstreamRows(page));
  note('counts', JSON.stringify({ g0: [sum(before.g0), sum(after.g0)], g1: [sum(before.g1), sum(after.g1)] }));
  await stamp(page);
  await page.waitForTimeout(1500);
  recEnd(page);
  expect(sum(after.g0), 'GPU 0 counter rises').toBeGreaterThan(sum(before.g0));
  expect(sum(after.g1), 'GPU 1 counter rises').toBeGreaterThan(sum(before.g1));
});

// Start this together with `loadgen failover`; GPU 1 stops at second 30 of loadgen's clock. FAILOVER_T0 (epoch ms) =
// when loadgen prints its "failover: N users ..." line + 1000 + 50 × procs ms (run_level t_begin; procs = 3 for 96
// users). Not the launch time: on the GPU run loadgen's clock started 12.7 s after launch (likely re-reading the
// 148 MB loadgen_raw.jsonl first; not measured).
// Web traffic sent before the stop keeps GPU 1 "up" until 30 s after its last answer (lib/telemetry.ts rule b),
// so: seed early (all 8 upstreams answer by ~t+12), stay quiet until GPU 1 is stopped, then seed again from
// t+34: GPU 0 answers, GPU 1 cannot -> down by ~t+42 (sooner if NGINX reports it as failed, rule a).
scene('failover')('gpu-failover · /telemetry seconds 25–45: GPU 1 group goes down, GPU 0 keeps serving', async ({ page, playwright }) => {
  test.setTimeout(120_000);
  const t0 = Number(process.env.FAILOVER_T0);
  expect(t0, 'FAILOVER_T0 = loadgen failover start, epoch ms').toBeGreaterThan(0);
  const s = () => (Date.now() - t0) / 1000;
  await sleep(t0 + 3_000 - Date.now()); // answers before ~t+4 could turn a row down (rule b) before second 30
  await seed(playwright, 'staff1', names('gpu_fo0_', 1, 48, 2)); // 48 over 8 upstreams: each answers at least once
  note('pre-window seed', `${s().toFixed(1)}s`);
  // the page stays blank until here: make_gifs.py starts the GIF at the first non-blank frame
  await sleep(t0 + 21_000 - Date.now());
  await login(page, 'admin1');
  await page.goto('/telemetry');
  await sleep(t0 + 24_000 - Date.now());
  rec(page);
  const seen: string[] = [];
  let g1UpBefore = false, g1DownAfter = false, g0Before = -1, g0After = -1, batch = 0;
  while (s() < 48) {
    if (s() >= 34 + 3 * batch) await seed(playwright, 'staff1', names(`gpu_fo${++batch}_`, 1, 10, 2));
    await page.reload();
    const g = groups(await upstreamRows(page));
    const at = s();
    if (g0Before < 0) g0Before = sum(g.g0);
    g0After = sum(g.g0);
    const all = (st: string) => g.g1.length > 0 && g.g1.every((r) => r.state === st);
    if (at < 30 && all('up')) g1UpBefore = true;
    if (at > 30 && all('down')) g1DownAfter = true;
    seen.push(`${at.toFixed(1)}s g1=${g.g1.map((r) => r.state[0]).join('')} g0=${g.g0.map((r) => r.state[0]).join('')}/${sum(g.g0)}`);
    await stamp(page);
    await sleep(1000);
  }
  note('timeline', seen.join(' | '));
  recEnd(page);
  expect(g1UpBefore, 'GPU 1 group up before second 30').toBeTruthy();
  expect(g1DownAfter, 'GPU 1 group down after second 30').toBeTruthy();
  expect(g0After, 'GPU 0 group keeps serving').toBeGreaterThan(g0Before);
});
