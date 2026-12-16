import { describe, expect, it } from 'vitest';
import {
  checkBatchSize,
  checkQueueCeiling,
  canRetry,
  countBoxes,
  detectImageType,
  evaluateStatus,
  formatOkRate,
  isRateRed,
  isReasonAllowed,
  isSizeAllowed,
  isUrgentBatchAllowed,
  okRate10,
  parseMockFilename,
  pickLane,
  nextStreak,
  retryAfterSeconds,
} from '../lib/rules';

const st = (name: string) => evaluateStatus(parseMockFilename(name));

describe('R1-R4 boundary table', () => {
  it.each([
    ['a3_f3_s3', 'ALERT'], ['a4_f3_s3', 'WARN'], ['a5_f3_s3', 'WARN'],
    ['a7_f6_s6', 'WARN'], ['a8_f6_s6', 'OK'], ['a9_f6_s6', 'OK'],
    ['a12_f12_s0', 'ALERT'], ['a12_f12_s1', 'WARN'], ['a12_f12_s2', 'WARN'],
    ['a12_f12_s3', 'OK'], ['a12_f12_s4', 'OK'],
    ['a20_f18_s6', 'OK'], ['a20_f19_s6', 'OK'], ['a20_f20_s6', 'INVALID'],
    ['a0_f0_s0', 'INVALID'], ['a1_f0_s0', 'ALERT'], ['a1_f1_s0', 'ALERT'],
    ['a0_f0_s0_pri', 'INVALID'], ['a30_f15_s1', 'INVALID'], ['a5_f3_s1', 'ALERT'],
    ['a8_f8_s8', 'OK'], ['cooler.jpg', 'OK'],
  ])('%s -> %s', (name, expected) => {
    expect(st(name)).toBe(expected);
  });
});

describe('mock filename and counting', () => {
  it('parses and defaults', () => {
    expect(parseMockFilename('a12_f3_s4.jpg')).toEqual({ cola: 12, fanta: 3, sprite: 4 });
    expect(parseMockFilename('cooler.jpg')).toEqual({ cola: 8, fanta: 8, sprite: 8 });
    expect(parseMockFilename('xa1_f1_s1.jpg')).toEqual({ cola: 8, fanta: 8, sprite: 8 });
  });
  it('counts boxes at conf >= threshold', () => {
    const boxes = [
      { cls: 'coca-cola', conf: 0.5 }, { cls: 'coca-cola', conf: 0.49 },
      { cls: 'fanta', conf: 0.9 }, { cls: 'sprite', conf: 0.5 },
    ];
    expect(countBoxes(boxes, 0.5)).toEqual({ cola: 1, fanta: 1, sprite: 1 });
  });
});

describe('G1 G2 G3', () => {
  it('G1', () => {
    expect([0, 1, 2, 29, 30, 31].map(checkBatchSize)).toEqual(
      ['TOO_FEW', 'OK', 'OK', 'OK', 'OK', 'TOO_MANY']);
  });
  it('G2 size', () => {
    expect([5_242_879, 5_242_880, 5_242_881].map(isSizeAllowed)).toEqual([true, true, false]);
  });
  it('G2 type', () => {
    expect(detectImageType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpg');
    expect(detectImageType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('png');
    expect(detectImageType(new TextEncoder().encode('hello text'))).toBeNull();
  });
  it('G3', () => {
    expect([4, 5, 6].map((n) => isUrgentBatchAllowed(n, true))).toEqual([true, true, false]);
    expect(isUrgentBatchAllowed(30, false)).toBe(true);
  });
});

describe('G4 order 4:1', () => {
  it('streak 3 -> urgent, 4 -> normal when normal waits', () => {
    expect(pickLane(3, 5, 5)).toBe('urgent');
    expect(pickLane(4, 5, 5)).toBe('normal');
    expect(pickLane(0, 5, 5)).toBe('urgent');
  });
  it('no normal waiting -> urgent regardless of streak', () => {
    expect(pickLane(9, 3, 0)).toBe('urgent');
  });
  it('only normal / nothing waiting', () => {
    expect(pickLane(0, 0, 2)).toBe('normal');
    expect(pickLane(0, 0, 0)).toBeNull();
  });
  it('simulated sequence urgent 5 + normal 10', () => {
    let u = 10, n = 10, streak = 0;
    const seq: string[] = [];
    // 5 urgent first then more urgent: use 10 urgent, 10 normal
    for (let i = 0; i < 11; i++) {
      const lane = pickLane(streak, u, n)!;
      if (lane === 'urgent') { u--; streak++; } else { n--; streak = 0; }
      seq.push(lane[0]);
    }
    expect(seq.join('')).toBe('uuuunuuuunu');
  });
  it('urgent taken with no normal waiting does not carry into the next batch (V9 without a reset)', () => {
    let streak = 0;
    for (let i = 0; i < 5; i++) streak = nextStreak(streak, pickLane(streak, 5 - i, 0) === 'urgent', 0);
    let u = 10, n = 10;
    const seq: string[] = [];
    while (u + n > 0) {
      const lane = pickLane(streak, u, n)!;
      streak = nextStreak(streak, lane === 'urgent', n);
      if (lane === 'urgent') u--; else n--;
      seq.push(lane[0]);
    }
    expect(seq.join('')).toBe('uuuunuuuunuunnnnnnnn'); // never > 4 urgent while normal waits · all urgent before the 3rd normal
  });
});

describe('G5', () => {
  it('max 3 attempts', () => {
    expect([0, 1, 2, 3].map(canRetry)).toEqual([true, true, true, false]);
  });
});

describe('G6', () => {
  it('ceiling 200', () => {
    expect(checkQueueCeiling(199, 0, false)).toEqual({ ok: true });
    expect(checkQueueCeiling(190, 9, false)).toEqual({ ok: true });
    expect(checkQueueCeiling(190, 10, false)).toEqual({ ok: true });
    expect(checkQueueCeiling(190, 11, false)).toEqual({ ok: false, retryAfter: 60 });
  });
  it('urgent never counted or rejected', () => {
    expect(checkQueueCeiling(500, 5, true)).toEqual({ ok: true });
  });
  it('Retry-After groups of 8', () => {
    const ra = (total: number) => retryAfterSeconds(total - 5, 5);
    expect([201, 208, 209, 216, 217].map(ra)).toEqual([60, 60, 120, 120, 180]);
  });
});

describe('G8', () => {
  it('10 chars', () => {
    expect(isReasonAllowed('123456789')).toBe(false);
    expect(isReasonAllowed('1234567890')).toBe(true);
    expect(isReasonAllowed('12345678901')).toBe(true);
    expect(isReasonAllowed('  123456789  ')).toBe(false);
  });
  it('counts code points', () => {
    expect(isReasonAllowed('😀'.repeat(10))).toBe(true);
    expect(isReasonAllowed('😀'.repeat(9))).toBe(false);
  });
});

describe('G9 G10', () => {
  it('divisor 0 -> NA', () => {
    expect(formatOkRate({ ok: 0, warn: 0, alert: 0 })).toBe('NA');
    expect(isRateRed({ ok: 0, warn: 0, alert: 0 })).toBe(false);
  });
  it('3 of 5 -> 60.0', () => {
    expect(formatOkRate({ ok: 3, warn: 1, alert: 1 })).toBe('60.0');
  });
  it('1 of 16 -> 6.3 half up', () => {
    expect(formatOkRate({ ok: 1, warn: 10, alert: 5 })).toBe('6.3');
  });
  it('0.05 boundary', () => {
    expect(okRate10({ ok: 4, warn: 9996, alert: 0 })).toBe(0);
    expect(okRate10({ ok: 1, warn: 1999, alert: 0 })).toBe(1);
    expect(okRate10({ ok: 6, warn: 9994, alert: 0 })).toBe(1);
  });
  it('red line 60.0', () => {
    expect(isRateRed({ ok: 599, warn: 401, alert: 0 })).toBe(true);
    expect(isRateRed({ ok: 600, warn: 400, alert: 0 })).toBe(false);
    expect(isRateRed({ ok: 601, warn: 399, alert: 0 })).toBe(false);
    expect(formatOkRate({ ok: 599, warn: 401, alert: 0 })).toBe('59.9');
  });
});
