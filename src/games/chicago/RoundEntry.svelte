<script lang="ts">
  import Avatar from '../../components/Avatar.svelte';
  import Dice from '../../components/Dice.svelte';
  import Flash, { type FlashMsg } from '../../components/Flash.svelte';
  import Icon from '../../components/Icon.svelte';
  import { haptics } from '../../lib/haptics';
  import type { RoundEntryProps } from '../types';
  import { diceOf, isRace, makes, outcomes, raceSeat, rollerSeat, roundsOf, targetOf, waysTo, type ChicagoEntry, type ChicagoOptions, type ChicagoRound } from './rules';

  let { game, round = $bindable(), players, before, editing, onchange, onnext }: RoundEntryProps<ChicagoOptions, ChicagoEntry> = $props();

  const MODE_KEY = 'fs.chicago.dice';
  let mode = $state<'dice' | 'keypad'>(readMode());
  let faces = $state<number[]>([3, 4, 5]);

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

  const dice = $derived(diceOf(game.options));
  const race = $derived(isRace(game.options));
  const rounds = $derived(roundsOf(game.options));
  const t = $derived(targetOf(round.index, game.options));
  const ways = $derived(waysTo(t, dice));
  const pct = $derived((ways / outcomes(dice)) * 100);
  const entries = $derived(players.map((p) => round.entries[p.id]));
  const hits = $derived(entries.filter((e) => e.hit).length);
  const data = $derived((round.data ?? {}) as ChicagoRound & { history?: { seat: number; faces: number[] }[] });
  const history = $derived(data.history ?? []);
  // Race: round the table from this round's first roller until someone hits. Otherwise everyone once, in seat order.
  const seat = $derived(race ? (hits ? -1 : raceSeat(round.index, history.length, players.length)) : rollerSeat(entries));
  const roller = $derived(mode === 'dice' && seat >= 0 ? players[seat] : null);
  const last = $derived(round.index + 1 >= rounds);

  let flash = $state<FlashMsg | null>(null);
  let flashTimer: ReturnType<typeof setTimeout> | undefined;

  function toggle(pid: string) {
    const e = round.entries[pid];
    const on = !e.hit;
    // In a race only one player scores.
    if (race && on) for (const p of players) round.entries[p.id].hit = false;
    e.hit = on;
    haptics.tap();
    onchange();
  }

  function rolled(...f: number[]) {
    if (!roller) return;
    // Recording the roll moves `roller` on to the next player.
    const name = roller.name;
    const s = seat;
    const e = round.entries[roller.id];
    const sum = f.reduce((a, x) => a + x, 0);
    e.roll = f;
    e.hit = makes(f, t);
    if (race) round.data = { ...data, history: [...history, { seat: s, faces: f }], rolls: history.length + 1 };
    if (e.hit) haptics.bonus();
    else haptics.land();
    flash = { id: (flash?.id ?? 0) + 1, big: dice === 3 ? f.join(' ') : String(sum), sub: e.hit ? `${name} scores ${t}!` : `${name} misses`, tone: e.hit ? 'good' : 'add' };
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => (flash = null), 1100);
    onchange();
  }

  function undoRoll() {
    if (race) {
      const h = history.at(-1);
      if (!h) return;
      const rest = history.slice(0, -1);
      const e = round.entries[players[h.seat].id];
      e.hit = false;
      e.roll = rest.findLast((x) => x.seat === h.seat)?.faces ?? null;
      round.data = { ...data, history: rest, rolls: rest.length };
      haptics.tap();
      onchange();
      return;
    }
    // Rolls go in seat order, so the most recent is the last seat that has one.
    const all = players.map((p) => round.entries[p.id]);
    const s = all.findLastIndex((e) => e.roll !== null);
    if (s < 0) return;
    all[s].roll = null;
    all[s].hit = false;
    haptics.tap();
    onchange();
  }

  function finish() {
    round.data = { ...(round.data ?? {}), done: true };
    onchange();
    onnext();
  }

  // The fixed pad covers the bottom of the screen; leave room to scroll past it.
  let padH = $state(100);
</script>

<div class="card lift tgt">
  <small>Round {round.index + 1} of {rounds}{race ? ' · first to roll it' : ''}</small>
  <b>Roll <span class="num">{t}</span></b>
  <span class="odds">{ways} {ways === 1 ? 'way' : 'ways'} in {outcomes(dice)} · {pct < 1 ? pct.toFixed(1) : Math.round(pct)}% a roll</span>
</div>

<div class="sec">
  {#if race}<span>Who rolled {t} first?</span><span class:ok={hits > 0}>{hits ? 'Got it' : history.length ? `${history.length} ${history.length === 1 ? 'roll' : 'rolls'} so far` : 'Only they score'}</span>
  {:else}<span>Who rolled {t}?</span><span class:ok={hits > 0}>{hits} {hits === 1 ? 'hit' : 'hits'} · blank = miss</span>{/if}
</div>

<div class="card plist">
  {#each players as p (p.id)}
    {@const e = round.entries[p.id]}
    <div class="pc" class:up={roller?.id === p.id}>
      <div class="pc-h">
        <Avatar player={p} size={32} />
        <div class="who">
          <span class="nm"><span class="t">{p.name}</span>{#if roller?.id === p.id}<span class="upnext">Rolling</span>{/if}</span>
          <span class="sub num">{(before[p.id] ?? 0) + (e.hit ? t : 0)} total{#if e.roll}{' · '}rolled {e.roll.length > 2 ? e.roll.join(' ') : e.roll[0] + e.roll[1]}{/if}</span>
        </div>
        <button class="hitb" class:on={e.hit} aria-pressed={e.hit} aria-label="{p.name} rolled {t}" onclick={() => toggle(p.id)}>
          {#if e.hit}<Icon name="check" size={16} stroke={3} />+{t}{:else}Hit{/if}
        </button>
      </div>
    </div>
  {/each}
</div>

<div class="spacer" aria-hidden="true" style:height="max(0px, calc({padH}px - 106px - var(--safe-bottom)))"></div>

<Flash {flash} font="var(--f-chicago)" />

<div class="pad" bind:clientHeight={padH}>
  <div class="bar">
    <div class="mode" role="radiogroup" aria-label="Dice">
      <button role="radio" aria-checked={mode === 'dice'} class:on={mode === 'dice'} onclick={() => setMode('dice')}>On-screen dice</button>
      <button role="radio" aria-checked={mode === 'keypad'} class:on={mode === 'keypad'} onclick={() => setMode('keypad')}>My dice</button>
    </div>
    {#if mode === 'dice'}
      <button class="undo" disabled={race ? !history.length : !entries.some((e) => e.roll)} onclick={undoRoll}><Icon name="repeat" size={15} stroke={2.4} />Undo</button>
    {/if}
  </div>
  {#if roller}
    <p class="who-rolls"><b>{roller.name}'s roll</b>{race ? ` · roll ${history.length + 1}` : ' · tap the dice'}</p>
    <Dice bind:faces count={dice} onroll={rolled} />
  {:else}
    <button class="cta next" onclick={finish}>
      {#if editing}Done{:else if last}Finish game{:else}Next round<Icon name="next" size={18} stroke={2.4} />{/if}
    </button>
  {/if}
</div>

<style>
  .tgt { margin-top: 4px; padding: 12px 16px 14px; display: flex; flex-direction: column; align-items: center; text-align: center; }
  .tgt small { font: 700 11.5px var(--f-ui); letter-spacing: .12em; text-transform: uppercase; color: var(--p-muted); }
  .tgt b { font: 800 40px var(--f-chicago); line-height: 1.05; text-transform: uppercase; letter-spacing: .02em; }
  .tgt b span { color: var(--p-accent-text); font-size: 64px; vertical-align: -6px; margin-left: 4px; }
  .odds { font: 600 12.5px var(--f-ui); color: var(--p-muted); }
  .pc.up { background: var(--p-accent-soft); }
  .upnext { flex: none; font: 800 10px var(--f-ui); letter-spacing: .06em; text-transform: uppercase; padding: 2px 7px; border-radius: 999px; background: var(--p-accent); color: #fff; }
  .hitb { width: 84px; height: 44px; flex: none; border-radius: 12px; display: flex; align-items: center; justify-content: center; gap: 4px; font: 800 16px var(--f-ui); background: var(--p-track); color: var(--p-muted); transition: background .15s, color .15s; }
  .hitb.on { background: var(--p-good); color: #fff; }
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
  .next { flex: none; }
  .who-rolls { margin: 0 0 -6px; text-align: center; font: 600 13px var(--f-ui); color: var(--p-muted); }
  .who-rolls b { color: var(--p-fg); font-weight: 800; }
</style>
