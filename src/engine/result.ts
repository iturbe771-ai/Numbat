import { complete, createGame, isOver, isPaused, ROUND_MS, type Entry } from './game.ts';
import { OPERATIONS, RULES_VERSION, type Operation, type Question } from './questions.ts';

export const SECTIONS = 6;
/** Faster than this between two right answers is not believable for a person. */
export const FASTEST_HUMAN_MS = 200;

export interface Answered { readonly question: Question; readonly at: number; readonly took: number }
export interface Result {
  readonly score: number;
  readonly misses: number;
  readonly longestRun: number;
  readonly answered: readonly Answered[];
  /** Right answers in each second, 120 numbers. Draws the strip. */
  readonly perSecond: readonly number[];
  /** Right answers in each 20 seconds. */
  readonly sections: readonly number[];
}

export function summarise(questions: readonly Question[], entries: readonly Entry[]): Result {
  const answered: Answered[] = [];
  const perSecond = new Array<number>(ROUND_MS / 1000).fill(0);
  const sections = new Array<number>(SECTIONS).fill(0);
  let index = 0, last = 0, run = 0, longestRun = 0;
  for (const { at, value } of entries) {
    const question = questions[index];
    if (!question || value !== question.answer) { run = 0; continue; }
    longestRun = Math.max(longestRun, ++run);
    answered.push({ question, at, took: at - last });
    perSecond[Math.floor(at / 1000)]!++;
    sections[Math.floor(at / (ROUND_MS / SECTIONS))]!++;
    last = at;
    index++;
  }
  return { score: index, misses: entries.length - index, longestRun, answered, perSecond, sections };
}

/** How many answers a player usually has by `at`, from the 20-second counts of earlier rounds. */
export function usualBy(at: number, rounds: readonly (readonly number[])[]): number {
  if (!rounds.length) return 0;
  const size = ROUND_MS / SECTIONS;
  let total = 0;
  for (let i = 0; i < SECTIONS; i++) {
    const share = Math.min(1, Math.max(0, (at - i * size) / size));
    total += share * mean(rounds.map((r) => r[i] ?? 0));
  }
  return total;
}

/** An entry only exists once it is as long as the answer: digits only, no sign, no leading zero. */
function isTypeable(value: number, answer: number): boolean {
  const smallest = 10 ** (String(answer).length - 1);
  return Number.isInteger(value) && value >= smallest && value < smallest * 10;
}

export type Verdict =
  | { readonly valid: false; readonly reason: 'time' | 'order' | 'length' | 'value' | 'pause' | 'rules' }
  | { readonly valid: true; readonly score: number; readonly suspicious: boolean };

/**
 * Never trusts a claimed score: plays the entries again under the live rules.
 * It proves the log is possible, not that a person made it or that its times are real.
 * The stage 2 server must also hold the start time and the questions.
 */
export function verify(questions: readonly Question[], entries: readonly Entry[], autoClear: boolean, rules: number): Verdict {
  const bad = (reason: 'time' | 'order' | 'length' | 'value' | 'pause' | 'rules'): Verdict => ({ valid: false, reason });
  if (rules !== RULES_VERSION) return bad('rules');
  if (entries.length > 2_000) return bad('length');
  let game = createGame(questions, autoClear), last = 0;
  for (const { at, value } of entries) {
    const question = questions[game.index];
    if (!Number.isInteger(at) || at < 0 || isOver(at)) return bad('time'); // the game records whole milliseconds
    if (at < last) return bad('order');
    if (isPaused(game, at)) return bad('pause');
    if (!question || !isTypeable(value, question.answer)) return bad('value');
    game = complete(game, value, at);
    last = at;
  }
  const tooFast = summarise(questions, entries).answered.filter((a) => a.took < FASTEST_HUMAN_MS).length;
  return { valid: true, score: game.index, suspicious: game.index > 0 && tooFast >= Math.max(3, game.index * 0.1) };
}

export const mean = (n: readonly number[]): number => n.reduce((a, b) => a + b, 0) / n.length;
export function median(n: readonly number[]): number {
  const s = [...n].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

export function secondsByOperation(answered: readonly Answered[]): { op: Operation; seconds: number }[] {
  return OPERATIONS.flatMap((op) => {
    const times = answered.filter((a) => a.question.op === op).map((a) => a.took / 1000);
    return times.length ? [{ op, seconds: median(times) }] : [];
  });
}
export const slowest = (answered: readonly Answered[], count = 3): Answered[] =>
  [...answered].sort((a, b) => b.took - a.took).slice(0, count);
