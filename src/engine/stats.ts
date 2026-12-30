import { mean } from './result.ts';

/** Average of the last `size` games, one value per game. Null until there are enough games. */
export const movingAverage = (scores: readonly number[], size: number): (number | null)[] =>
  scores.map((_, i) => (i + 1 < size ? null : mean(scores.slice(i + 1 - size, i + 1))));

export interface Improvement { readonly points: number; /** Null when the first games averaged zero. */ readonly percent: number | null }
/** Latest 7 games against the first 7. Needs 14, so the two groups never overlap. */
export function improvement(scores: readonly number[], size = 7): Improvement | null {
  if (scores.length < size * 2) return null;
  const first = mean(scores.slice(0, size)), points = mean(scores.slice(-size)) - first;
  return { points, percent: first > 0 ? (points / first) * 100 : null };
}

/** The middle 80% of the last 30 games. Describes the past, predicts nothing. Needs 10. */
export function usualRange(scores: readonly number[]): readonly [number, number] | null {
  const s = scores.slice(-30).sort((a, b) => a - b);
  if (s.length < 10) return null;
  const cut = Math.floor(s.length * 0.1);
  return [s[cut]!, s[s.length - 1 - cut]!];
}

/** Each 20 seconds against your usual: within 1 answer is level. */
export type Pace = 'ahead' | 'level' | 'behind';
export const paceOf = (gap: number): Pace => (gap >= 2 ? 'ahead' : gap <= -2 ? 'behind' : 'level');

const STEADY = [.21, .19, .17, .155, .145, .13];
/** Each block against your average for that block over the last 30 games.
 *  A first round is compared with a steady version of itself. Steady still slows down, because the sums get harder:
 *  STEADY is a rough model of that, to be replaced by real rounds. */
export function paceGaps(now: readonly number[], before: readonly (readonly number[])[]): number[] {
  const recent = before.slice(-30), total = now.reduce((a, b) => a + b, 0);
  return now.map((n, i) => n - Math.round(recent.length ? mean(recent.map((r) => r[i] ?? 0)) : total * (STEADY[i] ?? 0)));
}

export interface Standing {
  readonly players: number; readonly median: number;
  /** Share of all players with a lower score, rounded down. Equal scores are not beaten. */
  readonly betterThan: number;
  /** Equal scores share the best rank: 1, 2, 2, 4. */
  readonly rank: number;
  readonly tied: number;
}
/** Where a score sits among real scores. `counts` maps score to players, this player included. Null when nobody has played. */
export function standing(counts: ReadonlyMap<number, number>, score: number): Standing | null {
  let players = 0, below = 0, above = 0;
  for (const [s, n] of counts) { players += n; if (s < score) below += n; else if (s > score) above += n; }
  if (!players) return null;
  return { players, median: medianOf(counts, players), betterThan: Math.floor((below * 100) / players), rank: above + 1, tied: players - below - above };
}
/** Walks up the counts, so the work depends on how many different scores exist, not how many players. */
function medianOf(counts: ReadonlyMap<number, number>, players: number): number {
  const sorted = [...counts].filter(([, n]) => n > 0).sort(([a], [b]) => a - b);
  const at = (position: number): number => {
    let seen = 0;
    for (const [s, n] of sorted) if ((seen += n) >= position) return s;
    return sorted.at(-1)![0];
  };
  return (at(Math.floor((players + 1) / 2)) + at(Math.floor(players / 2) + 1)) / 2;
}
