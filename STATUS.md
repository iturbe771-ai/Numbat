# Status: 30 December 2026

**Test version for the owner's friends, beside the older Daily120 page.** The question it answers: which do people keep playing?

## Works
Daily round, practice, number pad, keyboard, race, runs, streaks, moonlit home screen, the walk and seven animals, results with Everyone, You and Pace, progress screen, settings, sharing, anonymous score counter.

## Known limits
- No friends or leagues. They need the server, so nothing about friends is shown.
- Animal score ranges are provisional until there are enough real scores (`TIERS` in `src/app/bush.ts`).
- Play in one tab only. Two tabs in the same round overwrite each other's answers.
- Scores live in one browser at one web address. Moving address starts a new history.
- Results are checked only by the page itself. The score counter trusts the scores it is sent.
- Practice is open to everyone for testing.
- The font loads from Google. Host it ourselves before launch.
- Drop bear and Numbat need trademark checks before public launch.

## Next
1. Friends play both versions for a few days, then say which they would keep.
2. Set the animal ranges from real scores.
3. Written stage 2 design (friends, leagues, server-checked rounds), reviewed before any server code.
