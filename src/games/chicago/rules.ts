/** Chicago has no settings: 11 rounds, aiming for 2 up to 12. */
export type ChicagoOptions = Record<string, never>;

export interface ChicagoEntry {
  /** Rolled the round's number. */
  hit: boolean;
  /** Faces, when rolled with the on-screen dice. */
  roll: number[] | null;
}

export interface ChicagoRound {
  done: boolean;
}

export const ROUNDS = 11;

export const defaultOptions = (): ChicagoOptions => ({});
export const emptyEntry = (): ChicagoEntry => ({ hit: false, roll: null });
export const emptyRound = (): ChicagoRound => ({ done: false });

/** The total to roll in round `index` (0-based): 2 in the first round, 12 in the last. */
export const targetOf = (index: number) => index + 2;

/** How many of the 36 two-dice rolls make `n`. */
export const waysTo = (n: number) => Math.max(0, 6 - Math.abs(7 - n));

export const score = (e: ChicagoEntry, index: number): number => (e.hit ? targetOf(index) : 0);

/** Seat of whoever rolls next with the on-screen dice: everyone rolls once, in seat order, every round. -1 when all have. */
export const rollerSeat = (entries: ChicagoEntry[]): number => entries.findIndex((e) => e.roll === null);
