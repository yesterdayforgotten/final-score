import { describe, expect, it } from 'vitest';
import { bankState, rollerSeat, rollFromDice, startSeat, type BankEntry, type Roll } from '../src/games/bank/rules';
import type { Round } from '../src/games/types';

const r = (sum: number, doubles = false): Roll => ({ sum, doubles });

describe('bank rolls', () => {
  it('adds totals', () => {
    expect(bankState([r(5), r(8), r(4), r(9)]).bank).toBe(26);
  });

  it('makes a 7 worth 70 in the first three rolls', () => {
    expect(bankState([r(7), r(7), r(3)])).toEqual({ bank: 143, sevened: false, count: 3 });
  });

  it('counts doubles at face value in the first three rolls', () => {
    expect(bankState([rollFromDice(5, 5), rollFromDice(2, 2), r(3)]).bank).toBe(17);
  });

  it('doubles the bank on doubles after the first three rolls', () => {
    expect(bankState([r(10), r(10), r(10), rollFromDice(3, 3)]).bank).toBe(60);
    expect(bankState([r(10), r(10), r(10), r(0, true), r(0, true)]).bank).toBe(120);
  });

  it('ends the round and empties the bank on a 7 after the first three', () => {
    const s = bankState([r(8), r(9), r(10), r(6), r(7), r(12)]);
    expect(s).toEqual({ bank: 0, sevened: true, count: 5 });
  });

  it('starts empty', () => {
    expect(bankState([])).toEqual({ bank: 0, sevened: false, count: 0 });
  });
});

describe('whose roll', () => {
  const e = (at: number | null = null): BankEntry => ({ banked: at === null ? null : 10, at, busted: false });

  it('goes round the table, starting one seat later each round', () => {
    const four = [e(), e(), e(), e()];
    expect(rollerSeat(0, four, 0)).toBe(0);
    expect(rollerSeat(0, four, 1)).toBe(1);
    expect(rollerSeat(0, four, 4)).toBe(0);
    expect(rollerSeat(1, four, 0)).toBe(1);
    expect(rollerSeat(5, four, 0)).toBe(1);
  });

  it('skips players who have banked', () => {
    // Seat 1 banked after 1 roll: seat 0 rolled, then seat 1 is skipped.
    expect(rollerSeat(0, [e(), e(1), e(), e()], 1)).toBe(2);
    expect(rollerSeat(0, [e(), e(1), e(), e()], 3)).toBe(0);
  });

  it('moves on when the current roller banks', () => {
    // Seat 2 was due to roll after 2 rolls, then banked.
    expect(rollerSeat(0, [e(), e(), e(2), e()], 2)).toBe(3);
  });
});

describe('who starts each round', () => {
  const ids = ['a', 'b', 'c'];
  const round = (index: number, rolls: number[], banked: Record<string, number> = {}): Round<BankEntry> => ({
    id: `g:${index}`, gameId: 'g', index, updatedAt: 0,
    data: { rolls: rolls.map((sum) => ({ sum, doubles: false })) },
    entries: Object.fromEntries(ids.map((id) => [id, { banked: banked[id] != null ? 10 : null, at: banked[id] ?? null, busted: false }])),
  });

  it('the first round starts with the first seat', () => {
    expect(startSeat([], 0, ids)).toBe(0);
  });

  it('the dice keep passing: the next round starts after whoever rolled last', () => {
    // a, b, c, a, b rolled; b rolled the 7, so c starts round 2.
    expect(startSeat([round(0, [4, 5, 6, 8, 7])], 1, ids)).toBe(2);
    // Then c, a, b, c roll; c rolls the 7 so a starts round 3.
    expect(startSeat([round(0, [4, 5, 6, 8, 7]), round(1, [4, 5, 6, 7])], 2, ids)).toBe(0);
  });

  it('banked players are skipped when working out the last roller', () => {
    // b banked after roll 1: rolls go a, c, a, c, a. a rolled the 7, so b (back in for the new round) starts.
    expect(startSeat([round(0, [4, 5, 6, 8, 7], { b: 1 })], 1, ids)).toBe(1);
  });
});
