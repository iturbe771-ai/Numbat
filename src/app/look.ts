import type { Finished } from './play.ts';
import type { ResultActions } from './results.ts';
import type { SavedRound } from './storage.ts';

/** How a game looks, beyond its style sheet. The shared screens are built first; these add to them or replace one.
 *  Each returns how to stop what it started. */
export interface Look {
  start?(): void;
  /** Adds to the finished home screen. */
  home?(root: HTMLElement): () => void;
  /** Adds to the finished play screen. Must not move or cost time while someone plays. */
  play?(root: HTMLElement): void;
  /** The screen after a daily round. `earlier` holds the rounds before it. */
  results(root: HTMLElement, finished: Finished, earlier: readonly SavedRound[], go: ResultActions): () => void;
  /** Lines for the shared message, after the squares. */
  share?(round: SavedRound): string[];
}
