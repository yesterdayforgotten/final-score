<script lang="ts">
  import Toggle from '../../components/Toggle.svelte';
  import type { OptionsProps } from '../types';
  import { diceOf, isRace, type ChicagoOptions } from './rules';

  let { options = $bindable() }: OptionsProps<ChicagoOptions> = $props();

  const dice = $derived(diceOf(options));
  const race = $derived(isRace(options));
</script>

<div class="card">
  <div class="optrow">
    <span>Dice<small>{dice === 3 ? 'Roll three, use any two of them' : 'Roll two; the total counts'}</small></span>
    <div class="seg2" role="radiogroup" aria-label="Number of dice">
      <button role="radio" aria-checked={dice === 2} class:on={dice === 2} onclick={() => (options.dice = 2)}>Two</button>
      <button role="radio" aria-checked={dice === 3} class:on={dice === 3} onclick={() => (options.dice = 3)}>Three</button>
    </div>
  </div>
  <div class="optrow">
    <span>First to roll it<small>{race ? 'Roll in turn until someone hits; only they score' : 'Everyone rolls once a round; every hit scores'}</small></span>
    <Toggle on={race} label="First to roll it" onchange={(v) => (options.race = v)} />
  </div>
</div>

<div class="card how">
  <b>How it's played</b>
  <p>
    11 rounds, aiming for 2 in the first round up to 12 in the last.
    {#if race}Each round the dice go round the table, one roll each, until someone rolls the round's number; they score that many points and the round ends. The first roller moves one seat each round.
    {:else}Each round everyone rolls once; roll the round's number and score that many points.{/if}
    {#if dice === 3}With three dice, any two of them that add up to the number count.{/if}
    Highest total after the last round wins.
  </p>
</div>

<style>
  .seg2 { display: grid; grid-auto-flow: column; grid-auto-columns: 58px; padding: 3px; gap: 3px; background: var(--p-track); border-radius: 12px; flex: none; }
  .seg2 button { height: 32px; border-radius: 9px; font: 700 13.5px var(--f-ui); color: var(--p-muted); }
  .seg2 button.on { background: var(--p-thumb); color: var(--p-on-thumb); box-shadow: 0 2px 6px rgba(0,0,0,.12); }
  .how { padding: 14px 16px; display: flex; flex-direction: column; gap: 4px; }
  .how b { font: 700 15px var(--f-ui); }
  .how p { margin: 0; font: 500 13px var(--f-ui); color: var(--p-muted); line-height: 1.5; }
</style>
