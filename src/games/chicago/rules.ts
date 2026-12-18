export interface ChicagoOptions {
  /** Two dice, or three and use any two of them. Either way 11 rounds, 2 up to 12. */
  dice?: 2 | 3;
  /** First to roll it: players take turns rolling until someone hits, and only they score. */
  race?: boolean;
}

export interface ChicagoEntry {
  /** Rolled the round's number. */
  hit: boolean;
  /** Faces, when rolled with the on-screen dice (the latest roll, in a race). */
  roll: number[] | null;
}

export interface ChicagoRound {
  done: boolean;
  /** Race: on-screen rolls so far this round. */
  rolls?: number;
}

export const defaultOptions = (): ChicagoOptions => ({ dice: 2, race: false });
export const emptyEntry = (): ChicagoEntry => ({ hit: false, roll: null });
export const emptyRound = (): ChicagoRound => ({ done: false, rolls: 0 });

/** Games from before the options existed have none set. */
export const diceOf = (o: ChicagoOptions | undefined): 2 | 3 => (o?.dice === 3 ? 3 : 2);
export const isRace = (o: ChicagoOptions | undefined) => o?.race === true;

export const ROUNDS = 11;
export const roundsOf = (_o?: ChicagoOptions) => ROUNDS;

/** The total to roll in round `index` (0-based): 2 in the first round, 12 in the last. */
export const targetOf = (index: number, _o?: ChicagoOptions) => index + 2;

/** Does the roll make `n`? With three dice, any two of them may be used. */
export function makes(faces: number[], n: number): boolean {
  if (faces.length < 3) return faces.reduce((a, f) => a + f, 0) === n;
  return faces.some((a, i) => faces.some((b, j) => j > i && a + b === n));
}

const WAYS: Record<2 | 3, number[]> = { 2: [], 3: [] };
for (let n = 2; n <= 12; n++) {
  WAYS[2][n] = 0;
  WAYS[3][n] = 0;
  for (let a = 1; a <= 6; a++)
    for (let b = 1; b <= 6; b++) {
      if (a + b === n) WAYS[2][n]++;
      for (let c = 1; c <= 6; c++) if (makes([a, b, c], n)) WAYS[3][n]++;
    }
}

/** How many of the 36 (two dice) or 216 (three dice) rolls make `n`. */
export const waysTo = (n: number, dice: 2 | 3 = 2) => WAYS[dice === 3 ? 3 : 2][n] ?? 0;
export const outcomes = (dice: 2 | 3) => 6 ** dice;

export const score = (e: ChicagoEntry, index: number, o?: ChicagoOptions): number => (e.hit ? targetOf(index, o) : 0);

/** Seat of whoever rolls next with the on-screen dice: everyone rolls once, in seat order, every round. -1 when all have. */
export const rollerSeat = (entries: ChicagoEntry[]): number => entries.findIndex((e) => e.roll === null);

/** Race: the first roller moves one seat each round, then the dice go round the table until someone hits. */
export const raceSeat = (index: number, rolls: number, n: number) => (index + rolls) % n;
