<script lang="ts">
  import Toggle from '../../components/Toggle.svelte';
  import type { OptionsProps } from '../types';
  import { TARGET_CHOICES, type PigOptions } from './rules';

  let { options = $bindable(), inGame }: OptionsProps<PigOptions> = $props();
</script>

<div class="card">
  {#if !inGame}
    <div class="optrow">
      <span>Dice<small>{options.dice === 2 ? 'A 1 ends the turn; double 1s lose your whole score' : 'Roll a 1 and the turn ends with nothing'}</small></span>
      <div class="seg2" role="radiogroup" aria-label="Number of dice">
        <button role="radio" aria-checked={options.dice === 1} class:on={options.dice === 1} onclick={() => (options.dice = 1)}>One</button>
        <button role="radio" aria-checked={options.dice === 2} class:on={options.dice === 2} onclick={() => (options.dice = 2)}>Two</button>
      </div>
    </div>
  {/if}
  <div class="optrow">
    <span>Points to win<small>First to reach it wins</small></span>
    <div class="seg2" role="radiogroup" aria-label="Points to win">
      {#each TARGET_CHOICES as t}
        <button role="radio" aria-checked={options.target === t} class:on={options.target === t} onclick={() => (options.target = t)}>{t}</button>
      {/each}
    </div>
  </div>
  <div class="optrow">
    <span>Equal turns<small>{options.equalTurns ? 'Finish the round after someone reaches it; highest total wins' : 'The game ends the moment someone reaches it'}</small></span>
    <Toggle on={options.equalTurns} label="Equal turns" onchange={(v) => (options.equalTurns = v)} />
  </div>
</div>
{#if inGame}<p class="note">Changes apply from now.</p>{/if}

<style>
  .seg2 { display: grid; grid-auto-flow: column; grid-auto-columns: 52px; padding: 3px; gap: 3px; background: var(--p-track); border-radius: 12px; flex: none; }
  .seg2 button { height: 32px; border-radius: 9px; font: 700 13.5px var(--f-ui); color: var(--p-muted); font-variant-numeric: tabular-nums; }
  .seg2 button.on { background: var(--p-thumb); color: var(--p-on-thumb); box-shadow: 0 2px 6px rgba(0,0,0,.12); }
  .note { margin: 0 6px; font: 500 12.5px var(--f-ui); color: var(--p-muted); }
</style>
