<script lang="ts">
  import Avatar from '../../components/Avatar.svelte';
  import Icon from '../../components/Icon.svelte';
  import { nextField } from '../../lib/nextField';
  import Sheet from '../../components/Sheet.svelte';
  import Stepper from '../../components/Stepper.svelte';
  import type { Player, RoundEntryProps } from '../types';
  import { CARD_VALUES, countPoints, isOver, score, type CardCounts, type HeatEntry, type HeatOptions } from './rules';

  let { game, round = $bindable(), players, before, editing, onchange, onnext }: RoundEntryProps<HeatOptions, HeatEntry> = $props();

  const entered = $derived(players.filter((p) => score(round.entries[p.id]) !== null).length);
  const after = $derived(Object.fromEntries(players.map((p) => [p.id, (before[p.id] ?? 0) + (score(round.entries[p.id]) ?? 0)])));
  // Anyone left blank took no points.
  const ending = $derived(!editing && isOver(game.options, after));

  let counting = $state<Player | null>(null);
  let counts = $state<CardCounts>({});

  function typed(e: HeatEntry, raw: string) {
    const digits = raw.replace(/\D/g, '').slice(0, 3);
    e.value = digits === '' ? null : Number(digits);
    e.cards = null;
    onchange();
  }

  function next() {
    for (const p of players) {
      const e = round.entries[p.id];
      if (score(e) === null) e.value = 0;
    }
    onchange();
    onnext();
  }

  function openCounter(p: Player) {
    counts = { ...(round.entries[p.id].cards ?? {}) };
    counting = p;
  }

  function useCounts() {
    if (!counting) return;
    const e = round.entries[counting.id];
    e.cards = { ...counts };
    e.value = null;
    counting = null;
    onchange();
  }
</script>

<div class="sec" style="padding-top: 26px">
  <span>Points taken this round</span>
  <span>{entered} of {players.length} entered · blank = 0</span>
</div>

<div class="card lift list">
  {#each players as p (p.id)}
    {@const e = round.entries[p.id]}
    {@const left = game.options.target - after[p.id]}
    <div class="prow">
      <Avatar player={p} size={32} />
      <span class="who">
        <b>{p.name}</b>
        <small class="num" class:hot={left <= 10}>{after[p.id]} · {left > 0 ? `${left} to go` : `reached ${game.options.target}`}</small>
      </span>
      {#if e.cards}
        <button class="counted num" onclick={() => openCounter(p)} aria-label="Edit {p.name}'s cards, {countPoints(e.cards)} points">{countPoints(e.cards)}</button>
      {:else}
        <input class="field num" type="text" inputmode="numeric" enterkeyhint="next" data-score onkeydown={nextField} placeholder="0" aria-label="{p.name}'s points"
          value={e.value ?? ''} oninput={(ev) => typed(e, ev.currentTarget.value)} onfocus={(ev) => ev.currentTarget.select()} />
      {/if}
      <button class="cnt" aria-label="Count {p.name}'s cards" onclick={() => openCounter(p)}><Icon name="cards" size={20} /></button>
    </div>
  {/each}
</div>

<div class="dock">
  <button class="cta" onclick={next}>
    {#if editing}Done{:else if ending}Finish game{:else}Next round<Icon name="next" size={18} stroke={2.4} />{/if}
  </button>
</div>

<Sheet open={counting !== null} onclose={() => (counting = null)} label="Count cards">
  {#if counting}
    <div class="sh"><b>{counting.name}'s cards</b><span class="tot num">{countPoints(counts)}</span></div>
    <p class="note">How many cards of each point value did they take?</p>
    <div class="vals">
      {#each CARD_VALUES as v}
        <div class="vrow"><span class="flame">{v}</span><span class="vl">{v === 1 ? 'point' : 'points'} each</span>
          <Stepper value={counts[v] ?? 0} max={40} label="cards worth {v}" onchange={(n) => (counts = { ...counts, [v]: n })} /></div>
      {/each}
    </div>
    <div class="btns"><button class="cta soft" onclick={() => (counting = null)}>Cancel</button><button class="cta" style="flex: 2" onclick={useCounts}>Use {countPoints(counts)}</button></div>
  {/if}
</Sheet>

<style>
  .list { padding: 4px 0; }
  .prow { display: flex; align-items: center; gap: 10px; padding: 6px 10px 6px 12px; min-height: 56px; }
  .prow + .prow { border-top: 1px solid var(--p-hair); }
  .who { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.2; }
  .who b { font: 700 15.5px var(--f-ui); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .who small { font: 500 12px var(--f-ui); color: var(--p-muted); }
  .hot { color: var(--p-bad) !important; font-weight: 700 !important; }
  .field { width: 72px; flex: none; height: 44px; border-radius: 12px; border: 0; background: var(--p-track); padding: 0 12px; font: 800 20px var(--f-ui); text-align: right; color: var(--p-fg); outline: none; }
  .field::placeholder { color: var(--p-hair-strong); }
  .field:focus { background: var(--p-surface); box-shadow: 0 0 0 2px var(--p-accent); }
  .counted { width: 72px; flex: none; height: 44px; border-radius: 12px; background: var(--p-accent-soft); color: var(--p-accent-text); font: 800 20px var(--f-ui); text-align: right; padding: 0 12px; }
  .cnt { width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center; flex: none; background: var(--p-accent-soft); color: var(--p-accent-text); }
  .sh { display: flex; justify-content: space-between; align-items: center; }
  .sh b { font: 800 18px var(--f-ui); }
  .tot { font: 400 40px var(--f-heat); color: var(--p-accent-text); line-height: 1; }
  .note { margin: -6px 2px 0; font: 500 13px var(--f-ui); color: var(--p-muted); }
  .vals { display: flex; flex-direction: column; background: var(--p-track); border-radius: 16px; padding: 4px 8px; }
  .vrow { display: flex; align-items: center; gap: 10px; min-height: 52px; }
  .vrow + .vrow { border-top: 1px solid var(--p-hair-strong); }
  .flame { width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; background: linear-gradient(160deg, #ff8a3d, #e2432f); color: #fff; font: 400 16px var(--f-heat); }
  .vl { flex: 1; font: 600 14px var(--f-ui); }
  .btns { display: flex; gap: 10px; }
</style>
