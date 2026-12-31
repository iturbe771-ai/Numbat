import { ROUND_MS, type Entry } from './game.ts';
import type { Question } from './questions.ts';

/** One sum as it was met: how long it took and what was typed wrongly first. */
export interface Attempt { readonly question: Question; readonly took: number; readonly wrong: readonly number[]; readonly solved: boolean }

/** Every sum in the order met. The last is the one the clock beat, unless the questions ran out. */
export function attempts(questions: readonly Question[], entries: readonly Entry[]): Attempt[] {
  const met: Attempt[] = [];
  let since = 0, wrong: number[] = [];
  for (const { at, value } of entries) {
    const question = questions[met.length];
    if (!question) break;
    if (value !== question.answer) { wrong.push(value); continue; }
    met.push({ question, took: at - since, wrong, solved: true });
    since = at; wrong = [];
  }
  const last = questions[met.length];
  if (last) met.push({ question: last, took: ROUND_MS - since, wrong, solved: false });
  return met;
}
