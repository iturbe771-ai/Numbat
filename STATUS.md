# Status: 31 December 2026

**Test version for the owner's friends, as two games from one source: Numbat and The 120.** The question it answers: which do people keep playing?

## Works
Daily round, practice, number pad, keyboard, race, runs, streaks, moonlit home screen, the walk and seven animals, results with Everyone, You and Pace, progress screen, settings, sharing, anonymous score counter and answer times, friends groups by invite link, friends' campfires on the walk.

## Known limits
- Animal score ranges are provisional until there are enough real scores (`TIERS` in `src/games/numbat/bush.ts`).
- Play in one tab only. Two tabs in the same round overwrite each other's answers.
- Scores live in one browser at one web address. Moving address starts a new history.
- Friends groups trust the score each page sends, like the counter. Fine among friends, not for public ranking.
- Results are checked only by the page itself. The score counter trusts the scores it is sent.
- Practice is open to everyone for testing.
- The font loads from Google. Host it ourselves before launch.
- Drop bear and Numbat need trademark checks before public launch.

## Next
1. Friends play both versions for a few days, then say which they would keep.
2. Set the animal ranges from real scores, and the difficulty from real answer times.
3. Written stage 2 design (server-checked rounds, moving a player to a new phone), reviewed before any server code.
