import { between, createRandom, shuffled, type Random } from './random.ts';

export type Operation = '+' | '-' | '×' | '÷';
export interface Question {
  readonly op: Operation;
  readonly left: number;
  readonly right: number;
  readonly answer: number;
}

/** Part of every seed. Raise it only when question generation changes. */
export const QUESTIONS_VERSION = 2; // 2: the round levels up, and the week does too
/** Stored with every result. Raise it when play or scoring changes. 2: the guessing pause applies in both wrong-answer modes. */
export const RULES_VERSION = 2;
/** Rules whose scores may be averaged together. Leave a version out if a change moves scores materially. */
export const COMPARABLE_RULES: readonly number[] = [1, 2];
/** Question versions whose scores are shown together. 1 and 2 are pooled during testing only, although 2 starts easier.
 *  At public launch the list starts again with one version. */
export const COMPARABLE_QUESTIONS: readonly number[] = [1, 2];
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

/** The round levels up, and sooner each day from Monday to Sunday. Everyone meets the same levels in the same place.
 *  1: small sums and tables to 10. 2: two harder sums in 8, and tables to 12. 3: half harder. 4: six harder in 8.
 *  Each row is a weekday: how many groups of 8 come before levels 2, 3 and 4. */
const WEEK = [[3, 6, 9], [3, 5, 8], [2, 4, 7], [2, 3, 6], [1, 3, 5], [1, 2, 4], [1, 2, 3]] as const;
/** Practice always uses Wednesday, the middle of the week. */
export const MIDWEEK = 2;
export const levelAt = (index: number, weekday = MIDWEEK): 1 | 2 | 3 | 4 => {
  const group = Math.floor(index / GROUP_SIZE), [two, three, four] = WEEK[weekday]!;
  return group < two ? 1 : group < three ? 2 : group < four ? 3 : 4;
};

interface Wanted { readonly op: Operation; readonly kind: 'warm' | 'table' | 'easy' | 'hard' }
function plan(group: number, weekday: number): Wanted[] {
  const level = levelAt(group * GROUP_SIZE, weekday), odd = group % 2 === 1;
  const each = (kind: Wanted['kind']): Wanted[] => OPERATIONS.map((op) => ({ op, kind }));
  if (level === 1) return [...each('warm'), ...each('warm')];
  const gentle: Wanted[] = [{ op: '+', kind: 'easy' }, { op: '-', kind: 'easy' }, { op: '×', kind: 'table' }, { op: '÷', kind: 'table' }];
  if (level === 2) return [...gentle, ...gentle.map((w): Wanted => (odd === (w.op === '+' || w.op === '-') ? { op: w.op, kind: 'hard' } : w))];
  if (level === 3) return [...each('hard'), ...each('easy')];
  return [...each('hard'), { op: odd ? '-' : '+', kind: 'hard' }, { op: odd ? '÷' : '×', kind: 'hard' }, { op: odd ? '+' : '-', kind: 'easy' }, { op: odd ? '×' : '÷', kind: 'easy' }];
}
function draw({ op, kind }: Wanted, random: Random): Question {
  const two = (low: number, high: number, low2 = low, high2 = high) => [between(random, low, high), between(random, low2, high2)] as const;
  const small = kind === 'warm' ? 10 : 12;
  if (kind === 'easy' || kind === 'hard') { let q = make(op, random); while (isHard(q) !== (kind === 'hard')) q = make(op, random); return q; }
  const [a, b] = op === '+' || op === '-' ? two(2, 20) : two(2, small);
  return op === '+' ? { op, left: a, right: b, answer: a + b } : op === '-' ? { op, left: a + b, right: a, answer: b }
    : op === '×' ? { op, left: a, right: b, answer: a * b } : { op, left: a * b, right: a, answer: b };
}

/** How a question reads on screen. */
export const questionText = ({ op, left, right }: Question): string => `${left} ${op === '-' ? '−' : op} ${right}`;

/** Groups of 8, one level at a time. No repeats in a round. */
export function createRound(seed: string, weekday = MIDWEEK, count = ROUND_QUESTIONS): Question[] {
  const random = createRandom(`v${QUESTIONS_VERSION}:${seed}`);
  const used = new Set<string>();
  const round: Question[] = [];
  for (let g = 0; round.length < count; g++) {
    const group = plan(g, weekday).map((wanted) => {
      let q = draw(wanted, random);
      while (used.has(identity(q))) q = draw(wanted, random);
      used.add(identity(q));
      return q;
    });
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
