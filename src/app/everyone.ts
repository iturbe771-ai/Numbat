import { PLAYERS_FOR_CURVE, standing } from '../engine/stats.ts';
import { distributionChart } from './chart.ts';
import { EDITION } from '../edition.ts';
import { store } from './storage.ts';

/** The prototype's score counter. It trusts the score it is sent; stage 2 replaces it with checked rounds.
 *  The key is meant to be public: it can only record one score and read back totals. */
const COUNTER = `https://menybsnbessddvedazqh.supabase.co/rest/v1/rpc/${EDITION.counter}`;
const KEY = 'sb_publishable_PSUsHBpeDdBt0ng8GS4Rgg_17y-qc6f';
/** Copies run on a computer for testing must never add to the real totals. */
const isLive = (): boolean => location.protocol === 'https:' || store.testCounter();

export interface Scored { readonly day: string; readonly score: number }
type Pairs = [score: number, players: number][];
const isPairs = (v: unknown): v is Pairs =>
  Array.isArray(v) && v.every((p) => Array.isArray(p) && p.length === 2 && p.every((n) => Number.isInteger(n) && n >= 0));

/** Sends this player's score, once however often it is called, and keeps the day's totals. Offline, nothing changes. */
export async function count(round: Scored): Promise<void> {
  if (!isLive()) return;
  try {
    const reply = await fetch(COUNTER, {
      method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, signal: AbortSignal.timeout(8_000),
      body: JSON.stringify({ p_day: round.day, p_player: store.player(), p_score: round.score }),
    });
    const pairs: unknown = reply.ok ? await reply.json() : null;
    if (isPairs(pairs)) store.setTotals({ day: round.day, pairs });
  } catch { /* no connection: the next visit tries again */ }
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
export function everyoneHtml(round: Scored, average: number | null): string {
  const counts = totals(round.day), s = standing(counts, round.score);
  return `<h2>${betterThan(round) || 'Everyone today'}</h2>${s && s.players >= PLAYERS_FOR_CURVE
    ? distributionChart(counts, round.score, average, s.median) : '<p class="soon">Chart coming soon</p>'}`;
}
