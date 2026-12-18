<script lang="ts">
  import Avatar from '../../components/Avatar.svelte';
  import Dice from '../../components/Dice.svelte';
  import Flash, { type FlashMsg } from '../../components/Flash.svelte';
  import Icon from '../../components/Icon.svelte';
  import { haptics } from '../../lib/haptics';
  import type { RoundEntryProps } from '../types';
  import { currentSeat, finishOf, isBig, isOver, lastTurns, rollEffect, rollFromDice, rollLabel, rollPoints, score, turnTotal, type PigEntry, type PigOptions, type PigRoll } from './rules';

  let { game, round = $bindable(), players, before, rounds: allRounds, editing, onchange, onnext }: RoundEntryProps<PigOptions, PigEntry> = $props();

  const MODE_KEY = 'fs.pig.dice';
  let mode = $state<'dice' | 'keypad'>(readMode());
  let faces = $state<number[]>([5, 3]);

  function readMode(): 'dice' | 'keypad' {
    try {
      return localStorage.getItem(MODE_KEY) === 'dice' ? 'dice' : 'keypad';
    } catch {
      return 'keypad';
    }
  }

  function setMode(m: 'dice' | 'keypad') {
    mode = m;
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {
      /* private mode */
    }
  }

  const dice = $derived(game.options.dice === 2 ? 2 : 1);
  const target = $derived(game.options.target);
  const big = $derived(isBig(game.options));
  const finish = $derived(finishOf(game.options));
  // Every round so far, with this one as it stands now.
  const sofar = $derived([...allRounds.filter((r) => r.index !== round.index), round]);
  const last = $derived(finish === 'last' ? lastTurns(game, sofar) : { reached: false, left: 0 });
  const entries = $derived(players.map((p) => round.entries[p.id]));
  const seat = $derived(round.data?.done ? -1 : currentSeat(entries));
  const roller = $derived(seat >= 0 ? players[seat] : null);
  const cur = $derived(roller ? round.entries[roller.id] : null);
  const tt = $derived(cur ? turnTotal(cur, big) : 0);
  const over = $derived(roller === null);
  // Game totals including turns finished this round.
  const live = $derived(Object.fromEntries(players.map((p) => [p.id, (before[p.id] ?? 0) + (score(round.entries[p.id], game.options) ?? 0)])));
  const ending = $derived(over && !editing && isOver(game, live, sofar));
  const reached = $derived(players.filter((p) => live[p.id] >= target));
  const canUndo = $derived(entries.some((e) => e.rolls.length > 0));
  const mine = $derived(roller ? before[roller.id] ?? 0 : 0);

  // Big confirmation of each roll, shown over everything for about a second.
  let flash = $state<FlashMsg | null>(null);
  let flashTimer: ReturnType<typeof setTimeout> | undefined;

  function showFlash(big: string, sub: string, tone: FlashMsg['tone']) {
    flash = { id: (flash?.id ?? 0) + 1, big, sub, tone };
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => (flash = null), 1100);
  }

  /** Last-turns rule: end the round as soon as everyone else has had their last turn. */
  function checkLast() {
    if (finish !== 'last') return;
    const l = lastTurns(game, [...allRounds.filter((r) => r.index !== round.index), round]);
    if (l.reached && l.left === 0) round.data = { ...(round.data ?? {}), done: true };
  }

  function addRoll(r: PigRoll) {
    if (!roller || !cur) return;
    // Hold on to this player's entry: ending the turn moves `roller` and `cur` on.
    const e = cur;
    const name = roller.name;
    const had = mine;
    e.rolls = [...e.rolls, r];
    const effect = rollEffect(r, dice, big);
    if (effect === 'wipe') {
      e.lost = Math.max(0, had);
      e.end = 'wipe';
      haptics.bust();
      showFlash('1+1', e.lost ? `Snake eyes! ${name} loses ${e.lost}` : 'Snake eyes! Turn over', 'bad');
    } else if (effect === 'pig') {
      e.end = 'pig';
      haptics.bust();
      showFlash(dice === 2 ? 'A 1' : '1', 'Pig! Turn over', 'bad');
    } else {
      const pts = rollPoints(r, big);
      if (big && r.ones >= 2) haptics.bonus();
      else haptics.land();
      const what = big && r.ones >= 2 ? 'Snake eyes! ' : big && r.double ? 'Doubles! ' : '';
      showFlash(`+${pts}`, `${what}Turn total ${turnTotal(e, big)}`, 'add');
    }
    if (e.end) checkLast();
    onchange();
  }

  function hold() {
    if (!roller || !cur || tt <= 0) return;
    // Read everything first: ending the turn moves `roller`, `cur` and `tt` on to the next player.
    const name = roller.name;
    const points = tt;
    const total = mine + points;
    const first = total >= target && !last.reached;
    cur.end = 'held';
    // Classic rules: the first to reach the target wins straight away.
    if (finish === 'now' && total >= target) round.data = { ...(round.data ?? {}), done: true };
    checkLast();
    haptics.confirm();
    showFlash(
      `+${points}`,
      first && finish === 'last' ? `${name} reaches ${total}! Last turns` : total >= target ? `${name} reaches ${total}!` : `${name} holds · ${total}`,
      'good',
    );
    onchange();
  }

  /** Take back the last roll or hold, even if it ended someone's turn. */
  function undo() {
    if (round.data?.done) round.data.done = false;
    const all = players.map((p) => round.entries[p.id]);
    const s = currentSeat(all);
    if (s >= 0 && all[s].rolls.length) {
      all[s].rolls = all[s].rolls.slice(0, -1);
    } else {
      const prev = s === -1 ? all.length - 1 : s - 1;
      if (prev < 0) return;
      const e = all[prev];
      if (e.end !== 'held') e.rolls = e.rolls.slice(0, -1);
      e.end = null;
      e.lost = 0;
    }
    const last = all.flatMap((e) => e.rolls).at(-1);
    if (last?.dice) faces = last.dice;
    haptics.tap();
    onchange();
  }

  function status(pid: string): { text: string; tone: string } {
    const e = round.entries[pid];
    if (e.end === 'held') return { text: `+${turnTotal(e, big)}`, tone: 'good' };
    if (e.end === 'pig') return { text: 'Rolled a 1', tone: 'bad' };
    if (e.end === 'wipe') return { text: `Snake eyes −${e.lost}`, tone: 'bad' };
    if (roller?.id === pid) return { text: 'Rolling', tone: 'now' };
    const left = target - live[pid];
    return left <= 0 ? { text: `Reached ${target}`, tone: 'good' } : { text: `${left} to go`, tone: '' };
  }

  const ONE_DIE_KEYS = [1, 2, 3, 4, 5, 6];
  const TWO_DICE_KEYS = [4, 5, 6, 7, 8, 9, 10, 11, 12];

  // The fixed pad covers the bottom of the screen; leave room to scroll past it.
  let padH = $state(220);
</script>

<div class="card lift turn" class:done={over}>
  {#if roller}
    <div class="th">
      <Avatar player={roller} size={40} ring />
      <div class="tw">
        <small class="num">{mine} · {Math.max(0, target - mine)} to win</small>
        <b>{roller.name}'s turn</b>
      </div>
      <div class="tt">
        <small>Turn</small>
        <span class="num">{tt}</span>
      </div>
    </div>
    {#if cur?.rolls.length}
      <div class="hist" aria-label="Rolls this turn">
        {#each cur.rolls as r}<span class="rc">{rollLabel(r)}</span>{/each}
      </div>
    {/if}
    <p class="hint">
      {#if last.reached}<b class="lt">Last turn{last.left > 1 ? ` · ${last.left} to go` : ''}</b>{' · '}{/if}
      {#if tt > 0}Hold now for <b class="num">{mine + tt}</b>{mine + tt >= target ? (finish === 'now' ? ': that wins!' : ': that reaches it!') : ''}
      {:else if big}Roll both dice: a 1 ends the turn; doubles count double, double 1s are 25
      {:else if dice === 2}Roll both dice: a 1 ends the turn, double 1s lose everything
      {:else}Roll the die: a 1 ends the turn and loses its points{/if}
    </p>
  {:else}
    <div class="fin">
      {#if reached.length}
        <b>{reached.map((p) => p.name).join(' & ')} {reached.length === 1 ? 'reaches' : 'reach'} {target}!</b>
        <span>{ending ? 'Game over' : last.reached ? `Round over · last turns continue (${last.left} to go)` : 'Round over'}</span>
      {:else}
        <b>Round {round.index + 1} done</b>
        <span>Everyone has had a turn</span>
      {/if}
    </div>
  {/if}
</div>

<div class="sec"><span>Round {round.index + 1}</span><span>First to {target}</span></div>
<div class="grid">
  {#each players as p (p.id)}
    {@const st = status(p.id)}
    <div class="pl card" class:rolling={roller?.id === p.id} class:out={round.entries[p.id].end === 'pig' || round.entries[p.id].end === 'wipe'}>
      <Avatar player={p} size={30} />
      <span class="who">
        <span class="l1"><span class="nm">{p.name}</span><span class="tot num">{live[p.id]}</span></span>
        <span class="st num {st.tone}">{#if st.tone === 'good' && round.entries[p.id].end === 'held'}<Icon name="check" size={12} stroke={3} />{/if}{st.text}</span>
      </span>
    </div>
  {/each}
</div>

<!-- The screen already leaves 104px + safe area (and a 10px gap) below the content; top that up to the pad height. -->
<div class="spacer" aria-hidden="true" style:height="max(0px, calc({padH}px - 106px - var(--safe-bottom)))"></div>

<Flash {flash} font="var(--f-pig)" />

<div class="pad" bind:clientHeight={padH}>
  {#if over}
    <div class="row">
      {#if canUndo}<button class="cta alt" aria-label="Undo the last turn" onclick={undo}><Icon name="back" size={18} stroke={2.4} /></button>{/if}
      <button class="cta" onclick={onnext}>
        {#if editing}Done{:else if ending}Finish game{:else}Next round<Icon name="next" size={18} stroke={2.4} />{/if}
      </button>
    </div>
  {:else}
    <div class="bar">
      <div class="mode" role="radiogroup" aria-label="Dice">
        <button role="radio" aria-checked={mode === 'dice'} class:on={mode === 'dice'} onclick={() => setMode('dice')}>On-screen {dice === 1 ? 'die' : 'dice'}</button>
        <button role="radio" aria-checked={mode === 'keypad'} class:on={mode === 'keypad'} onclick={() => setMode('keypad')}>My {dice === 1 ? 'die' : 'dice'}</button>
      </div>
      <button class="undo" disabled={!canUndo} onclick={undo}><Icon name="repeat" size={15} stroke={2.4} />Undo</button>
    </div>
    {#if mode === 'dice'}
      <Dice count={dice} bind:faces onroll={(...f) => addRoll(rollFromDice(f))} />
    {:else if dice === 1}
      <div class="keys">
        {#each ONE_DIE_KEYS as k}
          <button class="key num" class:one={k === 1} aria-label={k === 1 ? 'Rolled a 1' : `Rolled ${k}`} onclick={() => addRoll({ sum: k, ones: k === 1 ? 1 : 0 })}>{k}</button>
        {/each}
      </div>
    {:else}
      <div class="keys">
        {#each TWO_DICE_KEYS as k}
          <button class="key num" aria-label="Rolled {k}" onclick={() => addRoll({ sum: k, ones: 0 })}>{k}</button>
        {/each}
        <button class="key one" aria-label="Rolled a single 1" onclick={() => addRoll({ sum: 1, ones: 1 })}>A 1</button>
        <button class="key one two" class:good={big} aria-label="Rolled double 1s" onclick={() => addRoll({ sum: 2, ones: 2 })}>1 + 1</button>
        {#if big}
          {#each [2, 3, 4, 5, 6] as d}
            <button class="key dbl num" aria-label="Rolled double {d}s" onclick={() => addRoll({ sum: d * 2, ones: 0, double: true })}>{d}+{d}</button>
          {/each}
          <span class="dlab">doubles ×2</span>
        {/if}
      </div>
    {/if}
    <button class="cta hold" disabled={tt <= 0} onclick={hold}>
      {#if tt > 0}Hold · bank {tt}{:else}Roll to start the turn{/if}
    </button>
  {/if}
</div>

<style>
  .turn { margin-top: 4px; padding: 12px 14px 12px; display: flex; flex-direction: column; gap: 8px; }
  .th { display: flex; align-items: center; gap: 10px; }
  .tw { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .tw small { font: 700 12px var(--f-ui); color: var(--p-muted); }
  .tw b { font: 800 20px var(--f-ui); letter-spacing: -.02em; line-height: 1.15; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tt { display: flex; flex-direction: column; align-items: flex-end; }
  .tt small { font: 700 11px var(--f-ui); letter-spacing: .12em; text-transform: uppercase; color: var(--p-muted); }
  .tt span { font: 400 46px var(--f-pig); line-height: 1; color: var(--p-accent-text); }
  .hist { display: flex; flex-wrap: wrap; gap: 4px; }
  .rc { font: 700 12px var(--f-ui); padding: 2px 8px; border-radius: 999px; background: var(--p-track); color: var(--p-fg); font-variant-numeric: tabular-nums; }
  .hint { margin: 0; font: 600 12.5px var(--f-ui); color: var(--p-muted); }
  .hint b { color: var(--p-fg); }
  .fin { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 4px 0; }
  .fin b { font: 400 26px var(--f-pig); color: var(--p-accent-text); letter-spacing: .01em; }
  .fin span { font: 600 13px var(--f-ui); color: var(--p-muted); }

  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .pl { display: flex; align-items: center; gap: 8px; padding: 7px 10px 7px 8px; border-radius: 16px; min-height: 50px; }
  .pl.rolling { box-shadow: inset 0 0 0 2px var(--p-accent), var(--p-shadow); }
  .pl.out { opacity: .7; }
  .who { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .l1 { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
  .nm { flex: 1; min-width: 0; font: 700 14.5px var(--f-ui); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tot { flex: none; font: 800 14px var(--f-ui); }
  .st { font: 600 11.5px var(--f-ui); color: var(--p-muted); display: flex; align-items: center; gap: 2px; white-space: nowrap; overflow: hidden; }
  .st.good { color: var(--p-good); font-weight: 800; }
  .st.bad { color: var(--p-bad); font-weight: 700; }
  .st.now { color: var(--p-accent-text); font-weight: 800; }

  .pad {
    position: fixed; left: 0; right: 0; bottom: 0; z-index: 3;
    padding: 12px var(--gutter-r) calc(14px + var(--safe-bottom)) var(--gutter-l);
    background: var(--p-surface); border-radius: 26px 26px 0 0; box-shadow: 0 -12px 30px -16px rgba(0,0,0,.35);
    display: flex; flex-direction: column; gap: 10px;
  }
  .bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .mode { display: grid; grid-template-columns: 1fr 1fr; padding: 3px; gap: 3px; background: var(--p-track); border-radius: 12px; }
  .mode button { height: 32px; padding: 0 12px; border-radius: 9px; font: 600 13px var(--f-ui); color: var(--p-muted); white-space: nowrap; }
  .mode button.on { background: var(--p-thumb); color: var(--p-on-thumb); font-weight: 800; box-shadow: 0 2px 6px rgba(0,0,0,.12); }
  .undo { display: flex; align-items: center; gap: 5px; font: 700 13.5px var(--f-ui); color: var(--p-accent-text); padding: 8px 6px; }
  .undo:disabled { opacity: .35; }
  .keys { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }
  .key { height: 48px; border-radius: 13px; background: var(--p-track); font: 700 19px var(--f-ui); color: var(--p-fg); }
  .key:active { transform: scale(.96); }
  .key.one { background: var(--p-bad-soft); color: var(--p-bad); font-size: 16px; }
  .key.two { grid-column: span 2; }
  .key.one.good { background: var(--p-good-soft, var(--p-track)); color: var(--p-good); }
  .key.dbl { font-size: 15px; background: var(--p-accent-soft); color: var(--p-accent-text); }
  .dlab { align-self: center; text-align: center; font: 700 10.5px var(--f-ui); color: var(--p-muted); line-height: 1.1; }
  .lt { color: var(--p-accent-text) !important; }
  .hold { flex: none; }
  .row { display: flex; gap: 10px; }
</style>
