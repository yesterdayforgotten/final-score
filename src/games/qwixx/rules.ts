export type Color = 'red' | 'yellow' | 'green' | 'blue';
export const COLORS: Color[] = ['red', 'yellow', 'green', 'blue'];

export type QwixxOptions = Record<string, never>;

export interface QwixxEntry {
  /** 'sheet': tap numbers on a digital scoresheet; 'counts': enter crosses per row. */
  mode: 'sheet' | 'counts';
  /** Sheet mode: crossed cells per row, as positions 0–10 (left to right on the printed sheet). */
  marks: Record<Color, number[]>;
  /** Counts mode: crosses per row, not counting a lock. */
  counts: Record<Color, number>;
  /** Counts mode: rows this player locked. */
  locked: Record<Color, boolean>;
  penalties: number;
}

export const LAST = 10;
export const MIN_TO_LOCK = 5;
export const MAX_PENALTIES = 4;
export const PENALTY = 5;

/** Numbers along a row: red and yellow run 2–12, green and blue 12–2. */
export const rowNumbers = (c: Color) => {
  const up = Array.from({ length: 11 }, (_, i) => i + 2);
  return c === 'red' || c === 'yellow' ? up : up.reverse();
};

const perColor = <T,>(f: () => T) => Object.fromEntries(COLORS.map((c) => [c, f()])) as Record<Color, T>;

export const defaultOptions = (): QwixxOptions => ({});
export const emptyEntry = (): QwixxEntry => ({
  mode: 'sheet',
  marks: perColor(() => [] as number[]),
  counts: perColor(() => 0),
  locked: perColor(() => false),
  penalties: 0,
});

/** Points for n crosses in a row: 1, 3, 6, 10, 15 … (n·(n+1)/2). */
export const rowPoints = (n: number) => (n * (n + 1)) / 2;

/** Did this player lock row c? */
export const lockedBy = (e: QwixxEntry, c: Color) => (e.mode === 'sheet' ? e.marks[c].includes(LAST) : e.locked[c]);

/** Crosses counted for scoring in row c (a lock adds one more). */
export function crosses(e: QwixxEntry, c: Color): number {
  const base = e.mode === 'sheet' ? e.marks[c].length : e.counts[c];
  return base + (lockedBy(e, c) ? 1 : 0);
}

export const rowScore = (e: QwixxEntry, c: Color) => rowPoints(crosses(e, c));

export const score = (e: QwixxEntry) => COLORS.reduce((a, c) => a + rowScore(e, c), 0) - PENALTY * e.penalties;

/** Rows locked by anyone at the table. */
export const lockedRows = (entries: QwixxEntry[]) => COLORS.filter((c) => entries.some((e) => lockedBy(e, c)));

/** The game ends once two rows are locked or anyone has taken all four penalties. */
export const gameOver = (entries: QwixxEntry[]) => lockedRows(entries).length >= 2 || entries.some((e) => e.penalties >= MAX_PENALTIES);

/** Can `pos` follow these crosses in a row? Left to right only, and the last number needs 5 crosses first. */
export function canFollow(marks: number[], pos: number): boolean {
  const last = marks.length ? Math.max(...marks) : -1;
  if (pos <= last) return false;
  if (pos === LAST) return marks.length >= MIN_TO_LOCK;
  return true;
}

/** Can position `pos` be crossed in row c? Left to right only, the last number needs 5 crosses, and not once the row is locked. */
export function canMark(e: QwixxEntry, c: Color, pos: number, rowLocked: boolean): boolean {
  if (rowLocked && !e.marks[c].includes(LAST)) return false;
  return canFollow(e.marks[c], pos);
}

/* ---- Turns with the on-screen dice ---- */

export type DieId = 'w1' | 'w2' | Color;
export type Faces = Record<DieId, number>;
/** A cross made from this roll. */
export interface Pick {
  c: Color;
  pos: number;
}

/**
 * The turn in play. Whoever rolls may cross the white sum and then one white + coloured die; everyone else may
 * cross the white sum. A roller who crosses nothing takes a penalty.
 */
export interface QwixxTurn {
  /** Turns finished so far; the roller is seat n mod players. */
  n: number;
  faces: Faces | null;
  /** Rows already locked when the dice were rolled. */
  locked: Color[];
  /** White-sum crosses from this roll, by player id. */
  white: Record<string, Pick>;
  /** The roller's white + coloured die cross. */
  color: Pick | null;
}

export const newTurn = (n = 0): QwixxTurn => ({ n, faces: null, locked: [], white: {}, color: null });

/** Where `sum` sits in row c. */
export const posOf = (c: Color, sum: number) => rowNumbers(c).indexOf(sum);

const without = (marks: number[], p: Pick | null | undefined, c: Color) => (p && p.c === c ? marks.filter((m) => m !== p.pos) : marks);

/** Rows whose coloured die is out: locked before the roll, or locked by a white-sum cross this roll. */
export const deadColors = (t: QwixxTurn): Color[] => [
  ...new Set([...t.locked, ...Object.values(t.white).filter((p) => p.pos === LAST).map((p) => p.c)]),
];

/** White-sum crosses this player could make (or keep) from the roll. */
export function whiteOptions(e: QwixxEntry, id: string, t: QwixxTurn, isRoller: boolean): Pick[] {
  if (!t.faces || e.mode !== 'sheet') return [];
  const sum = t.faces.w1 + t.faces.w2;
  const mine = t.white[id];
  const col = isRoller ? t.color : null;
  const out: Pick[] = [];
  for (const c of COLORS) {
    if (t.locked.includes(c)) continue;
    const pos = posOf(c, sum);
    const base = without(without(e.marks[c], mine, c), col, c);
    if (!canFollow(base, pos)) continue;
    // The white sum is crossed first, so the roller's coloured cross must still fit after it.
    if (col && col.c === c && !canFollow([...base, pos], col.pos)) continue;
    out.push({ c, pos });
  }
  return out;
}

/** White + coloured die crosses the roller could make (or keep), after any white-sum cross. */
export function colorOptions(e: QwixxEntry, t: QwixxTurn): Pick[] {
  if (!t.faces || e.mode !== 'sheet') return [];
  const dead = deadColors(t);
  const out: Pick[] = [];
  for (const c of COLORS) {
    if (dead.includes(c)) continue;
    const base = without(e.marks[c], t.color, c);
    for (const w of [t.faces.w1, t.faces.w2]) {
      const pos = posOf(c, w + t.faces[c]);
      if (out.some((p) => p.c === c && p.pos === pos)) continue;
      if (canFollow(base, pos)) out.push({ c, pos });
    }
  }
  return out;
}
