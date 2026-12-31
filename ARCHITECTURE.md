# Architecture

| Folder | Job | Knows about the screen? |
|---|---|---|
| `src/engine` | Questions, rules, scoring, checking, statistics | No |
| `src/app` | Screens, input, saving on the device. Shared by both games | Yes |
| `src/games/<game>` | `game.ts` name and storage names, `look.ts` what it adds to the shared screens, `look.css`, page head, icon | Yes |
| `tests` | Engine tests and a robot that plays the page | |

Plain TypeScript, no runtime dependencies. One page per game: Numbat about 166 KB, 40 KB of it animal drawings, The 120 about 83 KB.

Shared code imports `#game` and `#look`. `imports` in package.json points them at Numbat, or at The 120 when built or tested with the condition `the120`. A change in `src/engine` or `src/app` reaches both games.

## The bush
`src/games/numbat/bush.ts` draws the scene on a canvas and runs the torch and the walk. `animals.gen.ts` holds the drawings. During play the bush is one still picture, so it cannot slow typing. The walk starts with the score and buttons already on screen, and players who ask their device for less motion see the animal at once.

## Two version numbers
- `QUESTIONS_VERSION` is part of every seed. Changing it changes the questions.
- `RULES_VERSION` sets how answers are treated.
- Both are stored with every running and finished round. Rounds saved before question versions were recorded were all version 1.
- `COMPARABLE_RULES` and `COMPARABLE_QUESTIONS` list the versions whose scores may be averaged together.
- **Assumption:** rules 1 and 2 are pooled because they differ only in the pause when wrong answers are kept on screen. Not measured. Separate them if testing shows a difference.

## Checking a result
A round is a seed plus a list of `{at, value}` entries. `verify()` plays them again under the live rules, including the guessing pause, the wrong-answer setting and the rules version. It accepts only whole milliseconds and values that could be typed. It proves a log is possible. It does not prove that a person produced it or that its times are real.

`checkSubmission()` in `submission.ts` is the only way untrusted text should reach `verify()`. It refuses oversized, malformed or wrongly versioned data without failing, and ignores any claimed score. It expects the current version, so the server must keep the previous one available for rounds running during an update.

## Score counter (temporary)
The Supabase project "numbat" holds one row per player per day in `daily_scores_numbat`: day, random player ID, score. The page can only call `submit_score_numbat()`, which records a score once and returns totals, never players. The SQL is in `database/`. The key in `src/app/everyone.ts` is meant to be public. Copies served without https never count.

**It trusts whatever score it is sent.** Anyone technical could add fake ones. Clear the table before public launch. Stage 2 replaces it with checked rounds. Supabase pauses a free project after a week without use.

## Answer times
After a daily round the page sends how long each sum took to `submit_timings()`, which fills `round_timings`: game, day, question version, keyboard or touch, and per sum the operation, both numbers, milliseconds, wrong tries and whether it was solved. No player ID. The random row ID is new each round and only stops a resend being stored twice. With very few players a round could still be matched to a score by its day and total. Practice is never sent. Without a connection, up to 7 rounds wait on the device. SQL: `database/003_round_timings.sql`. Its purpose is to replace the assumed `difficulty()` with measured times.

## Who brought whom
Share links end in `#from-<code>`, group invites in `#join-<group>-<code>`. The code is the first 10 characters of the SHA-256 of the sharer's player ID, made on the device (`src/app/sources.ts`) and in the database (`share_code()`), so it needs no lookup table and cannot be turned back into the ID. A device that has never played remembers the first link it came through and sends it to `note_source()` when it starts its first daily round. Links opened in one browser and played in another are lost. SQL: `database/004_share_links.sql`.

## Names shared between the two games
Both pages sit at iturbe771-ai.github.io, so browsers let them see the same saved data. `src/games/<game>/game.ts` gives each its own names for saved data, daily questions and the counter. Do not change them after launch: players would lose their history.

## Not acceptable for ranked play yet
- The daily seed comes from the date inside the page, so future rounds can be worked out. The server must hold a secret seed.
- Eligibility, start times and scores live in the browser. Two tabs can resume the same round, but each keeps its own copy and the last to save overwrites the other's answers.
- **Stage 2 requirement, several tabs:** one attempt has one answer log, held by the server. A second tab must either take over the round and stop the first, or be refused. Answers from two tabs must never overwrite or merge into each other.
- The server must own the start time, the questions, eligibility and the final score.

## Stage 2 direction, design still to be written
Cloudflare Workers and D1. D1 is capped at 10 GB per database, so answer timings go to file storage, and all database access sits behind one module.
