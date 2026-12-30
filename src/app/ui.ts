import type { Kind } from './storage.ts';

export const plural = (n: number, word: string): string => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;
export const signed = (n: number): string => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`;
export const kindName = (kind: Kind): string => (kind === 'daily' ? 'daily' : 'practice');
export function countdown(ms: number): string {
  const m = Math.ceil(ms / 60_000);
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}
export const facts = (items: readonly (readonly [string, string | number])[]): string =>
  `<dl class="facts">${items.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
export const tabs = (id: string, names: readonly string[], on: number): string =>
  `<div class="tabs" id="${id}" role="group">${names.map((n, i) => `<button data-tab="${i}" aria-pressed="${i === on}">${n}</button>`).join('')}</div>`;
let byKeyboard = false;
addEventListener('keydown', () => { byKeyboard = true; }, true);
addEventListener('pointerdown', () => { byKeyboard = false; }, true);
/** Keyboard players can press Enter straight away. Everyone else sees no outline. */
export function focusMain(root: HTMLElement): void {
  if (byKeyboard) root.querySelector<HTMLElement>('.main')?.focus({ preventScroll: true });
}
