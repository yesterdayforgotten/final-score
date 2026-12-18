import type { Game, Round } from '../types';

export interface PigOptions {
  /** Points to win. */
  target: number;
  /** One die (classic) or two (a single 1 ends the turn, double 1s wipe your score). */
  dice: 1 | 2;
  /** Once someone reaches the target, the rest of the round still plays, so everyone has had the same number of turns. */
  equalTurns: boolean;
  /** Big Pig (two dice): doubles score double, double 1s score 25 instead of wiping the score. */
  big?: boolean;
  /** When someone reaches the target: the game ends at once, at the end of the round, or after everyone else has one last turn. */
  finish?: Finish;
}

export type Finish = 'now' | 'round' | 'last';

/** One roll. From the keypad with two dice only the total and how many 1s are known. */
export interface PigRoll {
  sum: number;
  ones: number;
  /** Faces, when rolled with the on-screen dice. */
  dice?: number[];
  /** Two of a kind (Big Pig doubles the points). */
  double?: boolean;
}

/** How a turn ended: held the points, rolled a 1, or (two dice) rolled double 1s. */
export type TurnEnd = 'held' | 'pig' | 'wipe';

/** One player's turn in a round: every player takes one turn per round, in seat order. */
export interface PigEntry {
  rolls: PigRoll[];
  end: TurnEnd | null;
  /** Double 1s: the score they had before this turn, which they lose. */
  lost: number;
}

export interface PigRound {
  /** Someone reached the target and the game ends now, without the rest of the round. */
  done: boolean;
}

export const TARGET_CHOICES = [50, 100];

export const defaultOptions = (): PigOptions => ({ target: 100, dice: 1, equalTurns: false });
export const emptyEntry = (): PigEntry => ({ rolls: [], end: null, lost: 0 });
export const emptyRound = (): PigRound => ({ done: false });

export const rollFromDice = (faces: number[]): PigRoll => ({
  sum: faces.reduce((a, f) => a + f, 0),
  ones: faces.filter((f) => f === 1).length,
  dice: faces,
  double: faces.length === 2 && faces[0] === faces[1],
});

export const isBig = (o: PigOptions | undefined) => o?.dice === 2 && o.big === true;
/** Games from before the finish option only had the equal-turns switch. */
export const finishOf = (o: PigOptions): Finish => o.finish ?? (o.equalTurns ? 'round' : 'now');

/** What a roll does: add to the turn, end it ("pig"), or wipe the player's score too. */
export function rollEffect(r: PigRoll, dice: 1 | 2, big = false): 'add' | TurnEnd {
  if (dice === 2 && r.ones >= 2) return big ? 'add' : 'wipe';
  return r.ones > 0 ? 'pig' : 'add';
}

/** What a roll adds to the turn. Big Pig: doubles count twice, double 1s are 25. */
export function rollPoints(r: PigRoll, big = false): number {
  if (r.ones) return big && r.ones >= 2 ? 25 : 0;
  return big && r.double ? r.sum * 2 : r.sum;
}

/** Points piled up so far this turn (all lost if the turn ends on a 1). */
export const turnTotal = (e: PigEntry, big = false): number => e.rolls.reduce((a, r) => a + rollPoints(r, big), 0);

export function score(e: PigEntry, o?: PigOptions): number | null {
  if (e.end === 'held') return turnTotal(e, isBig(o));
  if (e.end === 'pig') return 0;
  if (e.end === 'wipe') return -e.lost;
  return null;
}

/** Seat of whoever is rolling: the first player, in seat order, whose turn hasn't ended. -1 when all have. */
export const currentSeat = (entries: PigEntry[]): number => entries.findIndex((e) => e.end === null);

export function roundComplete(round: Round<PigEntry>, game: Game<PigOptions>): boolean {
  if (round.data?.done) return true;
  return game.playerIds.every((id) => round.entries[id]?.end != null);
}

/**
 * Last-turns rule: walk the turns in order. Once someone reaches the target, everyone else gets one more turn.
 * Returns whether anyone has reached it and how many of those last turns are still to come.
 */
export function lastTurns(game: Game<PigOptions>, rounds: Round<PigEntry>[]): { reached: boolean; left: number } {
  const ids = game.playerIds;
  const t: Record<string, number> = Object.fromEntries(ids.map((id) => [id, 0]));
  let left = -1;
  for (const r of [...rounds].sort((a, b) => a.index - b.index))
    for (const id of ids) {
      const e = r.entries[id];
      if (!e?.end) continue;
      t[id] += score(e, game.options) ?? 0;
      if (left > 0) left--;
      else if (left < 0 && t[id] >= game.options.target) left = ids.length - 1;
    }
  return { reached: left >= 0, left: Math.max(0, left) };
}

export function isOver(game: Game<PigOptions>, totals: Record<string, number>, rounds: Round<PigEntry>[] = []): boolean {
  if (finishOf(game.options) === 'last') {
    const l = lastTurns(game, rounds);
    return l.reached && l.left === 0;
  }
  return game.playerIds.some((id) => (totals[id] ?? 0) >= game.options.target);
}

/** Double 1s cost whatever the player had before that turn; refresh it in case earlier rounds were edited. */
export function recompute(game: Game<PigOptions>, rounds: Round<PigEntry>[]) {
  const t: Record<string, number> = Object.fromEntries(game.playerIds.map((id) => [id, 0]));
  for (const r of [...rounds].sort((a, b) => a.index - b.index)) {
    for (const id of game.playerIds) {
      const e = r.entries[id];
      if (!e) continue;
      if (e.end === 'wipe') e.lost = Math.max(0, t[id]);
      t[id] += score(e, game.options) ?? 0;
    }
  }
}

export function rollLabel(r: PigRoll): string {
  if (r.dice && r.dice.length > 1) return r.dice.join('+');
  if (r.ones >= 2) return '1+1';
  if (r.double) return `${r.sum / 2}+${r.sum / 2}`;
  return String(r.sum);
}
