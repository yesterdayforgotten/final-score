import type { GameDefinition } from '../types';
import Art from './Art.svelte';
import Options from './Options.svelte';
import RoundEntry from './RoundEntry.svelte';
import { defaultOptions, diceOf, emptyEntry, emptyRound, isRace, roundsOf, score, targetOf, type ChicagoEntry, type ChicagoOptions } from './rules';

export const chicago: GameDefinition<ChicagoOptions, ChicagoEntry> = {
  id: 'chicago',
  name: 'Chicago',
  theme: 't-chicago',
  themeColor: { light: '#2a86c4', dark: '#0e2a40' },
  titleFont: 'var(--f-chicago)',
  defaultOptions,
  emptyEntry,
  firstData: emptyRound,
  score: (e, index, o) => score(e, index, o),
  roundComplete: (round) => round.data?.done === true,
  isOver: (game, completed) => completed >= roundsOf(game.options),
  roundLabel: (index, o) => `Round ${index + 1} of ${roundsOf(o)} · roll ${targetOf(index, o)}`,
  optionsTag: (o) => `${diceOf(o)} to ${diceOf(o) * 6}${isRace(o) ? ' · race' : ''}`,
  cellDetail: (e) => (e.roll ? `rolled ${e.roll.reduce((a, f) => a + f, 0)}` : e.hit ? 'hit' : ''),
  progress: { kind: 'rounds', maxRounds: roundsOf },
  RoundEntry,
  Options,
  Art,
  minPlayers: 2,
  maxPlayers: 12,
};
