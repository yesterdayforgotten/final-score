<script lang="ts">
  import Avatar from '../../components/Avatar.svelte';
  import Icon from '../../components/Icon.svelte';
  import { nextField } from '../../lib/nextField';
  import { dealerSeat } from '../../lib/engine';
    import type { Player, RoundEntryProps } from '../types';
  import CardPicker from './CardPicker.svelte';
  import { FLIP7_BONUS, isFlip7, score, type F7Entry, type F7Hand, type F7Options } from './rules';

  let { game, round = $bindable(), players, before, editing, onchange, onnext }: RoundEntryProps<F7Options, F7Entry> = $props();

  const dealer = $derived(dealerSeat(round.index, players.length));
  const entered = $derived(players.filter((p) => score(round.entries[p.id]) !== null).length);
  const done = $derived(entered === players.length);
  // Anyone left blank scored 0.
  const ending = $derived(!editing && players.some((p) => before[p.id] + (score(round.entries[p.id]) ?? 0) >= game.options.target));

  let picking = $state<Player | null>(null);

  function set(fn: () => void) {
    fn();
    onchange();
  }

  function typed(e: F7Entry, raw: string) {
    const digits = raw.replace(/\D/g, '').slice(0, 3);
    set(() => {
      e.value = digits === '' ? null : Number(digits);
      e.hand = null;
      e.bust = false;
    });
  }

  function next() {
    for (const p of players) {
      const e = round.entries[p.id];
      if (score(e) === null) e.value = 0;
    }
    onchange();
    onnext();
  }

  function useHand(h: F7Hand) {
    const p = picking;
    picking = null;
    if (!p) return;
    const e = round.entries[p.id];
    set(() => {
      e.hand = h.numbers.length || h.mods.length ? h : null;
      e.value = e.hand ? null : 0;
      e.bust = false;
    });
  }
</script>

<div class="sec" style="padding-top: 26px">
  <span>This round</span>
  <span class:ok={done}>{entered} of {players.length} entered{done ? '' : ' · blank = 0'}</span>
</div>

<div class="card lift plist">
  {#each players as p, i (p.id)}
    {@const e = round.entries[p.id]}
    {@const pts = score(e)}
    {@const need = game.options.target - (before[p.id] + (pts ?? 0))}
    <div class="pc">
      <div class="pc-h">
        <Avatar player={p} size={32} />
        <div class="who">
          <span class="nm"><span class="t">{p.name}</span>
            {#if i === dealer}<span class="dealer"><Icon name="deal" size={12} stroke={2.4} />Dealer</span>{/if}
            {#if e.hand && isFlip7(e.hand) && !e.bust}<span class="f7bonus">Flip 7 +{FLIP7_BONUS}</span>{/if}
          </span>
          <span class="sub num" class:hit={need <= 0}>{need > 0 ? `${need} to win` : `Reached ${game.options.target}!`}</span>
        </div>
        {#if e.bust}
          <button class="bustpill" aria-label="Undo bust for {p.name}" onclick={() => set(() => (e.bust = false))}>Bust<small>Undo</small></button>
        {:else}
          {#if e.hand}
            <button class="counted num" onclick={() => (picking = p)} aria-label="Edit {p.name}'s cards, {pts} points">{pts}</button>
          {:else}
            <input
              class="ifield num"
              type="text"
              inputmode="numeric" enterkeyhint="next" data-score onkeydown={nextField}
              pattern="[0-9]*"
              placeholder="0"
              aria-label="{p.name}'s score"
              value={e.value ?? ''}
              oninput={(ev) => typed(e, ev.currentTarget.value)}
              onfocus={(ev) => ev.currentTarget.select()} />
          {/if}
          <button class="ibtn bust" aria-label="{p.name} went bust" onclick={() => set(() => (e.bust = true))}><Icon name="bust" size={20} /></button>
        {/if}
        <button class="ibtn cards" aria-label="Count {p.name}'s cards" onclick={() => (picking = p)}><Icon name="cards" size={20} /></button>
      </div>
      {#if e.hand && !e.bust}
        <button class="minis" onclick={() => (picking = p)} aria-label="Edit {p.name}'s cards">
          {#each e.hand.numbers as n}<span class="mc">{n}</span>{/each}
          {#each e.hand.mods as m}<span class="mc mod">+{m}</span>{/each}
          {#if e.hand.x2}<span class="mc mod">×2</span>{/if}
        </button>
      {/if}
    </div>
  {/each}
</div>

<div class="dock">
  <button class="cta" onclick={next}>
    {#if editing}Done{:else if ending}Finish game{:else}Next round<Icon name="next" size={18} stroke={2.4} />{/if}
  </button>
</div>

<CardPicker open={picking !== null} player={picking} initial={picking ? round.entries[picking.id].hand : null} onclose={() => (picking = null)} onuse={useHand} />

<style>
  .ibtn.bust { color: var(--p-bad); }
  .ibtn.cards { background: var(--p-accent-soft); color: var(--p-accent-text); }
  .counted { width: 76px; flex: none; height: 44px; border-radius: 12px; background: var(--p-accent-soft); color: var(--p-accent-text); font: 800 20px var(--f-ui); text-align: right; padding: 0 12px; }
  .bustpill {
    width: 126px; flex: none; height: 44px; border-radius: 12px; display: flex; align-items: center; justify-content: space-between; padding: 0 12px;
    background: var(--p-bad-soft); color: var(--p-bad); font: 800 15px var(--f-ui); letter-spacing: .06em; text-transform: uppercase;
  }
  .bustpill small { font: 700 12px var(--f-ui); letter-spacing: 0; text-transform: none; opacity: .8; }
  .minis { display: flex; gap: 3px; flex-wrap: wrap; padding: 0 0 2px 42px; text-align: left; }
  .mc { min-width: 20px; height: 26px; padding: 0 3px; border-radius: 5px; background: var(--p-surface); box-shadow: 0 0 0 1px var(--p-hair-strong); display: grid; place-items: center; font: 700 12.5px var(--f-f7); color: var(--p-fg); }
  .mc.mod { padding: 0 5px; color: var(--p-accent-text); }
  .sub.hit { color: var(--p-good); font-weight: 700; }
  .f7bonus { font: 700 10px var(--f-ui); padding: 2px 7px; border-radius: 999px; background: linear-gradient(90deg, #ffcf3f, #ff9a3d); color: #2a1a3e; letter-spacing: .03em; text-transform: uppercase; flex: none; }
</style>
