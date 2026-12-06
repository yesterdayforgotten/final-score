/** Keyboard "Next"/Enter on a score box moves to the next player's box; on the last one it closes the keyboard. */
export function nextField(ev: KeyboardEvent) {
  if (ev.key !== 'Enter') return;
  ev.preventDefault();
  const me = ev.currentTarget as HTMLInputElement;
  const all = [...document.querySelectorAll<HTMLInputElement>('input[data-score]')];
  const next = all[all.indexOf(me) + 1];
  if (next) next.focus();
  else me.blur();
}
