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
    expect([2, 7, 12].map((n) => waysTo(n))).toEqual([1, 6, 1]);
  });

  it('on-screen rolls go in seat order every round', () => {
    const e = (rolled: boolean) => ({ hit: false, roll: rolled ? [1, 2] : null });
    expect(rollerSeat([e(false), e(false), e(false)])).toBe(0);
    expect(rollerSeat([e(true), e(false), e(false)])).toBe(1);
    expect(rollerSeat([e(true), e(true), e(true)])).toBe(-1);
  });
});

import { diceOf, makes, raceSeat, roundsOf } from '../src/games/chicago/rules';

describe('chicago variants', () => {
  it('three dice: still 2 to 12, using any two of the three', () => {
    const o = { dice: 3 as const };
    expect(roundsOf(o)).toBe(11);
    expect([targetOf(0, o), targetOf(10, o)]).toEqual([2, 12]);
    expect(makes([1, 5, 6], 11)).toBe(true);
    expect(makes([1, 5, 6], 12)).toBe(false);
    expect(makes([3, 4], 7)).toBe(true);
    // Double 1s need two of the three dice to be 1: 3·5 + 1 = 16 of 216.
    expect(waysTo(2, 3)).toBe(16);
    expect(waysTo(2, 3)).toBeGreaterThan((waysTo(2) / 36) * 216);
  });

  it('old games without options play two dice', () => {
    expect(diceOf({})).toBe(2);
    expect(roundsOf({})).toBe(11);
  });

  it('race: the first roller moves a seat each round, then round the table', () => {
    expect(raceSeat(0, 0, 3)).toBe(0);
    expect(raceSeat(1, 0, 3)).toBe(1);
    expect(raceSeat(1, 4, 3)).toBe(2);
  });
});

import { lastTurns, rollPoints, finishOf } from '../src/games/pig/rules';

describe('pig variants', () => {
  it('Big Pig: doubles count double, double 1s are 25 and keep the turn going', () => {
    expect(rollPoints({ sum: 8, ones: 0, double: true }, true)).toBe(16);
    expect(rollPoints({ sum: 8, ones: 0, double: true }, false)).toBe(8);
    expect(rollPoints({ sum: 2, ones: 2 }, true)).toBe(25);
    expect(rollEffect({ sum: 2, ones: 2 }, 2, true)).toBe('add');
    expect(rollEffect({ sum: 5, ones: 1 }, 2, true)).toBe('pig');
    expect(score(entry([{ sum: 6, ones: 0, double: true }, r(2, 2)], 'held'), { target: 100, dice: 2, equalTurns: false, big: true })).toBe(37);
  });

  it('old games keep their finish rule', () => {
    expect(finishOf({ target: 100, dice: 1, equalTurns: true })).toBe('round');
    expect(finishOf({ target: 100, dice: 1, equalTurns: false })).toBe('now');
  });

  it('last turns: once someone reaches the target, everyone else gets one more turn', () => {
    const g: Game<PigOptions> = { ...game({ target: 20, finish: 'last' }), playerIds: ['a', 'b', 'c'] };
    // b reaches 20 in round 1; c still has a turn in round 1, then a in round 2.
    const r1 = round(0, { a: entry([r(5)], 'held'), b: entry([r(6), r(6), r(6), r(2)], 'held'), c: entry([r(4)], 'held') });
    expect(lastTurns(g, [r1])).toEqual({ reached: true, left: 1 });
    expect(isOver(g, { a: 5, b: 20, c: 4 }, [r1])).toBe(false);
    const r2 = round(1, { a: entry([r(1, 1)], 'pig'), b: entry([]), c: entry([]) });
    expect(lastTurns(g, [r1, r2])).toEqual({ reached: true, left: 0 });
    expect(isOver(g, { a: 5, b: 20, c: 4 }, [r1, r2])).toBe(true);
  });
});
