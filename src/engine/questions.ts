import { between, createRandom, shuffled, type Random } from './random.ts';

export type Operation = '+' | '-' | '×' | '÷';
export interface Question {
  readonly op: Operation;
  readonly left: number;
  readonly right: number;
  readonly answer: number;
}

/** Part of every seed. Raise it only when question generation changes. */
export const QUESTIONS_VERSION = 1;
/** Stored with every result. Raise it when play or scoring changes. 2: the guessing pause applies in both wrong-answer modes. */
export const RULES_VERSION = 2;
/** Rules whose scores may be averaged together. Leave a version out if a change moves scores materially. */
export const COMPARABLE_RULES: readonly number[] = [1, 2];
/** Question versions whose scores may be pooled. A new version is added only once its scores are shown to match. */
export const COMPARABLE_QUESTIONS: readonly number[] = [1];
export const OPERATIONS: readonly Operation[] = ['+', '-', '×', '÷'];
export const GROUP_SIZE = 8;
/** Two answers a second for the whole round. Nobody runs out. */
export const ROUND_QUESTIONS = 240;

function make(op: Operation, random: Random): Question {
  if (op === '+' || op === '-') {
    const a = between(random, 2, 100), b = between(random, 2, 100);
    return op === '+'
      ? { op, left: a, right: b, answer: a + b }
      : { op, left: a + b, right: a, answer: b };
  }
  const a = between(random, 2, 12), b = between(random, 2, 100);
  return op === '×'
    ? { op, left: a, right: b, answer: a * b }
    : { op, left: a * b, right: a, answer: b };
}

/** Rough effort in whole points. An assumption, to be replaced by real solving times. */
export function difficulty({ op, left, right, answer }: Question): number {
  const digits = 16 * String(answer).length;
  if (op === '+') return digits + (left % 10 + right % 10 >= 10 ? 25 : 0) + (left > 9 && right > 9 ? 15 : 0);
  if (op === '-') return digits + (left % 10 < right % 10 ? 35 : 0) + (right > 9 ? 15 : 0);
  const small = op === '×' ? left : right;
  const large = op === '×' ? right : answer;
  if (small === 10 || large % 10 === 0) return digits;
  return digits + (large > 12 ? 90 + 5 * small + (large % 10 > 5 ? 30 : 0) : 5);
}

/** Above the cutoff is "harder". Set near the middle of each operation (checked by a test). */
export const HARD_ABOVE: Readonly<Record<Operation, number>> = { '+': 63, '-': 47, '×': 172, '÷': 157 };
export const isHard = (q: Question): boolean => difficulty(q) > HARD_ABOVE[q.op];

const identity = (q: Question): string =>
  q.op === '+' ? `+${Math.min(q.left, q.right)},${Math.max(q.left, q.right)}` : `${q.op}${q.left},${q.right}`;

/** Groups of 8: each operation twice, once easier and once harder. No repeats in a round. */
export function createRound(seed: string, count = ROUND_QUESTIONS): Question[] {
  const random = createRandom(`v${QUESTIONS_VERSION}:${seed}`);
  const used = new Set<string>();
  const round: Question[] = [];
  while (round.length < count) {
    const group: Question[] = [];
    for (const op of OPERATIONS) for (const hard of [false, true]) {
      let q = make(op, random);
      while (isHard(q) !== hard || used.has(identity(q))) q = make(op, random);
      used.add(identity(q));
      group.push(q);
    }
    round.push(...shuffled(group, random));
  }
  return round.slice(0, count);
}

/** Same questions, different order inside each group of 8, so answers cannot be read out. */
export function orderForPlayer(round: readonly Question[], playerSeed: string): Question[] {
  const random = createRandom(`order:${playerSeed}`);
  const out: Question[] = [];
  for (let i = 0; i < round.length; i += GROUP_SIZE) out.push(...shuffled(round.slice(i, i + GROUP_SIZE), random));
  return out;
}
