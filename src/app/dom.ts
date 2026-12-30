export function el<T extends HTMLElement = HTMLElement>(root: ParentNode, selector: string): T {
  const found = root.querySelector<T>(selector);
  if (!found) throw new Error(`Missing ${selector}`);
  return found;
}
export const calmMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The 120 marks. Taller means more answers in that second. */
export const markClass = (count: number): string => (count > 1 ? 'two' : count === 1 ? 'one' : '');
export const stripHtml = (perSecond: readonly number[], label: string): string =>
  `<div class="strip" role="img" aria-label="${label}">${perSecond.map((n) => `<i class="${markClass(n)}"></i>`).join('')}</div>`;
export const opSign = (op: string): string => (op === '-' ? '−' : op);
