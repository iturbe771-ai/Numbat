import { standing } from '../engine/stats.ts';
import { distributionChart } from './chart.ts';
import { EDITION } from '../edition.ts';
import { store } from './storage.ts';

/** The prototype's score counter. It trusts the score it is sent; stage 2 replaces it with checked rounds.
 *  The key is meant to be public: it can only record one score and read back totals. */
const SERVER = 'https://menybsnbessddvedazqh.supabase.co/rest/v1/rpc/';
const KEY = 'sb_publishable_PSUsHBpeDdBt0ng8GS4Rgg_17y-qc6f';
/** Copies run on a computer for testing must never add to the real totals. */
const isLive = (): boolean => location.protocol === 'https:' || store.testCounter();

export interface Scored { readonly day: string; readonly score: number }
type Pairs = [score: number, players: number][];
export const isPairs = (v: unknown): v is Pairs =>
  Array.isArray(v) && v.every((p) => Array.isArray(p) && p.length === 2 && p.every((n) => Number.isInteger(n) && n >= 0));

/** Calls one database function. Null when there is no connection, or it said no. */
export async function ask(name: string, values: Record<string, unknown>): Promise<unknown> {
  if (!isLive()) return null;
  try {
    const reply = await fetch(SERVER + name, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, signal: AbortSignal.timeout(8_000), body: JSON.stringify(values) });
    return reply.ok ? await reply.json() : null;
  } catch { return null; }
}
/** Tells the owner's dashboard that this player started, shared or invited today. Counted once a day, and never waited for. */
export const note = (kind: 'start' | 'share' | 'invite'): void => { void ask('note_event', { p_game: 'numbat', p_player: store.player(), p_kind: kind }); };
/** Sends this player's score, once however often it is called, and keeps the day's totals. Offline, nothing changes and the next visit tries again. */
export async function count(round: Scored): Promise<void> {
  const pairs = await ask(EDITION.counter, { p_day: round.day, p_player: store.player(), p_score: round.score });
  if (isPairs(pairs)) store.setTotals({ day: round.day, pairs });
}

const totals = (day: string): ReadonlyMap<number, number> => {
  const kept = store.totals();
  return new Map(kept?.day === day ? kept.pairs : []);
};
/** Empty until someone has been beaten: a lone player, or the lowest score, has nothing to say. */
export function betterThan(round: Scored): string {
  const s = standing(totals(round.day), round.score);
  return s && s.betterThan > 0 ? `Better than ${s.betterThan}% of players` : '';
}
export const playersToday = (n: number): string => `<p class="note">${n} player${n === 1 ? '' : 's'} today</p>`;
export function everyoneHtml(round: Scored, average: number | null, title = ''): string {
  const counts = totals(round.day), s = standing(counts, round.score);
  return `<h2>${title || betterThan(round) || 'Everyone today'}</h2>${s
    ? distributionChart(counts, round.score, average, s.median) + playersToday(s.players) : '<p class="soon">No scores yet</p>'}`;
}

/** Your score against the middle player of the day. Empty until somebody else has played. */
export function againstToday(round: Scored): string {
  const s = standing(totals(round.day), round.score);
  if (!s || s.players < 2) return '';
  const gap = Math.round(round.score - s.median);
  return gap === 0 ? 'Level with today\u2019s median' : `${Math.abs(gap)} ${gap > 0 ? 'above' : 'below'} today\u2019s median`;
}
