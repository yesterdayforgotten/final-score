import type { Game, Round } from '../types';

export interface PigOptions {
  /** Points to win. */
  target: number;
  /** One die (classic) or two (a single 1 ends the turn, double 1s wipe your score). */
  dice: 1 | 2;
  /** Once someone reaches the target, the rest of the round still plays, so everyone has had the same number of turns. */
  equalTurns: boolean;
}

/** One roll. From the keypad with two dice only the total and how many 1s are known. */
export interface PigRoll {
  sum: number;
  ones: number;
  /** Faces, when rolled with the on-screen dice. */
  dice?: number[];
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
});

/** What a roll does: add to the turn, end it ("pig"), or wipe the player's score too. */
export function rollEffect(r: PigRoll, dice: 1 | 2): 'add' | TurnEnd {
  if (dice === 2 && r.ones >= 2) return 'wipe';
  return r.ones > 0 ? 'pig' : 'add';
}

/** Points piled up so far this turn (all lost if the turn ends on a 1). */
export const turnTotal = (e: PigEntry): number => e.rolls.reduce((a, r) => a + (r.ones ? 0 : r.sum), 0);

export function score(e: PigEntry): number | null {
  if (e.end === 'held') return turnTotal(e);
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

export const isOver = (game: Game<PigOptions>, totals: Record<string, number>): boolean =>
  game.playerIds.some((id) => (totals[id] ?? 0) >= game.options.target);

/** Double 1s cost whatever the player had before that turn; refresh it in case earlier rounds were edited. */
export function recompute(game: Game<PigOptions>, rounds: Round<PigEntry>[]) {
  const t: Record<string, number> = Object.fromEntries(game.playerIds.map((id) => [id, 0]));
  for (const r of [...rounds].sort((a, b) => a.index - b.index)) {
    for (const id of game.playerIds) {
      const e = r.entries[id];
      if (!e) continue;
      if (e.end === 'wipe') e.lost = Math.max(0, t[id]);
      t[id] += score(e) ?? 0;
    }
  }
}

export function rollLabel(r: PigRoll): string {
  if (r.dice && r.dice.length > 1) return r.dice.join('+');
  if (r.ones >= 2) return '1+1';
  return String(r.sum);
}
