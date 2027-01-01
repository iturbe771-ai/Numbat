import { EDITION } from '#game';
import { roundNumber } from './day.ts';
import { levelOf } from './levels.ts';

/** The message a player sends. The same lines for everyone, good day or bad. Five boxes, one green for every two levels, so it stays small in a chat.
 *  `extra` is for facts only the server knows, such as a ranking. */
export function shareText(round: { readonly day: string; readonly score: number }, link: string, extra: readonly string[] = []): string {
  const green = Math.ceil((levelOf(round.score) + 1) / 2);
  return [
    `${EDITION.title} #${roundNumber(Date.parse(round.day))}`,
    `${round.score} correct in 120 seconds`,
    '🟩'.repeat(green) + '⬜'.repeat(5 - green),
    ...extra,
    '',
    `Beat me: ${link}`,
  ].join('\n');
}
