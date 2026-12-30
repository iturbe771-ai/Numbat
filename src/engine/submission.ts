import type { Entry } from './game.ts';
import { QUESTIONS_VERSION, RULES_VERSION, type Question } from './questions.ts';
import { verify, type Verdict } from './result.ts';

/** The most entries a round could hold is far below this. */
export const MAX_ENTRIES = 2_000;
export const MAX_CHARACTERS = 64_000;

export interface Submission {
  readonly questions: number; readonly rules: number; readonly autoClear: boolean; readonly entries: readonly Entry[];
}
export type Refusal = { readonly valid: false; readonly reason: 'size' | 'format' | 'version' };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Turns untrusted text into a submission, or refuses it. Never throws. Unknown fields are dropped. */
export function readSubmission(raw: unknown): Submission | Refusal {
  const no = (reason: Refusal['reason']): Refusal => ({ valid: false, reason });
  if (typeof raw !== 'string') return no('format');
  if (raw.length > MAX_CHARACTERS) return no('size');
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return no('format'); }
  if (!isRecord(data) || typeof data.autoClear !== 'boolean' || !Array.isArray(data.entries)) return no('format');
  if (data.questions !== QUESTIONS_VERSION || data.rules !== RULES_VERSION) return no('version');
  if (data.entries.length > MAX_ENTRIES) return no('size');
  const entries: Entry[] = [];
  for (const e of data.entries as unknown[]) {
    if (!isRecord(e) || typeof e.at !== 'number' || typeof e.value !== 'number') return no('format');
    entries.push({ at: e.at, value: e.value });
  }
  return { questions: QUESTIONS_VERSION, rules: RULES_VERSION, autoClear: data.autoClear, entries };
}

/** The only way untrusted text should reach verify(). `questions` must come from the server, never the player. */
export function checkSubmission(raw: unknown, questions: readonly Question[]): Verdict | Refusal {
  const s = readSubmission(raw);
  return 'entries' in s ? verify(questions, s.entries, s.autoClear, s.rules) : s;
}
