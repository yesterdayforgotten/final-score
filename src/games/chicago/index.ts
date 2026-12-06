import type { GameDefinition } from '../types';
import Art from './Art.svelte';
import Options from './Options.svelte';
import RoundEntry from './RoundEntry.svelte';
import { defaultOptions, emptyEntry, emptyRound, ROUNDS, score, targetOf, type ChicagoEntry, type ChicagoOptions } from './rules';

export const chicago: GameDefinition<ChicagoOptions, ChicagoEntry> = {
  id: 'chicago',
  name: 'Chicago',
  theme: 't-chicago',
  themeColor: { light: '#2a86c4', dark: '#0e2a40' },
  titleFont: 'var(--f-chicago)',
  defaultOptions,
  emptyEntry,
  firstData: emptyRound,
  score: (e, index) => score(e, index),
  roundComplete: (round) => round.data?.done === true,
  isOver: (_game, completed) => completed >= ROUNDS,
  roundLabel: (index) => `Round ${index + 1} of ${ROUNDS} · roll ${targetOf(index)}`,
  optionsTag: () => '2 to 12',
  cellDetail: (e) => (e.roll ? `rolled ${e.roll[0] + e.roll[1]}` : e.hit ? 'hit' : ''),
  progress: { kind: 'rounds', maxRounds: () => ROUNDS },
  RoundEntry,
  Options,
  Art,
  minPlayers: 2,
  maxPlayers: 12,
};
