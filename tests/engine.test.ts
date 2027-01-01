import assert from 'node:assert/strict';
import test from 'node:test';
import { dayStreak, longestDayStreak, msToNextRound, roundNumber, utcDay, weekdayOf } from '../src/engine/day.ts';
import { createGame, pressClear, pressDelete, pressDigit, replay, ROUND_MS, type Entry, type Game } from '../src/engine/game.ts';
import { createRound, GROUP_SIZE, HARD_ABOVE, isHard, levelAt, OPERATIONS, orderForPlayer, QUESTIONS_VERSION, questionText, ROUND_QUESTIONS, RULES_VERSION, type Question } from '../src/engine/questions.ts';
import { median, secondsByOperation, slowest, summarise, usualBy, verify } from '../src/engine/result.ts';
import { EDITION } from '#game';
import { LEVELS, levelOf } from '../src/engine/levels.ts';
import { attempts } from '../src/engine/attempts.ts';
import { between, createRandom } from '../src/engine/random.ts';
import { improvement, movingAverage, standing, usualRange } from '../src/engine/stats.ts';
import { shareText } from '../src/engine/share.ts';
import { checkSubmission, MAX_CHARACTERS, MAX_ENTRIES } from '../src/engine/submission.ts';
import { distributionChart, historyChart, type Point } from '../src/app/chart.ts';

const seeds = Array.from({ length: 300 }, (_, i) => `daily:test-${i}`);
const type = (g: Game, value: number | string, at: number) => [...String(value)].reduce((s, d) => pressDigit(s, Number(d), at), g);
const solve = (qs: readonly Question[], times: number[]): Entry[] => times.map((at, i) => ({ at, value: qs[i]!.answer }));
const text = (q: Question) => questionText(q);

test('every question is right, whole and in range', () => {
  for (const seed of seeds) for (const q of createRound(seed)) {
    const { op, left, right, answer } = q;
    const real = op === '+' ? left + right : op === '-' ? left - right : op === '×' ? left * right : left / right;
    assert.equal(answer, real);
    assert.ok(Number.isInteger(answer) && answer >= 2, questionText(q));
    const [a, b] = op === '+' ? [left, right] : op === '-' ? [right, answer] : op === '×' ? [left, right] : [right, answer];
    assert.ok(a >= 2 && a <= (op === '+' || op === '-' ? 100 : 12) && b >= 2 && b <= 100, questionText(q));
  }
});

test('the round levels up: nothing hard at first, then a quarter, half, and mostly', () => {
  for (const seed of seeds) {
    const round = createRound(seed); assert.equal(round.length, ROUND_QUESTIONS);
    for (let i = 0; i < round.length; i += GROUP_SIZE) {
      const group = round.slice(i, i + GROUP_SIZE), level = levelAt(i), hard = group.filter(isHard).length;
      if (level === 1) for (const { op, left, right, answer } of group) assert.ok(op === '+' || op === '-' ? Math.max(right, answer) <= 40 && left <= 40 : (op === '×' ? Math.max(left, right) : Math.max(right, answer)) <= 10);
      else assert.equal(hard, { 2: 2, 3: 4, 4: 6 }[level]);
      for (const op of OPERATIONS) assert.ok(group.some((q) => q.op === op), `${op} missing from ${i}`);
    }
  }
});

test('the week gets harder from Monday to Sunday, and every day starts gently', () => {
  assert.deepEqual(['2027-01-04', '2026-12-31', '2027-01-03'].map(weekdayOf), [0, 3, 6]);
  const hard = Array.from({ length: 7 }, (_, day) => seeds.slice(0, 60).reduce((n, seed) => n + createRound(seed, day).slice(0, 48).filter(isHard).length, 0));
  hard.slice(1).forEach((n, i) => assert.ok(n > hard[i]! || (i === 5 && n >= hard[i]!), `${hard}`));
  for (let day = 0; day < 7; day++) for (let i = 0; i < 8; i++) assert.equal(levelAt(i, day), 1);
});

test('the harder cutoff sits near the middle of each operation', () => {
  for (const op of OPERATIONS) {
    let hard = 0, all = 0;
    for (let a = 2; a <= (op === '+' || op === '-' ? 100 : 12); a++) for (let b = 2; b <= 100; b++) {
      const q: Question = op === '+' ? { op, left: a, right: b, answer: a + b } : op === '-' ? { op, left: a + b, right: a, answer: b }
        : op === '×' ? { op, left: a, right: b, answer: a * b } : { op, left: a * b, right: a, answer: b };
      all++; if (isHard(q)) hard++;
    }
    assert.ok(hard / all > 0.35 && hard / all < 0.6, `${op} ${HARD_ABOVE[op]} ${hard / all}`);
  }
});

test('no question repeats in a round, including the same addition turned round', () => {
  for (const seed of seeds) {
    const keys = createRound(seed).map((q) => (q.op === '+' ? `+${[q.left, q.right].sort((a, b) => a - b)}` : text(q)));
    assert.equal(new Set(keys).size, keys.length);
  }
});

test('a round can be recreated exactly, and different days differ', () => {
  assert.deepEqual(createRound('daily:2026-12-30'), createRound('daily:2026-12-30'));
  assert.notDeepEqual(createRound('daily:2026-12-30'), createRound('daily:2026-12-31'));
  // Fixed copy: this fails if a change would silently alter past rounds. If intended, raise QUESTIONS_VERSION.
  assert.equal(createRound('daily:2026-12-30').slice(0, 8).map(text).join(' '), '22 − 10 18 + 9 24 ÷ 4 10 − 2 7 × 7 8 + 9 6 ÷ 3 5 × 2');
});

test('players get the same questions in each group, in a different order', () => {
  const round = createRound('daily:2026-12-30');
  const a = orderForPlayer(round, 'ana'), b = orderForPlayer(round, 'ben');
  assert.notDeepEqual(a.map(text), b.map(text));
  assert.deepEqual(a, orderForPlayer(round, 'ana'));
  for (let i = 0; i < round.length; i += GROUP_SIZE)
    assert.deepEqual(a.slice(i, i + GROUP_SIZE).map(text).sort(), b.slice(i, i + GROUP_SIZE).map(text).sort());
});

const Q: Question[] = [
  { op: '×', left: 7, right: 45, answer: 315 }, { op: '+', left: 3, right: 5, answer: 8 }, { op: '-', left: 90, right: 4, answer: 86 },
];
test('the last right digit moves on by itself', () => {
  let g = type(createGame(Q), 31, 500);
  assert.equal(g.index, 0); assert.equal(g.input, '31');
  g = pressDigit(g, 5, 900);
  assert.equal(g.index, 1); assert.equal(g.input, ''); assert.deepEqual(g.entries, [{ at: 900, value: 315 }]);
});
test('a full-length wrong answer clears and counts as a miss, without losing points', () => {
  const g = type(createGame(Q), 316, 500);
  assert.equal(g.index, 0); assert.equal(g.input, ''); assert.equal(g.misses, 1);
  assert.equal(type(g, 315, 900).index, 1);
});
test('with clearing off, a wrong answer stays until the player deletes it', () => {
  let g = type(createGame(Q, false), 316, 500);
  assert.equal(g.input, '316'); assert.equal(g.misses, 1);
  assert.equal(pressDigit(g, 4, 550).misses, 1, 'one miss, however much is typed');
  g = pressDigit(pressDelete(g, 600), 5, 700);
  assert.equal(g.index, 1);
  assert.equal(pressClear(type(createGame(Q, false), 99, 1), 2).input, '');
});
test('three misses on one question pause input for a second', () => {
  let g = createGame(Q);
  for (const at of [100, 200, 300]) g = type(g, 999, at);
  assert.equal(type(g, 315, 1_299).index, 0);
  assert.equal(type(g, 315, 1_300).index, 1);
});
test('runs count right answers in a row and end on a miss, in both modes', () => {
  for (const clear of [true, false]) {
    let g = type(type(createGame(Q, clear), 315, 100), 8, 200);
    assert.equal(g.run, 2);
    g = type(g, 11, 300); assert.equal(g.run, 0);
    g = type(pressClear(g, 350), 86, 400); assert.equal(g.run, 1);
    assert.equal(summarise(Q, g.entries).longestRun, 2);
  }
});
test('usual pace grows through the round and ends on the average score', () => {
  const rounds = [[6, 6, 6, 6, 6, 6], [10, 8, 8, 8, 8, 8]];
  assert.equal(usualBy(0, rounds), 0); assert.equal(usualBy(10_000, rounds), 4);
  assert.equal(usualBy(20_000, rounds), 8); assert.equal(usualBy(ROUND_MS, rounds), 43);
  assert.equal(usualBy(5_000, []), 0);
});
test('attempts: every sum in order, its own time and wrong tries, and the one the clock beat', () => {
  const qs = createRound('daily:test-1'), [a, b, c] = qs as [Question, Question, Question];
  const met = attempts(qs, [{ at: 1_000, value: a.answer }, { at: 2_000, value: b.answer + 1 }, { at: 4_500, value: b.answer }, { at: 9_000, value: c.answer + 1 }]);
  assert.deepEqual(met.map(({ took, wrong, solved }) => [took, wrong.length, solved]), [[1_000, 0, true], [3_500, 1, true], [115_500, 1, false]]);
  assert.deepEqual(met.map((m) => m.question), [a, b, c]);
  assert.equal(attempts(qs, qs.map((q, i) => ({ at: i, value: q.answer }))).length, qs.length, 'no extra row when the questions run out');
});
test('day streaks survive until a day is missed', () => {
  const days = ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31'];
  assert.equal(dayStreak(days, '2026-12-31'), 4); assert.equal(dayStreak(days, '2027-01-01'), 4);
  assert.equal(dayStreak(days, '2027-01-02'), 0); assert.equal(dayStreak([], '2027-01-02'), 0);
});
test('a leading zero is ignored', () => assert.equal(pressDigit(createGame(Q), 0, 1).input, ''));
test('answers count up to, not at, 120 seconds', () => {
  assert.equal(type(createGame(Q), 315, ROUND_MS - 1).index, 1);
  assert.equal(type(createGame(Q), 315, ROUND_MS).index, 0);
  assert.equal(type(createGame(Q), 315, -1).index, 0);
});

test('results add up', () => {
  const qs = createRound('x'), entries = [...solve(qs, [1_000, 1_900, 20_000, 119_999])];
  entries.splice(1, 0, { at: 1_200, value: 99_999 });
  const r = summarise(qs, entries);
  assert.equal(r.score, 4); assert.equal(r.misses, 1);
  assert.deepEqual(r.sections, [2, 1, 0, 0, 0, 1]);
  assert.equal(r.perSecond[1], 2); assert.equal(r.perSecond.length, 120); assert.equal(r.perSecond[119], 1);
  assert.deepEqual(r.answered.map((a) => a.took), [1_000, 900, 18_100, 99_999]);
  assert.equal(slowest(r.answered, 1)[0]!.took, 99_999);
  assert.ok(secondsByOperation(r.answered).every((o) => o.seconds > 0));
});
test('resuming from saved entries gives the same game', () => {
  let g = createGame(Q); g = type(type(type(g, 111, 50), 315, 100), 8, 200);
  const back = replay(Q, g.entries);
  assert.equal(back.index, 2); assert.equal(back.misses, 1); assert.deepEqual(back.entries, g.entries);
});
const check = (qs: readonly Question[], entries: Entry[], clear = true) => verify(qs, entries, clear, RULES_VERSION);
test('the check recalculates scores and rejects impossible ones', () => {
  const qs = createRound('x');
  const good = solve(qs, Array.from({ length: 60 }, (_, i) => 1_500 + i * 1_900));
  assert.deepEqual(check(qs, good), { valid: true, score: 60, suspicious: false });
  assert.deepEqual(check(qs, [{ at: ROUND_MS, value: 1 }]), { valid: false, reason: 'time' });
  assert.deepEqual(check(qs, [{ at: NaN, value: 1 }]), { valid: false, reason: 'time' });
  assert.deepEqual(check(Q, [{ at: 5, value: 999 }, { at: 4, value: 315 }]), { valid: false, reason: 'order' });
  assert.deepEqual(check(Q, [{ at: 5, value: 9 }]), { valid: false, reason: 'value' }, 'too short to be a full answer');
  assert.deepEqual(check(Q, solve(Q, [1, 2, 3]).concat({ at: 4, value: 1 })), { valid: false, reason: 'value' }, 'no such question');
  assert.deepEqual(verify(qs, good, true, 1), { valid: false, reason: 'rules' });
  assert.deepEqual(check(qs, solve(qs, Array.from({ length: 200 }, (_, i) => i * 50))), { valid: true, score: 200, suspicious: true });
});
test('REGRESSION: values and times the game could never record are refused', () => {
  const sum: Question[] = [{ op: '+', left: 11, right: 12, answer: 23 }];
  for (const value of [-1, -23, 2.5, 5, 230, 0, NaN, Infinity, 1e21])
    assert.deepEqual(check(sum, [{ at: 1_000, value }]), { valid: false, reason: 'value' }, String(value));
  for (const at of [1_000.5, -1, NaN, Infinity, ROUND_MS])
    assert.deepEqual(check(sum, [{ at, value: 23 }]), { valid: false, reason: 'time' }, String(at));
  assert.deepEqual(check(sum, [{ at: 1_000, value: 24 }, { at: 1_400, value: 23 }]), { valid: true, score: 1, suspicious: false });
});
test('untrusted text is refused safely, never thrown on', () => {
  const good = { questions: QUESTIONS_VERSION, rules: RULES_VERSION, autoClear: true, entries: [{ at: 1_000, value: 315 }] };
  const send = (change: object) => checkSubmission(JSON.stringify({ ...good, ...change }), Q);
  assert.deepEqual(send({}), { valid: true, score: 1, suspicious: false });
  assert.deepEqual(send({ score: 999 }), { valid: true, score: 1, suspicious: false }, 'a claimed score is ignored');
  for (const raw of [undefined, null, 7, {}, '', '{', 'null', '[]', '"x"', '{"entries":[]}']) assert.deepEqual(checkSubmission(raw, Q), { valid: false, reason: 'format' });
  for (const entries of [null, {}, 'x', [null], [7], [[1, 2]], [{}], [{ at: '1000', value: 315 }], [{ at: 1_000, value: '315' }], [{ at: 1_000 }]]) assert.deepEqual(send({ entries }), { valid: false, reason: 'format' });
  assert.deepEqual(send({ autoClear: 'yes' }), { valid: false, reason: 'format' });
  for (const v of [{ rules: 1 }, { rules: '2' }, { rules: null }, { questions: 1 }, { questions: undefined }]) assert.deepEqual(send(v), { valid: false, reason: 'version' });
  assert.deepEqual(send({ entries: Array(MAX_ENTRIES + 1).fill({ at: 1, value: 1 }) }), { valid: false, reason: 'size' });
  assert.deepEqual(checkSubmission(' '.repeat(MAX_CHARACTERS + 1), Q), { valid: false, reason: 'size' });
});
test('REGRESSION: an answer during the guessing pause is refused by the game and the check, in both modes', () => {
  for (const clear of [true, false]) {
    const misses = [100, 200, 300].map((at) => ({ at, value: 999 }));
    let g = createGame(Q, clear);
    for (const m of misses) g = type(pressClear(g, m.at), m.value, m.at);
    assert.equal(type(pressClear(g, 700), 315, 700).index, 0);
    assert.deepEqual(check(Q, [...misses, { at: 700, value: 315 }], clear), { valid: false, reason: 'pause' });
    assert.equal(type(pressClear(g, 1_300), 315, 1_300).index, 1);
    assert.deepEqual(check(Q, [...misses, { at: 1_300, value: 315 }], clear), { valid: true, score: 1, suspicious: false });
  }
});
test('the check agrees with the live game on thousands of random key presses', () => {
  const random = createRandom('fuzz');
  for (let round = 0; round < 60; round++) {
    const clear = round % 2 === 0, qs = createRound(`fuzz${round}`);
    let g = createGame(qs, clear), at = 0;
    while ((at += between(random, 20, 400)) < ROUND_MS) {
      const answer = String(qs[g.index]!.answer), roll = between(random, 0, 9);
      if (roll === 0) g = pressDelete(g, at);
      else if (roll === 1) g = pressClear(g, at);
      else g = pressDigit(g, roll < 8 && answer.startsWith(g.input) ? Number(answer[g.input.length] ?? 0) : between(random, 0, 9), at);
    }
    const verdict = check(qs, [...g.entries], clear);
    assert.ok(verdict.valid, JSON.stringify(verdict)); assert.equal(verdict.score, g.index); assert.ok(g.index > 10);
  }
});

test('moving averages start only when there are enough games', () => {
  assert.deepEqual(movingAverage([1, 2, 3, 4], 3), [null, null, 2, 3]);
  assert.equal(movingAverage(Array(29).fill(5), 30).filter((v) => v !== null).length, 0);
});
test('improvement needs 14 games and compares separate groups', () => {
  assert.deepEqual(improvement([...Array(7).fill(0), ...Array(7).fill(5)]), { points: 5, percent: null });
  assert.equal(improvement(Array(13).fill(40)), null);
  assert.deepEqual(improvement([...Array(7).fill(40), ...Array(7).fill(50)]), { points: 10, percent: 25 });
});
test('usual range is the middle of recent games', () => {
  assert.equal(usualRange(Array(9).fill(1)), null);
  assert.deepEqual(usualRange([1, 41, 42, 43, 44, 45, 46, 47, 48, 99]), [41, 48]);
});
test('REGRESSION: only players actually beaten count, and ties share a rank', () => {
  const counts = new Map([[40, 2], [50, 4], [60, 2]]);
  assert.deepEqual(standing(counts, 50), { players: 8, median: 50, betterThan: 25, rank: 3, tied: 4 });
  assert.deepEqual(standing(counts, 60), { players: 8, median: 50, betterThan: 75, rank: 1, tied: 2 });
  assert.deepEqual(standing(new Map([[55, 50]]), 55), { players: 50, median: 55, betterThan: 0, rank: 1, tied: 50 });
  assert.equal(standing(new Map([[50, 1]]), 50)!.betterThan, 0);
  assert.equal(standing(new Map(), 50), null); assert.equal(standing(new Map([[50, 0]]), 50), null);
});
test('the median from counts matches the median from every score, and copes with 50 million players', () => {
  const random = createRandom('median');
  for (let i = 0; i < 300; i++) {
    const counts = new Map(Array.from({ length: between(random, 1, 12) }, () => [between(random, 0, 90), between(random, 1, 5)] as const));
    const all = [...counts].flatMap(([s, n]) => Array<number>(n).fill(s));
    assert.equal(standing(counts, 40)!.median, median(all));
  }
  assert.equal(standing(new Map([[40, 25_000_000], [41, 25_000_000]]), 41)!.median, 40.5);
});
const yOf = (svg: string, name: string) => [...svg.match(new RegExp(`class="${name}" d="([^"]+)"`))![1]!.matchAll(/[ML]\S+ (\S+)/g)].map((m) => +m[1]!);
const played = (scores: number[], gap = 1): Point[] => scores.map((score, i) => ({ score, day: utcDay(Date.UTC(2027, 0, 1 + i * gap)) }));
test('REGRESSION: averages built on earlier games stay inside the history chart', () => {
  for (const [a, b] of [[20, 80], [80, 20], [0, 200]] as const) {
    const svg = historyChart(played([...Array(30).fill(a), ...Array(30).fill(b)]), { show: 30, height: 190, byDate: true });
    for (const y of [...yOf(svg, 'a30'), ...yOf(svg, 'a7')]) assert.ok(y >= 0 && y <= 170, `${a} then ${b}: ${y}`);
  }
});
test('the first 7-game and 30-game averages show as a point, exactly on time', () => {
  const chart = (n: number) => historyChart(played(Array(n).fill(40)), { byDate: true });
  assert.doesNotMatch(chart(6), /a7|7-game/); assert.match(chart(7), /class="a7 only".*7-game/s); assert.match(chart(8), /path class="a7"/);
  assert.doesNotMatch(chart(29), /a30|30-game/); assert.match(chart(30), /class="a30 only".*30-game/s); assert.match(chart(31), /path class="a30"/);
  assert.equal(historyChart([], { byDate: true }), '');
});
test('daily scores sit on their dates, so a missed day is a gap', () => {
  const svg = historyChart([{ day: '2027-01-01', score: 40 }, { day: '2027-01-02', score: 41 }, { day: '2027-01-11', score: 42 }], { byDate: true });
  const x = [...svg.matchAll(/circle cx="([^"]+)"/g)].map((m) => +m[1]!);
  assert.ok(Math.abs((x[2]! - x[1]!) / (x[1]! - x[0]!) - 9) < 0.1, x.join());
  assert.match(svg, />1 Jan</); assert.match(svg, />6 Jan</); assert.match(svg, />11 Jan</);
});
test('REGRESSION: your score, your average and the median always fit on the distribution', () => {
  const cases: [Map<number, number>, number, number | null][] = [
    [new Map([[20, 30], [25, 30]]), 25, 70], [new Map([[60, 50]]), 60, 3], [new Map([[0, 50]]), 0, 0], [new Map([[30, 60], [240, 1]]), 240, 31], [new Map([[55, 50]]), 55, null],
  ];
  for (const [counts, you, average] of cases) {
    const svg = distributionChart(counts, you, average, standing(counts, you)!.median);
    const xs = [...svg.matchAll(/ x[12]?="([^"]+)"/g)].map((m) => +m[1]!);
    assert.ok(xs.every((x) => x >= 0 && x <= 342), xs.join());
    assert.equal(svg.includes('class="avg"'), average !== null);
  }
  assert.equal(distributionChart(new Map(), 1, 1, 1), '');
});
test('REGRESSION: no choice of scores puts a bar or marker outside the distribution, or drops a player', () => {
  const inside = (counts: Map<number, number>, you: number, average: number | null, name: string) => {
    const svg = distributionChart(counts, you, average, standing(counts, you)!.median);
    for (const [, x] of svg.matchAll(/ x[12]?="([^"]+)"/g)) assert.ok(+x! >= 0 && +x! <= 342, `${name}: x=${x}`);
    const bars = [...svg.matchAll(/<rect[^>]* x="([^"]+)" width="([^"]+)"[^>]* height="([^"]+)"/g)];
    for (const [, x, width] of bars) assert.ok(+x! + +width! <= 342, `${name}: bar`);
    assert.equal(bars.filter((b) => +b[3]! > 0).length, new Set([...counts.keys()].map((s) => Math.floor(s / 5))).size, `${name}: a bar is missing`);
  };
  inside(new Map([[20, 20], [44, 30]]), 44, 30, "ChatGPT's case");
  for (let a = 0; a <= 90; a++) for (let b = a; b <= a + 45; b++) {
    inside(new Map([[a, 20], [b, 30]]), b, (a + b) / 2, `${a} and ${b}`);
    inside(new Map([[a, 20], [b, 30]]), a, null, `${a} and ${b}, no average`);
  }
});
test('no pair of scores leaves the history chart', () => {
  for (let a = 0; a <= 90; a++) for (let b = 0; b <= 90; b++) {
    const svg = historyChart(played([a, b]), { byDate: true });
    for (const [, y] of svg.matchAll(/ cy="([^"]+)"/g)) assert.ok(+y! >= 0 && +y! <= 170, `${a} then ${b}: ${y}`);
  }
});
test('the longest day streak looks at all of history', () => {
  assert.equal(longestDayStreak(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-09']), 3);
  assert.equal(longestDayStreak([]), 0);
});
test('days turn over at midnight UTC', () => {
  const before = Date.UTC(2026, 11, 30, 23, 59, 59), after = Date.UTC(2026, 11, 31);
  assert.equal(utcDay(before), '2026-12-30'); assert.equal(utcDay(after), '2026-12-31');
  assert.equal(roundNumber(before), 1); assert.equal(roundNumber(after), 2);
  assert.equal(msToNextRound(before), 1_000);
});
test('a shared result has one green box for each level reached', () => {
  assert.equal(shareText({ day: '2026-12-30', score: 20 }, 'https://x/'), EDITION.title + ' #1\n20 correct in 120 seconds\n🟩🟩🟩⬜⬜⬜⬜⬜⬜⬜\n\nBeat me: https://x/');
  assert.equal(shareText({ day: '2027-01-06', score: 80 }, 'https://x/', ['Better than 70% of players']),
    EDITION.title + ' #8\n80 correct in 120 seconds\n🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩\nBetter than 70% of players\n\nBeat me: https://x/');
  let last = 0;
  for (let score = 0; score <= 240; score++) { const level = levelOf(score); assert.ok(level >= last && level < LEVELS.length); last = level; assert.equal([...shareText({ day: '2026-12-30', score }, 'x').split('\n')[2]!].length, LEVELS.length); }
  LEVELS.forEach((from, i) => { assert.equal(levelOf(from), i); if (from) assert.equal(levelOf(from - 1), i - 1); });
});
