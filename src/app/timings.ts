import { EDITION } from '#game';
import { attempts } from '../engine/attempts.ts';
import type { Entry } from '../engine/game.ts';
import { ask } from './everyone.ts';
import type { Question } from '../engine/questions.ts';
import { randomId, store, type InputType } from './storage.ts';

/** How long each sum of one daily round took, to tune the difficulty. Never says who played: `p_id` is new each round
 *  and only stops a resend being stored twice. Each sum is [op, left, right, milliseconds, wrong tries, 1 if solved]. */
export interface Timings { p_game: string; p_id: string; p_day: string; p_questions: number; p_input: InputType; p_sums: [string, number, number, number, number, 0 | 1][] }

/** Enough for a week away from a connection. */
const KEPT = 7;
export function keepTimings(day: string, version: number, input: InputType, questions: readonly Question[], entries: readonly Entry[]): void {
  const sums = attempts(questions, entries).map(({ question: q, took, wrong, solved }): Timings['p_sums'][number] => [q.op, q.left, q.right, took, wrong.length, solved ? 1 : 0]);
  store.setUnsent([...store.unsent(), { p_game: EDITION.id, p_id: randomId(), p_day: day, p_questions: version, p_input: input, p_sums: sums }].slice(-KEPT));
}
/** Sends what is waiting. Without a connection it stays for the next visit. */
export async function sendTimings(): Promise<void> {
  for (const t of store.unsent()) if (await ask('submit_timings', { ...t })) store.setUnsent(store.unsent().filter((k) => k.p_id !== t.p_id));
}
