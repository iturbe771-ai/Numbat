import { EDITION } from '../edition.ts';
const DAY_MS = 86_400_000;
/** Round 1. The final number sequence is set at public launch. */
const FIRST_DAY = Date.UTC(2026, 11, 30) / DAY_MS;

export const utcDay = (now: number): string => new Date(now).toISOString().slice(0, 10);
export const roundNumber = (now: number): number => Math.max(1, Math.floor(now / DAY_MS) - FIRST_DAY + 1);
/** 0 is Monday, 6 is Sunday. */
export const weekdayOf = (day: string): number => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const dayNumber = (day: string): number => Date.parse(day) / DAY_MS;
/** Everyone's questions for a day come from this. In stage 2 the server adds a secret. */
export const dailySeed = (day: string): string => `${EDITION.seed}:${day}`;
/** Days played in a row, up to today. Not having played yet today does not break it. */
export function dayStreak(days: readonly string[], today: string): number {
  const played = new Set(days.map((d) => Date.parse(d) / DAY_MS));
  let day = Date.parse(today) / DAY_MS, streak = 0;
  if (!played.has(day)) day--;
  while (played.has(day)) { streak++; day--; }
  return streak;
}
export function longestDayStreak(days: readonly string[]): number {
  return Math.max(0, ...days.map((d) => dayStreak(days, d)));
}
export const msToNextRound = (now: number): number => DAY_MS - (now % DAY_MS);
