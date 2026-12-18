import { describe, expect, it } from 'vitest';
import { canMark, emptyEntry, gameOver, rowNumbers, rowPoints, score, type QwixxEntry } from '../src/games/qwixx/rules';

const sheet = (marks: Partial<QwixxEntry['marks']>, penalties = 0): QwixxEntry => ({ ...emptyEntry(), marks: { ...emptyEntry().marks, ...marks }, penalties });

describe('qwixx', () => {
  it('lays out the rows', () => {
    expect(rowNumbers('red')[0]).toBe(2);
    expect(rowNumbers('green')[0]).toBe(12);
  });

  it('scores crosses as triangular numbers', () => {
    expect([1, 2, 3, 4, 5, 12].map(rowPoints)).toEqual([1, 3, 6, 10, 15, 78]);
  });

  it('adds up rows and takes 5 per penalty', () => {
    // red 3 crosses = 6, blue 2 = 3, two penalties = −10
    expect(score(sheet({ red: [0, 2, 5], blue: [1, 4] }, 2))).toBe(-1);
  });

  it('counts a lock as an extra cross', () => {
    // 5 crosses + the last number + the lock = 7 → 28
    expect(score(sheet({ yellow: [0, 1, 2, 3, 4, 10] }))).toBe(28);
  });

  it('only allows crossing left to right, and locking after five crosses', () => {
    const e = sheet({ red: [3] });
    expect(canMark(e, 'red', 2, false)).toBe(false);
    expect(canMark(e, 'red', 4, false)).toBe(true);
    expect(canMark(e, 'red', 10, false)).toBe(false);
    expect(canMark(sheet({ red: [0, 1, 2, 3, 4] }), 'red', 10, false)).toBe(true);
    expect(canMark(e, 'red', 4, true)).toBe(false);
  });

  it('works out crosses in counts mode', () => {
    const e = { ...emptyEntry(), mode: 'counts' as const, counts: { red: 6, yellow: 0, green: 2, blue: 0 }, locked: { red: true, yellow: false, green: false, blue: false } };
    expect(score(e)).toBe(28 + 3);
  });

  it('ends with two locked rows or four penalties', () => {
    expect(gameOver([sheet({ red: [0, 1, 2, 3, 4, 10] }), sheet({})])).toBe(false);
    expect(gameOver([sheet({ red: [0, 1, 2, 3, 4, 10] }), sheet({ blue: [0, 1, 2, 3, 4, 10] })])).toBe(true);
    expect(gameOver([sheet({}, 4)])).toBe(true);
  });
});

import { colorOptions, newTurn, whiteOptions, type Faces } from '../src/games/qwixx/rules';

describe('qwixx turns with the on-screen dice', () => {
  const faces: Faces = { w1: 3, w2: 4, red: 2, yellow: 6, green: 1, blue: 5 };
  const rolled = (over: Partial<ReturnType<typeof newTurn>> = {}) => ({ ...newTurn(), faces, ...over });

  it('everyone may cross the white sum in any open row it fits', () => {
    const e = sheet({ red: [6] }); // red 8 crossed, so red 7 is behind it
    expect(whiteOptions(e, 'a', rolled(), false).map((p) => p.c)).toEqual(['yellow', 'green', 'blue']);
    expect(whiteOptions(e, 'a', rolled({ locked: ['blue'] }), false).map((p) => p.c)).toEqual(['yellow', 'green']);
  });

  it('the roller also gets a white + coloured die cross, and it must come after the white sum', () => {
    const e = sheet({});
    // Red 5 and 6, yellow 9 and 10, green 4 and 5 (green runs 12 down), blue 8 and 9.
    const opts = colorOptions(e, rolled()).map((p) => `${p.c} ${p.pos}`);
    expect(opts).toEqual(['red 3', 'red 4', 'yellow 7', 'yellow 8', 'green 8', 'green 7', 'blue 4', 'blue 3']);
    // With red 7 crossed from the white sum, red 5 and 6 no longer fit.
    const after = sheet({ red: [5] });
    expect(colorOptions(after, rolled({ white: { a: { c: 'red', pos: 5 } } })).some((p) => p.c === 'red')).toBe(false);
  });

  it('a row locked by a white-sum cross loses its coloured die', () => {
    const e = sheet({ red: [0, 1, 2, 3, 4] });
    const t = rolled({ faces: { ...faces, w1: 6, w2: 6 }, white: { b: { c: 'red', pos: 10 } } });
    expect(colorOptions(e, t).some((p) => p.c === 'red')).toBe(false);
  });
});
