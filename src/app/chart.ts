import { dayNumber } from '../engine/day.ts';
import { movingAverage } from '../engine/stats.ts';

const W = 342;
const path = (points: readonly (readonly [number, number])[]): string =>
  points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');

export interface Point { readonly day: string; readonly score: number }
export interface HistoryOptions {
  /** How many of the latest games to show. Averages still use the games before them. */
  readonly show?: number;
  readonly height?: number;
  /** Daily rounds sit on their real dates, so a missed day is a gap. Practice is spaced by game. */
  readonly byDate: boolean;
}
const AXIS = 20;
const dateName = (day: number, withYear: boolean): string =>
  new Date(day * 86_400_000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(withYear ? { year: '2-digit' } : {}), timeZone: 'UTC' });

export function historyChart(rounds: readonly Point[], { show = rounds.length, height = 190, byDate }: HistoryOptions): string {
  const from = Math.max(0, rounds.length - show), shown = rounds.slice(from);
  if (!shown.length) return '';
  const scores = rounds.map((r) => r.score);
  const seven = movingAverage(scores, 7).slice(from), thirty = movingAverage(scores, 30).slice(from);
  // Averages can lie outside the shown scores, because they use earlier games.
  const drawn = [...shown.map((r) => r.score), ...seven, ...thirty].filter((v) => v !== null);
  let low = Math.max(0, Math.floor((Math.min(...drawn) - 2) / 10) * 10), high = Math.ceil((Math.max(...drawn) + 2) / 10) * 10;
  if (high - low < 20) { low = Math.max(0, low - 10); high = low + 30; }
  const step = high - low > 120 ? 50 : high - low > 50 ? 20 : 10;
  const days = shown.map((r) => dayNumber(r.day)), first = days[0]!, span = days.at(-1)! - first;
  const place = (i: number) => (byDate ? (span ? (days[i]! - first) / span : 0.5) : shown.length < 2 ? 0.5 : i / (shown.length - 1));
  const x = (i: number) => 30 + place(i) * (W - 40), bottom = height - AXIS;
  const y = (v: number) => 8 + ((high - v) / (high - low)) * (bottom - 16);
  let grid = '';
  for (let v = low; v <= high; v += step) grid += `<line x1="26" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="0" y="${y(v) + 4}">${v}</text>`;
  const label = (at: number, text: string, anchor: string) => `<text class="when" x="${at}" y="${height - 3}" text-anchor="${anchor}">${text}</text>`;
  const date = (day: number) => dateName(day, span > 300);
  if (byDate) {
    grid += span ? label(26, date(first), 'start') + label(W, date(first + span), 'end') : label(30 + (W - 40) / 2, date(first), 'middle');
    const middle = Math.round(span / 2);
    if (span >= 6) grid += label(30 + (middle / span) * (W - 40), date(first + middle), 'middle');
  } else if (shown.length > 1) grid += label(26, 'Oldest', 'start') + label(W, 'Latest', 'end');
  // One average is a point; two or more make a line.
  const line = (values: readonly (number | null)[], name: string) => {
    const points = values.flatMap((v, i) => (v === null ? [] : [[x(i), y(v)] as const]));
    if (points.length === 1) return `<circle class="${name} only" cx="${points[0]![0].toFixed(1)}" cy="${points[0]![1].toFixed(1)}" r="5"/>`;
    return points.length ? `<path class="${name}" d="${path(points)}"/>` : '';
  };
  const dots = shown.map((r, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(r.score).toFixed(1)}" r="${i === shown.length - 1 ? 5 : shown.length > 45 ? 2 : 3}"${i === shown.length - 1 ? ' class="last"' : ''}/>`).join('');
  const key = [scores.length >= 7 ? '<span class="k7">7-game average</span>' : '', scores.length >= 30 ? '<span class="k30">30-game average</span>' : ''].join('');
  return `<figure class="chart"><svg viewBox="0 0 ${W} ${height}" role="img" aria-label="${shown.length} scores in the order played, from ${shown[0]!.score} to ${shown.at(-1)!.score}">${grid}${dots}${line(thirty, 'a30')}${line(seven, 'a7')}</svg><figcaption><span class="kd">Each game</span>${key}</figcaption></figure>`;
}

/** Real counts in bars of five. Nothing is smoothed and no bell shape is assumed. */
export function distributionChart(counts: ReadonlyMap<number, number>, you: number, average: number | null, median: number): string {
  if (!counts.size) return '';
  const size = 5, height = 178, base = height - 24, top = 40;
  // Your score and your average always fit, even far from today's scores.
  const values = [...counts.keys(), you, ...(average === null ? [] : [average])];
  let low = Math.floor(Math.min(...values) / size) * size, high = Math.floor(Math.max(...values) / size) * size + size;
  if (high - low < 30) { low = Math.max(0, low - 10); high = Math.max(high, low + 30); } // only ever widens
  const bars = new Map<number, number>();
  for (const [s, n] of counts) { const b = Math.floor(s / size) * size; bars.set(b, (bars.get(b) ?? 0) + n); }
  const tallest = Math.max(...bars.values());
  const x = (v: number) => ((v - low) / (high - low)) * W;
  let out = '';
  for (let b = low; b < high; b += size) {
    const h = ((bars.get(b) ?? 0) / tallest) * (base - top);
    const mine = you >= b && you < b + size;
    out += `<rect${mine ? ' class="mine"' : ''} x="${x(b) + 1}" width="${x(b + size) - x(b) - 2}" y="${base - h}" height="${h}" rx="2"/>`;
    if (b % (high - low > 140 ? 40 : 20) === 0) out += `<text x="${x(b)}" y="${height - 6}" text-anchor="${b === low ? 'start' : x(b) > W - 14 ? 'end' : 'middle'}">${b}</text>`;
  }
  const mid = x(you + 0.5), side = mid > W - 60 ? 'end' : mid < 60 ? 'start' : 'middle';
  return `<figure class="chart dist"><svg viewBox="0 0 ${W} ${height}" role="img" aria-label="Number of players at each score. You scored ${you}. The median is ${median}.">${out}
    <line class="median" x1="${x(median + 0.5)}" x2="${x(median + 0.5)}" y1="${top}" y2="${base}"/>
    ${average === null ? '' : `<line class="avg" x1="${x(average + 0.5)}" x2="${x(average + 0.5)}" y1="${base}" y2="${base + 9}"/>`}
    <line class="you" x1="${mid}" x2="${mid}" y1="24" y2="${base}"/><text class="you" x="${mid}" y="16" text-anchor="${side}">You ${you}</text></svg>
    <figcaption><span class="kmed">Median ${median}</span>${average === null ? '' : `<span class="kavg">Your average ${average}</span>`}</figcaption></figure>`;
}
