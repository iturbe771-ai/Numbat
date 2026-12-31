import { EDITION } from '#game';
import { ask } from './everyone.ts';
import { store } from './storage.ts';

/** Share links end in the sharer's code, so the owner can see how many new players each one brings.
 *  The code is made from the player ID but cannot be turned back into it. The database makes the same one: share_code(). */
export async function prepareCode(): Promise<void> {
  if (store.code() || !crypto.subtle) return;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(store.player()));
  store.setCode([...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 10));
}
const page = (): string => location.origin + location.pathname;
export const shareLink = (): string => page() + (store.code() ? `#from-${store.code()}` : '');
export const inviteLink = (group: string): string => `${page()}#join-${group}${store.code() ? `-${store.code()}` : ''}`;

/** The group code in an invite link. */
export const invited = (): string => /^#join-([0-9a-f]{12})(?:-[0-9a-f]{10})?$/.exec(location.hash)?.[1] ?? '';

/** Remembers whose link a new player first came through. Someone who has already played is not new. */
export function rememberSource(): void {
  const code = /^#(?:from|join-[0-9a-f]{12})-([0-9a-f]{10})$/.exec(location.hash)?.[1];
  if (code && code !== store.code() && !store.source() && !store.rounds('daily').length && !store.active()) store.setSource({ code, sent: false });
}
/** Told once they start a daily round: a link that was only opened does not count. Tried again on later visits if there was no connection. */
export async function sendSource(): Promise<void> {
  const source = store.source();
  if (source && !source.sent && await ask('note_source', { p_game: EDITION.id, p_player: store.player(), p_code: source.code })) store.setSource({ ...source, sent: true });
}
