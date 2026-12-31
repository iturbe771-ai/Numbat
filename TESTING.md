# Testing

Last full run: 31 December 2026, Chrome on Linux. Every test runs on both games, except the walk, which only Numbat has. When the two games were joined, each screen was also compared with the version before it: the same words, and the same pixels where the clock and random order allow, apart from the footer.

- **38 engine tests**, including regressions for: answers during the guessing pause; values and times the game could never record; malformed, oversized and wrongly versioned data; charts leaving their frame; tied players counted as beaten. Also random key presses where `verify()` must agree with the live game.
- **29 browser tests:** full daily round; one attempt from question 1, with Cancel; reload and resume; returning after time is up; midnight; question version changes; a second tab; keyboard; race; four screen sizes; progress; sharing on a phone and a computer; the score counter, including no connection and bad replies; answer times sent once, without the player; share links crediting the right player; no made-up players; the walk, with all seven animals; real-time typing and clock.
- The torch path was also checked frame by frame at two phone sizes: the animal is never lit before the end.

## Not tested
- A real iPhone, or Safari on any device. Two-thumb speed is simulated, not felt.
- Screen readers.
- Whether days, devices or wrong-answer settings are equally hard. That needs beta data.
- Playing one round in two tabs at once: their answers overwrite each other. Known limit, fixed by the server in stage 2.
- Two tabs starting a daily round in the same instant. The server will decide that.

## The test with friends
Each plays both versions for a few days. They pass or fail on which one people keep playing, not on first impressions.
