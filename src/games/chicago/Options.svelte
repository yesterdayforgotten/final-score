<script lang="ts">
  import Toggle from '../../components/Toggle.svelte';
  import type { OptionsProps } from '../types';
  import { diceOf, isRace, roundsOf, type ChicagoOptions } from './rules';

  let { options = $bindable() }: OptionsProps<ChicagoOptions> = $props();

  const dice = $derived(diceOf(options));
  const race = $derived(isRace(options));
</script>

<div class="card">
  <div class="optrow">
    <span>Dice<small>{dice === 3 ? '16 rounds, rolling 3 up to 18' : '11 rounds, rolling 2 up to 12'}</small></span>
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
    {roundsOf(options)} rounds, aiming for {dice} in the first round up to {dice * 6} in the last.
    {#if race}Each round the dice go round the table, one roll each, until someone rolls the round's number; they score that many points and the round ends. The first roller moves one seat each round.
    {:else}Each round everyone rolls {dice === 3 ? 'three dice' : 'two dice'} once; roll the round's number and score that many points.{/if}
    Highest total after the last round wins.
  </p>
  {#if dice === 3 && race}<p class="warn">Heads up: 3 and 18 come up once in 216 rolls, so those rounds can take a while.</p>{/if}
</div>

<style>
  .seg2 { display: grid; grid-auto-flow: column; grid-auto-columns: 58px; padding: 3px; gap: 3px; background: var(--p-track); border-radius: 12px; flex: none; }
  .seg2 button { height: 32px; border-radius: 9px; font: 700 13.5px var(--f-ui); color: var(--p-muted); }
  .seg2 button.on { background: var(--p-thumb); color: var(--p-on-thumb); box-shadow: 0 2px 6px rgba(0,0,0,.12); }
  .how { padding: 14px 16px; display: flex; flex-direction: column; gap: 4px; }
  .how b { font: 700 15px var(--f-ui); }
  .how p { margin: 0; font: 500 13px var(--f-ui); color: var(--p-muted); line-height: 1.5; }
  .how .warn { margin-top: 4px; color: var(--p-fg); }
</style>
