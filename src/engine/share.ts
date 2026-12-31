import { EDITION } from '#game';
import { roundNumber } from './day.ts';
import { paceGaps, paceOf } from './stats.ts';

export interface Shareable { readonly day: string; readonly score: number; readonly sections: readonly number[] }
const SQUARE = { ahead: '🟩', level: '🟨', behind: '⬜' } as const;

/** The message a player sends. The same lines for everyone, good day or bad.
 *  `extra` is for facts only the server knows, such as a ranking. */
export function shareText(round: Shareable, before: readonly Shareable[], link: string, extra: readonly string[] = []): string {
  const gaps = paceGaps(round.sections, before.map((r) => r.sections));
  return [
    `${EDITION.title} #${roundNumber(Date.parse(round.day))}`,
    `${round.score} correct in 120 seconds`,
    gaps.map((g) => SQUARE[paceOf(g)]).join(''),
    ...extra,
    '',
    `Beat me: ${link}`,
  ].join('\n');
}
