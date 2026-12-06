import { describe, expect, it } from 'vitest';
import { currentSeat, isOver, recompute, rollEffect, roundComplete, score, turnTotal, type PigEntry, type PigOptions } from '../src/games/pig/rules';
import { waysTo, rollerSeat, score as chicagoScore, targetOf } from '../src/games/chicago/rules';
import type { Game, Round } from '../src/games/types';

const game = (o: Partial<PigOptions> = {}): Game<PigOptions> => ({
  id: 'g', gameType: 'pig', playerIds: ['a', 'b'], options: { target: 100, dice: 1, equalTurns: false, ...o },
  status: 'active', createdAt: 0, updatedAt: 0,
});
const r = (sum: number, ones = 0) => ({ sum, ones });
const entry = (rolls: { sum: number; ones: number }[], end: PigEntry['end'] = null, lost = 0): PigEntry => ({ rolls, end, lost });
const round = (index: number, entries: Record<string, PigEntry>, done = false): Round<PigEntry> => ({ id: `g:${index}`, gameId: 'g', index, entries, updatedAt: 0, data: { done } });

describe('pig', () => {
  it('adds rolls until a 1 ends the turn with nothing', () => {
    expect(turnTotal(entry([r(4), r(6)]))).toBe(10);
    expect(score(entry([r(4), r(6)], 'held'))).toBe(10);
    expect(score(entry([r(4), r(1, 1)], 'pig'))).toBe(0);
    expect(score(entry([r(4)]))).toBeNull();
  });

  it('two dice: one 1 ends the turn, double 1s wipe the score', () => {
    expect(rollEffect(r(7), 2)).toBe('add');
    expect(rollEffect(r(5, 1), 2)).toBe('pig');
    expect(rollEffect(r(2, 2), 2)).toBe('wipe');
    expect(rollEffect(r(1, 1), 1)).toBe('pig');
  });

  it('takes turns in seat order', () => {
    expect(currentSeat([entry([r(3)], 'held'), entry([])])).toBe(1);
    expect(currentSeat([entry([], 'held'), entry([], 'pig')])).toBe(-1);
  });

  it('a round ends when everyone has gone, or early when someone wins', () => {
    const g = game();
    expect(roundComplete(round(0, { a: entry([r(5)], 'held'), b: entry([]) }), g)).toBe(false);
    expect(roundComplete(round(0, { a: entry([r(5)], 'held'), b: entry([r(1, 1)], 'pig') }), g)).toBe(true);
    expect(roundComplete(round(0, { a: entry([r(5)], 'held'), b: entry([]) }, true), g)).toBe(true);
    expect(isOver(g, { a: 100, b: 3 })).toBe(true);
    expect(isOver(g, { a: 99, b: 3 })).toBe(false);
  });

  it('double 1s cost the score from before that turn', () => {
    const g = game({ dice: 2 });
    const rounds = [
      round(0, { a: entry([r(8), r(9)], 'held'), b: entry([r(6)], 'held') }),
      round(1, { a: entry([r(2, 2)], 'wipe'), b: entry([r(4)], 'held') }),
    ];
    recompute(g, rounds);
    expect(rounds[1].entries.a.lost).toBe(17);
    expect(score(rounds[1].entries.a)).toBe(-17);
  });
});

describe('chicago', () => {
  it('aims for 2 up to 12 and scores the number when hit', () => {
    expect(targetOf(0)).toBe(2);
    expect(targetOf(10)).toBe(12);
    expect(chicagoScore({ hit: true, roll: null }, 5)).toBe(7);
    expect(chicagoScore({ hit: false, roll: [3, 3] }, 5)).toBe(0);
  });

  it('knows the odds', () => {
    expect([2, 7, 12].map(waysTo)).toEqual([1, 6, 1]);
  });

  it('on-screen rolls start one seat further each round', () => {
    const e = (rolled: boolean) => ({ hit: false, roll: rolled ? [1, 2] : null });
    expect(rollerSeat(1, [e(false), e(false), e(false)])).toBe(1);
    expect(rollerSeat(1, [e(false), e(true), e(true)])).toBe(0);
    expect(rollerSeat(1, [e(true), e(true), e(true)])).toBe(-1);
  });
});
