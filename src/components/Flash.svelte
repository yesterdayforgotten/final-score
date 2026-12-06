<script lang="ts" module>
  export type FlashMsg = { id: number; big: string; sub: string; tone: 'add' | 'good' | 'bad' };
</script>

<script lang="ts">
  /** Big pop-up confirming a roll, shown over everything for about a second. */
  let { flash, font = 'var(--f-ui)' }: { flash: FlashMsg | null; font?: string } = $props();
</script>

{#if flash}
  {#key flash.id}
    <div class="flash {flash.tone}" role="status" aria-live="assertive">
      <span class="fb num" style:font-family={font}>{flash.big}</span>
      <span class="fs">{flash.sub}</span>
    </div>
  {/key}
{/if}

<style>
  .flash {
    position: fixed; left: 50%; top: 42%; z-index: 30; pointer-events: none;
    transform: translate(-50%, -50%);
    min-width: 200px; padding: 18px 34px 20px; border-radius: 32px;
    display: flex; flex-direction: column; align-items: center; gap: 2px;
    background: var(--p-cta); background: color-mix(in srgb, var(--p-cta) 94%, transparent); color: var(--p-on-cta);
    box-shadow: 0 30px 60px -20px rgba(0,0,0,.55);
    animation: flash 1.1s cubic-bezier(.2,.9,.3,1.2) forwards;
  }
  .flash.good { background: var(--p-good); background: color-mix(in srgb, var(--p-good) 96%, transparent); color: #fff; }
  .flash.bad { background: var(--p-bad); background: color-mix(in srgb, var(--p-bad) 96%, transparent); color: #fff; }
  .fb { font-weight: 400; font-size: 96px; line-height: 1; letter-spacing: .01em; white-space: nowrap; }
  .fs { font: 800 16px var(--f-ui); letter-spacing: .02em; opacity: .92; white-space: nowrap; }
  @keyframes flash {
    0% { opacity: 0; transform: translate(-50%, -50%) scale(.6); }
    14% { opacity: 1; transform: translate(-50%, -50%) scale(1.06); }
    24% { transform: translate(-50%, -50%) scale(1); }
    78% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
    100% { opacity: 0; transform: translate(-50%, -50%) scale(.96); }
  }
  @media (prefers-reduced-motion: reduce) {
    .flash { animation: fade 1.1s linear forwards; }
    @keyframes fade { 0%, 80% { opacity: 1; } 100% { opacity: 0; } }
  }
</style>
