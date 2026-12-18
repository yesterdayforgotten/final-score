<script lang="ts">
  import Avatar from '../../components/Avatar.svelte';
  import Flash, { type FlashMsg } from '../../components/Flash.svelte';
  import Icon from '../../components/Icon.svelte';
  import Stepper from '../../components/Stepper.svelte';
  import Toggle from '../../components/Toggle.svelte';
  import { haptics } from '../../lib/haptics';
  import type { RoundEntryProps } from '../types';
  import QwixxDice from './QwixxDice.svelte';
  import {
    canFollow, canMark, colorOptions, COLORS, crosses, deadColors, gameOver, LAST, lockedBy, lockedRows, MAX_PENALTIES, newTurn, posOf,
    rowNumbers, rowScore, score, whiteOptions, type Color, type Faces, type Pick, type QwixxEntry, type QwixxOptions, type QwixxTurn,
  } from './rules';

  let { round = $bindable(), players, editing, onchange, onnext }: RoundEntryProps<QwixxOptions, QwixxEntry> = $props();

  $effect.pre(() => {
    if (!round.data) round.data = { done: false };
  });

  // svelte-ignore state_referenced_locally
  let open = $state<string | null>(players[0]?.id ?? null);
  const DICE_KEY = 'fs.qwixx.dice';
  let showDice = $state(readShow());

  function readShow() {
    try {
      return localStorage.getItem(DICE_KEY) === 'on';
    } catch {
      return false;
    }
  }
  function setShow(v: boolean) {
    showDice = v;
    try {
      localStorage.setItem(DICE_KEY, v ? 'on' : 'off');
    } catch {
      /* private mode */
    }
  }

  const entries = $derived(players.map((p) => round.entries[p.id]));
  const locked = $derived(lockedRows(entries));
  const over = $derived(gameOver(entries));

  /* ---- Turns with the on-screen dice ---- */

  const turn = $derived<QwixxTurn>(round.data?.turn ?? newTurn());
  const roller = $derived(players[turn.n % players.length]);
  // While the dice are out and rolled, only crosses this roll allows can be made.
  const live = $derived(showDice && !!turn.faces);
  const sum = $derived(turn.faces ? turn.faces.w1 + turn.faces.w2 : 0);
  const rollerPicked = $derived(!!turn.white[roller.id] || !!turn.color);
  const rollerCounts = $derived(round.entries[roller.id].mode !== 'sheet');

  function T(): QwixxTurn {
    if (!round.data.turn) round.data.turn = newTurn();
    return round.data.turn;
  }

  const same = (a: Pick | null | undefined, b: Pick) => !!a && a.c === b.c && a.pos === b.pos;
  const unmark = (e: QwixxEntry, p: Pick) => (e.marks[p.c] = e.marks[p.c].filter((m) => m !== p.pos));
  const mark = (e: QwixxEntry, p: Pick) => (e.marks[p.c] = [...e.marks[p.c], p.pos]);

  function rollDice(f: Faces) {
    const t = T();
    t.faces = f;
    t.locked = [...locked];
    t.white = {};
    t.color = null;
    onchange();
  }

  /** The roller's coloured cross can stop fitting when a white-sum cross changes (or a row locks): drop it then. */
  function checkColor(t: QwixxTurn) {
    const c = t.color;
    if (!c) return;
    const e = round.entries[roller.id];
    const base = e.marks[c.c].filter((m) => m !== c.pos);
    if (deadColors(t).includes(c.c) || !canFollow(base, c.pos)) {
      unmark(e, c);
      t.color = null;
    }
  }

  function pickWhite(pid: string, p: Pick) {
    const t = T();
    const e = round.entries[pid];
    const cur = t.white[pid];
    if (cur) unmark(e, cur);
    const { [pid]: _, ...rest } = t.white;
    if (same(cur, p)) t.white = rest;
    else {
      mark(e, p);
      t.white = { ...rest, [pid]: p };
    }
    checkColor(t);
    if (p.pos === LAST && !same(cur, p)) haptics.bonus();
    else haptics.tap();
    onchange();
  }

  function pickColor(p: Pick) {
    const t = T();
    const e = round.entries[roller.id];
    const cur = t.color;
    if (cur) unmark(e, cur);
    if (same(cur, p)) t.color = null;
    else {
      mark(e, p);
      t.color = p;
    }
    if (p.pos === LAST && !same(cur, p)) haptics.bonus();
    else haptics.tap();
    onchange();
  }

  let flash = $state<FlashMsg | null>(null);
  let flashTimer: ReturnType<typeof setTimeout> | undefined;

  function endTurn() {
    const t = T();
    const r = roller;
    const e = round.entries[r.id];
    if (!rollerPicked && !rollerCounts) {
      e.penalties = Math.min(MAX_PENALTIES, e.penalties + 1);
      haptics.confirm();
      flash = { id: (flash?.id ?? 0) + 1, big: '−5', sub: `${r.name} takes a penalty`, tone: 'bad' };
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => (flash = null), 1200);
    } else haptics.tap();
    round.data.turn = newTurn(t.n + 1);
    onchange();
  }

  /** A tap on a scoresheet while the dice are rolled: make (or take back) whichever cross this roll allows there. */
  function tapLive(pid: string, c: Color, pos: number) {
    const p = { c, pos };
    const e = round.entries[pid];
    const isR = pid === roller.id;
    if (same(turn.white[pid], p)) return pickWhite(pid, p);
    if (isR && same(turn.color, p)) return pickColor(p);
    const w = whiteOptions(e, pid, turn, isR).some((o) => same(o, p));
    const k = isR && colorOptions(e, turn).some((o) => same(o, p));
    // Fill the white-sum cross first, then the coloured one.
    if (w && (!turn.white[pid] || !k)) pickWhite(pid, p);
    else if (k) pickColor(p);
  }

  function liveOk(e: QwixxEntry, pid: string, c: Color, pos: number) {
    const p = { c, pos };
    const isR = pid === roller.id;
    return (
      same(turn.white[pid], p) ||
      (isR && same(turn.color, p)) ||
      whiteOptions(e, pid, turn, isR).some((o) => same(o, p)) ||
      (isR && colorOptions(e, turn).some((o) => same(o, p)))
    );
  }

  function tap(e: QwixxEntry, c: Color, pos: number) {
    const marks = e.marks[c];
    const last = marks.length ? Math.max(...marks) : -1;
    if (pos === last) {
      e.marks[c] = marks.filter((m) => m !== pos); // undo the latest cross
      haptics.tap();
    } else if (canMark(e, c, pos, locked.includes(c))) {
      e.marks[c] = [...marks, pos];
      if (pos === LAST) haptics.bonus();
      else haptics.tap();
    } else return;
    onchange();
  }

  function finish() {
    round.data.done = true;
    onchange();
    onnext();
  }
</script>

<div class="card lift dice">
  {#if showDice}
    <div class="th">
      <span class="tn">Turn {turn.n + 1} · round {Math.floor(turn.n / players.length) + 1}</span>
      <button class="hide" onclick={() => setShow(false)}>Hide dice</button>
    </div>
    <p class="roller"><Avatar player={roller} size={26} /><b>{roller.name}</b><span>{turn.faces ? 'rolled' : over ? '' : 'rolls'}</span></p>
    {#if !over || turn.faces}
      <QwixxDice faces={turn.faces} locked={turn.faces ? turn.locked : locked} onroll={rollDice} />
    {/if}
    {#if turn.faces}
      <div class="picks">
        <p class="ph2">White <b class="num">{sum}</b>: anyone may cross it in one row</p>
        {#each players as p (p.id)}
          {@const e = round.entries[p.id]}
          {@const isR = p.id === roller.id}
          {@const wo = whiteOptions(e, p.id, turn, isR)}
          <div class="pk" class:isr={isR}>
            <Avatar player={p} size={24} />
            <span class="pn">{p.name}</span>
            {#if e.mode !== 'sheet'}<small class="nb">Entering counts</small>
            {:else}
              <span class="chips">
                {#each COLORS as c}
                  {@const pk = { c, pos: posOf(c, sum) }}
                  {@const on = same(turn.white[p.id], pk)}
                  {@const ok = on || wo.some((o) => same(o, pk))}
                  <button class="chip {c}" class:on disabled={!ok} aria-pressed={on} aria-label="{p.name}: cross {c} {sum}" onclick={() => pickWhite(p.id, pk)}>{sum}</button>
                {/each}
              </span>
            {/if}
          </div>
          {#if isR && e.mode === 'sheet'}
            {@const co = colorOptions(e, turn)}
            <div class="pk isr more">
              <span class="pn">Then a white + coloured die</span>
              <span class="chips">
                {#each co as o (o.c + o.pos)}
                  {@const on = same(turn.color, o)}
                  <button class="chip {o.c}" class:on aria-pressed={on} aria-label="{p.name}: cross {o.c} {rowNumbers(o.c)[o.pos]}" onclick={() => pickColor(o)}>{rowNumbers(o.c)[o.pos]}</button>
                {:else}
                  <small class="nb">Nothing fits</small>
                {/each}
              </span>
            </div>
          {/if}
        {/each}
      </div>
      <button class="cta endturn" class:bad={!rollerPicked && !rollerCounts} onclick={endTurn}>
        {#if !rollerPicked && !rollerCounts}End turn · {roller.name} takes a penalty{:else}End {roller.name}'s turn<Icon name="next" size={18} stroke={2.4} />{/if}
      </button>
    {/if}
  {:else}
    <button class="showd" onclick={() => setShow(true)}><Icon name="cards" size={18} />Roll dice on screen</button>
  {/if}
</div>

{#if locked.length || over}
  <div class="status" class:over>
    {#if over}Game over: {locked.length >= 2 ? 'two rows locked' : 'someone took four penalties'}. Tap Finish game.
    {:else}Locked: {locked.join(', ')}. One more lock ends the game.{/if}
  </div>
{/if}

{#each players as p (p.id)}
  {@const e = round.entries[p.id]}
  {@const isOpen = open === p.id}
  <div class="card sheet" class:open={isOpen}>
    <button class="ph" onclick={() => (open = isOpen ? null : p.id)} aria-expanded={isOpen}>
      <Avatar player={p} />
      <span class="who"><b>{p.name}</b>
        <small class="mini">{#each COLORS as c}<i class={c}>{crosses(e, c)}</i>{/each}{#if e.penalties}<i class="pen">−{e.penalties * 5}</i>{/if}</small>
      </span>
      <span class="tot num">{score(e)}</span>
      <span class="chev" class:up={isOpen}><Icon name="down" size={18} /></span>
    </button>

    {#if isOpen}
      <div class="mode" role="radiogroup" aria-label="How to score {p.name}">
        <button role="radio" aria-checked={e.mode === 'sheet'} class:on={e.mode === 'sheet'} onclick={() => { e.mode = 'sheet'; onchange(); }}>Scoresheet</button>
        <button role="radio" aria-checked={e.mode === 'counts'} class:on={e.mode === 'counts'} onclick={() => { e.mode = 'counts'; onchange(); }}>Enter counts</button>
      </div>

      {#if e.mode === 'sheet'}
        {#each COLORS as c}
          {@const nums = rowNumbers(c)}
          {@const rowLocked = locked.includes(c)}
          <div class="qrow {c}" class:locked={rowLocked}>
            {#each nums as n, pos}
              {@const marked = e.marks[c].includes(pos)}
              {@const ok = live ? liveOk(e, p.id, c, pos) : marked || canMark(e, c, pos, rowLocked)}
              <button class="cell" class:marked class:skip={!marked && !ok} disabled={!ok}
                aria-label="{c} {n}{marked ? ', crossed' : ''}" aria-pressed={marked} onclick={() => (live ? tapLive(p.id, c, pos) : tap(e, c, pos))}>{n}</button>
            {/each}
            <span class="lk" class:on={lockedBy(e, c)} aria-label={lockedBy(e, c) ? `${p.name} locked ${c}` : `${c} lock`}>
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor" /><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.4" /></svg>
            </span>
            <span class="rs num">{rowScore(e, c)}</span>
          </div>
        {/each}
      {:else}
        <div class="counts">
          {#each COLORS as c}
            <div class="cr"><span class="dot {c}"></span><span class="cn">{c[0].toUpperCase() + c.slice(1)}<small>{rowScore(e, c)} pts</small></span>
              <Stepper value={e.counts[c]} max={11} label="{c} crosses" onchange={(v) => { e.counts[c] = v; onchange(); }} />
              <Toggle on={e.locked[c]} label="{p.name} locked {c}" onchange={(v) => { e.locked[c] = v; onchange(); }} /></div>
          {/each}
          <p class="hint">Crosses per row, not counting the lock. Switch on a row's lock if this player closed it.</p>
        </div>
      {/if}

      <div class="pens">
        <span>Penalties<small>−5 each</small></span>
        <span class="boxes" role="group" aria-label="{p.name}'s penalties">
          {#each { length: MAX_PENALTIES } as _, k}
            <button class:on={k < e.penalties} aria-label="Penalty {k + 1}" aria-pressed={k < e.penalties}
              onclick={() => { e.penalties = k < e.penalties && k === e.penalties - 1 ? k : k + 1; haptics.tap(); onchange(); }}>{k < e.penalties ? '✕' : ''}</button>
          {/each}
        </span>
      </div>
    {/if}
  </div>
{/each}

<Flash {flash} font="var(--f-ui)" />

<div class="dock">
  <button class="cta" class:soft={!over && !editing} onclick={finish}>
    {#if editing}Done{:else}Finish game{/if}
  </button>
</div>

<style>
  .dice { margin-top: 4px; }
  .showd, .hide { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 14px; font: 700 14.5px var(--f-ui); color: var(--p-accent-text); }
  .hide { width: auto; padding: 4px 0; font-size: 12.5px; color: var(--p-muted); }
  .th { display: flex; align-items: center; justify-content: space-between; padding: 8px 14px 0; }
  .tn { font: 700 11.5px var(--f-ui); letter-spacing: .1em; text-transform: uppercase; color: var(--p-muted); }
  .roller { margin: 2px 0 -4px; display: flex; align-items: center; justify-content: center; gap: 6px; font: 600 15px var(--f-ui); }
  .roller b { font-weight: 800; }
  .picks { display: flex; flex-direction: column; gap: 2px; padding: 0 10px 8px; }
  .ph2 { margin: 0 4px 4px; font: 600 12.5px var(--f-ui); color: var(--p-muted); }
  .ph2 b { color: var(--p-fg); font-weight: 800; }
  .pk { display: flex; align-items: center; gap: 8px; min-height: 42px; padding: 0 6px; border-radius: 12px; }
  .pk.isr { background: var(--p-accent-soft); }
  .pk.isr:not(.more) { border-radius: 12px 12px 0 0; }
  .pk.more { border-radius: 0 0 12px 12px; margin-top: -2px; flex-direction: column; align-items: stretch; gap: 6px; padding: 0 6px 8px 38px; }
  .more .chips { justify-content: flex-start; gap: 4px; }
  .more .chip { min-width: 33px; padding: 0 4px; }
  .pn { flex: 1; min-width: 0; font: 700 14px var(--f-ui); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .more .pn { flex: none; font: 600 12.5px var(--f-ui); color: var(--p-muted); }
  .nb { font: 500 12px var(--f-ui); color: var(--p-muted); }
  .chips { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 5px; }
  .chip { min-width: 38px; height: 34px; padding: 0 6px; border-radius: 9px; font: 800 15px var(--f-ui); color: #fff; font-variant-numeric: tabular-nums; position: relative; }
  .chip.red { background: #e2433a; } .chip.yellow { background: #f5c518; color: #3a2e00; } .chip.green { background: #2fa25a; } .chip.blue { background: #2f6fd6; }
  .chip:disabled { opacity: .18; }
  .chip.on { box-shadow: 0 0 0 2.5px var(--p-surface), 0 0 0 5px var(--p-fg); }
  .chip.on::after { content: '✕'; position: absolute; top: -7px; right: -6px; width: 17px; height: 17px; border-radius: 50%; background: var(--p-fg); color: var(--p-surface); font: 900 10px/17px var(--f-ui); }
  .endturn { margin: 0 10px 10px; width: calc(100% - 20px); }
  .endturn.bad { background: var(--p-bad); }
  .status { padding: 10px 14px; border-radius: 16px; background: var(--p-track); font: 600 13.5px var(--f-ui); color: var(--p-fg); }
  .status.over { background: var(--p-gold-soft); color: var(--p-gold-text); font-weight: 800; }
  .sheet { padding: 6px 10px 10px; display: flex; flex-direction: column; gap: 8px; }
  .sheet.open { box-shadow: var(--p-shadow-lift); }
  .ph { display: flex; align-items: center; gap: 10px; padding: 6px 2px 0; width: 100%; text-align: left; }
  .who { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .who b { font: 700 16px var(--f-ui); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mini { display: flex; gap: 4px; }
  .mini i { font: 700 11px var(--f-ui); font-style: normal; min-width: 20px; text-align: center; padding: 1px 5px; border-radius: 6px; color: #fff; }
  .mini .red { background: #e2433a; } .mini .yellow { background: #e0b100; } .mini .green { background: #2fa25a; } .mini .blue { background: #2f6fd6; }
  .mini .pen { background: var(--p-bad-soft); color: var(--p-bad); }
  .tot { font: 800 24px var(--f-ui); }
  .chev { color: var(--p-muted); transition: transform .2s; display: grid; }
  .chev.up { transform: rotate(180deg); }
  .mode { display: grid; grid-template-columns: 1fr 1fr; padding: 3px; gap: 3px; background: var(--p-track); border-radius: 12px; }
  .mode button { height: 32px; border-radius: 9px; font: 600 13px var(--f-ui); color: var(--p-muted); }
  .mode button.on { background: var(--p-thumb); color: var(--p-on-thumb); font-weight: 800; }
  .qrow { display: grid; grid-template-columns: repeat(11, 1fr) 24px 30px; gap: 3px; align-items: center; padding: 4px; border-radius: 10px; }
  .qrow.red { background: #e2433a; } .qrow.yellow { background: #f5c518; } .qrow.green { background: #2fa25a; } .qrow.blue { background: #2f6fd6; }
  .cell { height: 34px; border-radius: 6px; background: rgba(255,255,255,.88); font: 800 12.5px var(--f-ui); color: #22242c; position: relative; padding: 0; font-variant-numeric: tabular-nums; }
  .cell.skip { opacity: .35; }
  .cell.marked { background: rgba(255,255,255,.95); }
  .cell.marked::after { content: '✕'; position: absolute; inset: 0; display: grid; place-items: center; font: 900 22px var(--f-ui); color: #111; }
  .qrow.locked .cell:not(.marked) { opacity: .3; }
  .lk { display: grid; place-items: center; height: 30px; border-radius: 50%; background: rgba(255,255,255,.35); color: rgba(0,0,0,.35); }
  .lk.on { background: #fff; color: #111; }
  .rs { font: 800 13px var(--f-ui); color: #fff; text-align: center; }
  .qrow.yellow .rs { color: #3a2e00; }
  .counts { display: flex; flex-direction: column; background: var(--p-track); border-radius: 14px; padding: 4px 10px; }
  .cr { display: flex; align-items: center; gap: 10px; min-height: 50px; }
  .cr + .cr { border-top: 1px solid var(--p-hair-strong); }
  .dot { width: 14px; height: 14px; border-radius: 4px; flex: none; }
  .dot.red { background: #e2433a; } .dot.yellow { background: #f5c518; } .dot.green { background: #2fa25a; } .dot.blue { background: #2f6fd6; }
  .cn { flex: 1; font: 700 14px var(--f-ui); }
  .cn small { display: block; font: 500 11.5px var(--f-ui); color: var(--p-muted); }
  .hint { margin: 4px 0 6px; font: 500 12px var(--f-ui); color: var(--p-muted); }
  .pens { display: flex; align-items: center; justify-content: space-between; padding: 2px 2px 0; font: 700 14px var(--f-ui); }
  .pens small { display: block; font: 500 11.5px var(--f-ui); color: var(--p-muted); }
  .boxes { display: flex; gap: 6px; }
  .boxes button { width: 36px; height: 36px; border-radius: 8px; border: 2px solid var(--p-hair-strong); font: 900 18px var(--f-ui); color: var(--p-bad); background: var(--p-surface); }
  .boxes button.on { border-color: var(--p-bad); background: var(--p-bad-soft); }
</style>
