<script lang="ts">
  import type { OptionsProps } from '../types';
  import type { ChicagoOptions } from './rules';

  let { options = $bindable() }: OptionsProps<ChicagoOptions> = $props();
  void options;
</script>

<div class="card how">
  <b>How it's played</b>
  <p>11 rounds, aiming for 2 in the first round up to 12 in the last. Each round everyone rolls two dice once; roll the round's number and score that many points. Highest total after the last round wins.</p>
</div>

<style>
  .how { padding: 14px 16px; display: flex; flex-direction: column; gap: 4px; }
  .how b { font: 700 15px var(--f-ui); }
  .how p { margin: 0; font: 500 13px var(--f-ui); color: var(--p-muted); line-height: 1.5; }
</style>
