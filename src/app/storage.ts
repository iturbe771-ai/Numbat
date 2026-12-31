import { EDITION } from '#game';
import type { Entry } from '../engine/game.ts';
import type { Timings } from './timings.ts';
import { COMPARABLE_QUESTIONS, COMPARABLE_RULES } from '../engine/questions.ts';

export type Kind = 'daily' | 'practice';
export type InputType = 'keyboard' | 'touch' | 'mixed';
export interface SavedRound {
  kind: Kind; day: string; finishedAt: number; score: number; misses: number; longestRun?: number;
  sections: number[]; autoClear: boolean; input: InputType; rules: number;
  /** Question version. Rounds saved before this was recorded were all version 1. */
  questions?: number;
}
/** A round in progress, so a reload can pick it up again. */
export interface ActiveRound {
  kind: Kind; day: string; seed: string; startedAt: number; entries: Entry[];
  autoClear: boolean; keys: number; taps: number; rules: number; questions?: number;
}

/** What was typed in one round, enough to list every answer. Only the latest daily round is kept. */
export type RoundLog = Pick<ActiveRound, 'kind' | 'day' | 'seed' | 'entries' | 'questions'>;

const memory = new Map<string, string>();
function read<T>(key: string, fallback: T): T {
  let raw: string | null | undefined;
  try { raw = localStorage.getItem(key); } catch { /* storage blocked: use memory */ }
  raw ??= memory.get(key);
  if (!raw) return fallback;
  try { return JSON.parse(raw) as T; } catch { return fallback; }
}
function write(key: string, value: unknown): void {
  const raw = JSON.stringify(value);
  memory.set(key, raw);
  try { localStorage.setItem(key, raw); } catch { /* kept in memory for this visit */ }
}

export const questionsVersion = (r: { questions?: number }): number => r.questions ?? 1;

const PRACTICE_KEPT = 2_000;
export const store = {
  rounds: (kind: Kind) => read<SavedRound[]>(`${EDITION.store}.${kind}`, []),
  /** Rounds that may be averaged and compared: one kind, with rules and questions that score alike.
   *  A round that was started always counts, even at zero. A day that was never started is simply absent. */
  history: (kind: Kind) => store.rounds(kind).filter((r) => COMPARABLE_RULES.includes(r.rules) && COMPARABLE_QUESTIONS.includes(questionsVersion(r))),
  /** Ranked and practice results are never mixed. One ranked result a day. */
  add(round: SavedRound): boolean {
    const all = store.rounds(round.kind);
    if (round.kind === 'daily' && all.some((r) => r.day === round.day)) return false;
    all.push(round);
    write(`${EDITION.store}.${round.kind}`, round.kind === 'practice' ? all.slice(-PRACTICE_KEPT) : all);
    return true;
  },
  active: () => read<ActiveRound | null>(`${EDITION.store}.active`, null),
  setActive: (round: ActiveRound | null) => write(`${EDITION.store}.active`, round),
  /** Today's totals from the score counter: how many players got each score. */
  totals: () => read<{ day: string; pairs: [number, number][] } | null>(`${EDITION.store}.totals`, null),
  setTotals: (t: { day: string; pairs: [number, number][] }) => write(`${EDITION.store}.totals`, t),
  /** Friends groups as last seen, and the name this player gave. */
  clubs: () => read<{ day: string; clubs: unknown } | null>(`${EDITION.store}.clubs`, null),
  setClubs: (c: { day: string; clubs: unknown }) => write(`${EDITION.store}.clubs`, c),
  nick: () => read(`${EDITION.store}.nick`, ''),
  setNick: (name: string) => write(`${EDITION.store}.nick`, name),
  /** Chosen by the player, as two letters. */
  country: () => read(`${EDITION.store}.country`, ''),
  setCountry: (code: string) => write(`${EDITION.store}.country`, code),
  log: () => read<RoundLog | null>(`${EDITION.store}.log`, null),
  setLog: (log: RoundLog) => write(`${EDITION.store}.log`, log),
  /** Answer times waiting to be sent. */
  unsent: () => read<Timings[]>(`${EDITION.store}.unsent`, []),
  setUnsent: (t: Timings[]) => write(`${EDITION.store}.unsent`, t),
  /** This player's code for share links, and whose link they came through. */
  code: () => read(`${EDITION.store}.code`, ''),
  setCode: (code: string) => write(`${EDITION.store}.code`, code),
  source: () => read<{ code: string; sent: boolean } | null>(`${EDITION.store}.source`, null),
  setSource: (s: { code: string; sent: boolean }) => write(`${EDITION.store}.source`, s),
  testCounter: () => read(`${EDITION.store}.testCounter`, false),
  autoClear: () => read(`${EDITION.store}.autoClear`, true),
  setAutoClear: (on: boolean) => write(`${EDITION.store}.autoClear`, on),
  race: () => read(`${EDITION.store}.race`, true),
  setRace: (on: boolean) => write(`${EDITION.store}.race`, on),
  raceExplained: () => read(`${EDITION.store}.raceExplained`, false),
  setRaceExplained: () => write(`${EDITION.store}.raceExplained`, true),
  /** Decides this player's order inside each group of 8. */
  player(): string {
    let id = read(`${EDITION.store}.player`, '');
    if (!id) write(`${EDITION.store}.player`, (id = randomId()));
    return id;
  },
};
export const randomId = (): string =>
  [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
