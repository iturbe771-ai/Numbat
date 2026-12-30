import type { Question } from './questions.ts';

export const ROUND_MS = 120_000;
export const MISSES_BEFORE_PAUSE = 3;
export const PAUSE_MS = 1_000;

/** One completed answer, right or wrong. The server can re-run a list of these. */
export interface Entry { readonly at: number; readonly value: number }

export interface Game {
  readonly questions: readonly Question[];
  /** true: a full-length wrong answer clears itself. false: it stays until deleted. */
  readonly autoClear: boolean;
  readonly index: number;
  readonly input: string;
  readonly entries: readonly Entry[];
  readonly misses: number;
  readonly missesHere: number;
  /** Right answers in a row, now. Never affects the score. */
  readonly run: number;
  readonly pausedUntil: number;
}

export const createGame = (questions: readonly Question[], autoClear = true): Game =>
  ({ questions, autoClear, index: 0, input: '', entries: [], misses: 0, missesHere: 0, run: 0, pausedUntil: 0 });

export const isOver = (at: number): boolean => at >= ROUND_MS;
export const isPaused = (game: Game, at: number): boolean => at < game.pausedUntil;

/** Records one full answer. Does not check the clock or the pause: callers must. */
export function complete(game: Game, value: number, at: number): Game {
  const right = game.questions[game.index]?.answer === value;
  const entries = [...game.entries, { at, value }];
  if (right) return { ...game, entries, index: game.index + 1, input: '', missesHere: 0, run: game.run + 1 };
  const missesHere = game.missesHere + 1;
  const pause = missesHere >= MISSES_BEFORE_PAUSE; // the same in both wrong-answer modes
  return {
    ...game, entries, input: '', misses: game.misses + 1, run: 0,
    missesHere: pause ? 0 : missesHere,
    pausedUntil: pause ? at + PAUSE_MS : game.pausedUntil,
  };
}

/** `at` is milliseconds since the round started. */
export function pressDigit(game: Game, digit: number, at: number): Game {
  const question = game.questions[game.index];
  if (!question || at < 0 || isOver(at) || isPaused(game, at)) return game;
  if (game.input === '' && digit === 0) return game; // no answer starts with 0
  const input = game.input + digit;
  if (Number(input) === question.answer) return complete(game, question.answer, at);
  const length = String(question.answer).length;
  if (game.autoClear && input.length >= length) return complete(game, Number(input), at);
  // Kept on screen: one miss when it reaches full length, however much more is typed.
  if (!game.autoClear && input.length === length) return { ...complete(game, Number(input), at), input };
  return input.length > 6 ? game : { ...game, input };
}

export function pressDelete(game: Game, at: number): Game {
  return game.input === '' || isOver(at) ? game : { ...game, input: game.input.slice(0, -1) };
}
export function pressClear(game: Game, at: number): Game {
  return game.input === '' || isOver(at) ? game : { ...game, input: '' };
}

/** Rebuild a game from its entries: resumes after a reload. Trusts its input; use verify() for results from a player. */
export function replay(questions: readonly Question[], entries: readonly Entry[], autoClear = true): Game {
  return entries.reduce((game, e) => complete(game, e.value, e.at), createGame(questions, autoClear));
}
