import { note } from './everyone.ts';

/** Phones open their own share screen, which includes Copy. Computers copy straight away. */
export async function send(button: HTMLElement, text: string): Promise<void> {
  if (matchMedia('(pointer: coarse)').matches && navigator.share) {
    try { return await navigator.share({ text }); } catch (e) {
      if ((e as Error).name === 'AbortError') return; // the player closed it
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    const name = button.textContent;
    button.textContent = 'Copied';
    setTimeout(() => { button.textContent = name; }, 1_800);
  } catch {
    // Copying is blocked: show the text so it can be selected by hand.
    if (button.nextElementSibling?.matches('.message')) return;
    const box = document.createElement('pre');
    box.className = 'message'; box.textContent = text;
    button.after(box);
  }
}
export const pageLink = (): string => location.origin + location.pathname;
export const onShare = (button: HTMLElement | null, text: () => string): void => button?.addEventListener('click', () => { void send(button, text()); note('share'); });
