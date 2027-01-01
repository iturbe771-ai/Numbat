import { EDITION } from '#game';
import { roundNumber } from './day.ts';
import { LEVELS, levelOf } from './levels.ts';

/** The message a player sends. The same lines for everyone, good day or bad. One green box for each level reached.
 *  `extra` is for facts only the server knows, such as a ranking. */
export function shareText(round: { readonly day: string; readonly score: number }, link: string, extra: readonly string[] = []): string {
  const reached = levelOf(round.score) + 1;
  return [
    `${EDITION.title} #${roundNumber(Date.parse(round.day))}`,
    `${round.score} correct in 120 seconds`,
    '🟩'.repeat(reached) + '⬜'.repeat(LEVELS.length - reached),
    ...extra,
    '',
    `Beat me: ${link}`,
  ].join('\n');
}
