# Product

Rules version 2, questions version 2.

| Rule | Now |
|---|---|
| Length | 120 seconds after a 3-2-1 countdown |
| Addition | (2 to 100) + (2 to 100) |
| Subtraction | Addition in reverse, answers 2 to 100 |
| Multiplication | (2 to 12) × (2 to 100) |
| Division | Multiplication in reverse, always whole |
| Levels | The round gets harder, in the same places for everyone, and sooner each day from Monday to Sunday (`WEEK` in questions.ts). Level 1: up to 20 + 20, and tables to 10. 2: two harder sums in 8, tables to 12. 3: half harder. 4: six harder in 8. The first 8 are always level 1. Practice uses Wednesday. "Harder" is an assumption until we have real solving times |
| Not used | Brackets, for now. Negative answers, which would need a minus key |
| Order | Same questions for everyone, shuffled differently per player inside each group. Players can therefore meet different questions in the last group they reach |
| Right answer | Moves on at the last digit, no Enter key |
| Wrong answer | A full-length wrong answer is one miss and costs no points. Setting: flashes red and clears (default), or stays red until deleted |
| Guessing | Three misses on one question pause digits for 1 second, in both settings |
| Score | Number of right answers |
| Daily round | One a day, new at midnight UTC. Used up as soon as question 1 appears. Cancel works during the countdown |
| Abandoned round | Scores what was earned before leaving, including 0. A day never started is simply missing |
| Midnight | A round belongs to the UTC day on which question 1 appears, even if the countdown began the day before. It keeps its full 120 seconds past midnight |
| Reload | Resumes with the clock running. After time is up, answers so far are the score |
| Voided attempt | If we change the rules or questions while a round is running, that attempt is void and the day can be played again |
| Practice | Fresh questions. Never mixed with daily results |

## Statistics
Daily and practice are always separate. Missed days are left out, never zero. A started round always counts, even at zero. The same rule applies to averages, streaks, the distribution and leagues.

| Measure | Definition | Needs |
|---|---|---|
| 7-game, 30-game average | Mean of the last 7 or 30 games | 7, 30 games. Before that it says "so far" |
| Improvement | Last 7 games minus first 7. Under 2 points reads "about level". No percentage if the first 7 averaged zero | 14 games |
| Range so far | Middle 80% of the last 30 games. Describes the past, predicts nothing | 10 games |
| History chart | Daily rounds sit on their dates, so missed days are gaps. Averages count games. Periods are games, not days |
| Pace blocks | Answers per 20 seconds against your average for that block, over the last 30 games. A first round is compared with a steady version of itself, allowing for the sums getting harder | 1 game |
| Today's verdict | Your score against the median of everyone who played that day, because days differ in difficulty | 2 players |
| Race | Your average pace over the last 30 games of the same kind. The end is your best | 1 earlier game |
| Better than X% | Share of all players with a lower score, rounded down. Ties are not beaten. The only percentage used anywhere, including in shared results | 1 beaten player. The chart shows from the first player |
| Rank | Equal scores share the best rank: 1, 2, 2, 4 | 1 player |

## What the owner can see
A private dashboard counts players, returns, groups, and who started, shared or invited, each at most once per player per day. Players are random numbers. No names, addresses or devices.

## Brand
Working name: Numbat, provisional until trademark checks before public launch. A small mint silhouette with a striped back sits beside the name on the home and results screens. The favicon is a bolder head and shoulders. Never during play.

The 120: 120 seconds, as many sums as you can. Same game, no animals: the name alone as its brand, and a 1.5-second replay after a daily round instead of the walk.

## Animals
Ten, by score in 120 seconds: kangaroo 0, emu 14, wombat 18, echidna 22, platypus 26, bilby 31, quoll 37, night parrot 45, Tasmanian tiger 60 (extinct), drop bear 80 (mythical). Provisional, set from the first 13 rounds (`src/engine/levels.ts`). Each is found where it would really live; only the drop bear is up a tree. No collections, unlocks, predators or currencies.

After a daily round you walk in, passing other eyes in the dark, more of them the further you go. The torch looks around while only the animal's eyes show, then settles on it: about 5 seconds in all, or steer it by hand. It never delays the score or Share.

## Words on screen
The fewest words that carry the meaning. Fragments are fine, full sentences are not needed. If a screen works without a line of text, leave the line out.

## Screens
Home, settings, race explanation (once), play, results, progress. Daily results show the score and buttons at once, then the walk, then five tabs: Everyone, Country, Friends, You, Pace. Practice results keep the 1.5-second replay.

After today's round, the home screen keeps the same tabs, so the numbers can be seen again any time that day.

## Friends
A player gives a name (16 characters), names a group (24) and sends the invite link. No sign-up. One round counts in every group; up to 10 groups each, 50 people a group. Tables: today, this week (total points since Monday, UTC, so a missed day costs points), 30 days (average, from 15). Averages use calendar days and only days played. Equal scores share the best rank. Leaving deletes your name from the group, and an empty group is deleted. Only members can see a group.

Answers lists every sum of the round with its answer, wrong tries crossed out, the time each took, and the sum the clock beat. Today's list stays available from the home screen.

## Sharing
Share is the main button after a daily round, on the results and home screens. Phones open their own share screen, which includes Copy. Computers copy. The message holds the round, score, five boxes, one green for every two levels, the animal spotted and the link. No average or personal best line. "Better than X% of players" follows the animal whenever at least one player has been beaten that day, at any number of players (owner's decision). Practice cannot be shared.

## Stage 2 screens, agreed but not built
- Results order: score, distribution, share, leagues, history chart, detailed breakdown.
- League table: column headings, daily, 7-day and 30-day views, how many have played, "not played" shown differently from 0, own row highlighted, one daily round counting in every league.
- 7-day and 30-day tables need a minimum number of rounds. Proposed, to settle in the design: 4 of 7 and 15 of 30.
- Shared boxes show the level reached, five boxes for ten levels, with the same score ranges in both games and on every day. They replaced six squares of pace against the player's own average, which nobody receiving them could read. Pace stays on its own tab.
- Shared links show a picture in chats (`preview.jpg`), made from the game's own drawing.

## Later
Stage 2: anonymous players, ranked server scoring, score distribution, leagues, sharing with rankings and leagues. Stage 3: name, email sign-in, public launch. After real data: named levels.
