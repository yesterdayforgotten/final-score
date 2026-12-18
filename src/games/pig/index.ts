import type { GameDefinition } from '../types';
import Art from './Art.svelte';
import Options from './Options.svelte';
import RoundEntry from './RoundEntry.svelte';
import { defaultOptions, isBig, emptyEntry, emptyRound, isOver, recompute, roundComplete, score, type PigEntry, type PigOptions } from './rules';

/** Each round, every player takes one turn in seat order. */
export const pig: GameDefinition<PigOptions, PigEntry> = {
  id: 'pig',
  name: 'Pig',
  theme: 't-pig',
  themeColor: { light: '#7a4a2c', dark: '#3a2216' },
  titleFont: 'var(--f-pig)',
  defaultOptions,
  emptyEntry,
  firstData: emptyRound,
  score: (e, _i, o) => score(e, o),
  roundComplete,
  isOver: (game, _completed, totals, rounds) => isOver(game, totals, rounds),
  recompute,
  roundLabel: (index, o) => `Round ${index + 1} · first to ${o.target}`,
  optionsTag: (o) => `${isBig(o) ? 'Big Pig' : o.dice === 2 ? 'Two dice' : 'One die'} · to ${o.target}`,
  cellDetail: (e) => (e.end === 'pig' ? 'rolled 1' : e.end === 'wipe' ? '1+1' : e.end === 'held' ? `${e.rolls.length} ${e.rolls.length === 1 ? 'roll' : 'rolls'}` : ''),
  progress: { kind: 'target', target: (o) => o.target },
  RoundEntry,
  Options,
  midGameOptions: true,
  Art,
  minPlayers: 2,
  maxPlayers: 10,
};
