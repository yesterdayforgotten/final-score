<script lang="ts">
  import type { OptionsProps } from '../types';
  import { finishOf, isBig, TARGET_CHOICES, type Finish, type PigOptions } from './rules';

  let { options = $bindable(), inGame }: OptionsProps<PigOptions> = $props();

  const kind = $derived(isBig(options) ? 'big' : options.dice === 2 ? 'two' : 'one');
  const finish = $derived(finishOf(options));

  function setKind(k: 'one' | 'two' | 'big') {
    options.dice = k === 'one' ? 1 : 2;
    options.big = k === 'big';
  }
  function setFinish(f: Finish) {
    options.finish = f;
    options.equalTurns = f === 'round';
  }

  const KINDS = [
    { k: 'one', label: 'One die', help: 'Roll a 1 and the turn ends with nothing' },
    { k: 'two', label: 'Two dice', help: 'A 1 ends the turn; double 1s lose your whole score' },
    { k: 'big', label: 'Big Pig', help: 'Two dice: a 1 ends the turn, doubles count double, double 1s are worth 25' },
  ] as const;
  const FINISHES: { f: Finish; label: string; help: string }[] = [
    { f: 'now', label: 'At once', help: 'The game ends the moment someone reaches it' },
    { f: 'last', label: 'Last turns', help: 'Everyone else gets one more turn to beat them; highest total wins' },
    { f: 'round', label: 'End of round', help: 'Finish the round so everyone has had the same turns; highest total wins' },
  ];
</script>

<div class="card">
  {#if !inGame}
    <div class="optcol">
      <span>Dice<small>{KINDS.find((x) => x.k === kind)?.help}</small></span>
      <div class="seg" role="radiogroup" aria-label="Dice">
        {#each KINDS as x}
          <button role="radio" aria-checked={kind === x.k} class:on={kind === x.k} onclick={() => setKind(x.k)}>{x.label}</button>
        {/each}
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
  <div class="optcol">
    <span>When someone reaches it<small>{FINISHES.find((x) => x.f === finish)?.help}</small></span>
    <div class="seg" role="radiogroup" aria-label="When someone reaches it">
      {#each FINISHES as x}
        <button role="radio" aria-checked={finish === x.f} class:on={finish === x.f} onclick={() => setFinish(x.f)}>{x.label}</button>
      {/each}
    </div>
  </div>
</div>
{#if inGame}<p class="note">Changes apply from now.</p>{/if}

<style>
  .optcol { display: flex; flex-direction: column; gap: 10px; padding: 14px; }
  .optcol + .optrow, .optrow + .optcol { border-top: 1px solid var(--p-hair); }
  .optcol > span { font: 700 15px var(--f-ui); }
  .optcol small { display: block; font: 500 12.5px var(--f-ui); color: var(--p-muted); margin-top: 2px; }
  .seg { display: grid; grid-template-columns: repeat(3, 1fr); padding: 3px; gap: 3px; background: var(--p-track); border-radius: 12px; }
  .seg button { height: 34px; border-radius: 9px; font: 700 13px var(--f-ui); color: var(--p-muted); white-space: nowrap; }
  .seg button.on { background: var(--p-thumb); color: var(--p-on-thumb); box-shadow: 0 2px 6px rgba(0,0,0,.12); }
  .seg2 { display: grid; grid-auto-flow: column; grid-auto-columns: 52px; padding: 3px; gap: 3px; background: var(--p-track); border-radius: 12px; flex: none; }
  .seg2 button { height: 32px; border-radius: 9px; font: 700 13.5px var(--f-ui); color: var(--p-muted); font-variant-numeric: tabular-nums; }
  .seg2 button.on { background: var(--p-thumb); color: var(--p-on-thumb); box-shadow: 0 2px 6px rgba(0,0,0,.12); }
  .note { margin: 0 6px; font: 500 12.5px var(--f-ui); color: var(--p-muted); }
</style>
