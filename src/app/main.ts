// Screens, and what leads to what. The same for every game: #look is what each one adds.
import { LOOK } from '#look';
import { dailySeed, utcDay } from '../engine/day.ts';
import { ROUND_MS } from '../engine/game.ts';
import { QUESTIONS_VERSION, RULES_VERSION } from '../engine/questions.ts';
import { shareText } from '../engine/share.ts';
import { answersScreen } from './answers.ts';
import { betterThan } from './everyone.ts';
import { joinScreen, refreshClubs } from './friends.ts';
import { homeScreen, raceIntro } from './home.ts';
import { finish, playScreen, rivals, type Finished } from './play.ts';
import { progressScreen } from './progress.ts';
import { resultScreen } from './results.ts';
import { invited, prepareCode, rememberSource, sendSource, shareLink } from './sources.ts';
import { questionsVersion, randomId, store, type ActiveRound, type Kind, type RoundLog, type SavedRound } from './storage.ts';
import { sendTimings } from './timings.ts';

const root = document.getElementById('app')!;
LOOK.start?.();
let leave = (): void => {};
/** Every screen change goes through here, so timers and key handlers never outlive their screen. */
function show(screen: () => void | (() => void)): void { leave(); leave = () => {}; leave = screen() ?? (() => {}); }

const todays = () => store.rounds('daily').find((r) => r.day === utcDay(Date.now()));
const message = (round: SavedRound): string =>
  shareText(round, store.history('daily').filter((r) => r.day < round.day), shareLink(), [...(LOOK.share?.(round) ?? []), betterThan(round)].filter(Boolean));

rememberSource();
let invite = invited(); // kept until any running round is finished
const home = (): void => show(() => {
  if (invite) { const code = invite; invite = ''; return joinScreen(root, code, home); }
  const day = utcDay(Date.now());
  homeScreen(root, todays(), { start, progress: () => progress(), answers: (log) => answers(log, home), message });
  const stop = LOOK.home?.(root);
  // A tab left open overnight moves on to the new round by itself.
  const check = window.setInterval(() => { if (utcDay(Date.now()) !== day) home(); }, 5_000);
  return () => { clearInterval(check); stop?.(); };
});
const progress = (kind = 0): void => show(() => { progressScreen(root, home, kind); scrollTo(0, 0); });

const answers = (log: RoundLog, back: () => void): void => show(() => answersScreen(root, log, back));
function start(kind: Kind): void {
  if (resume()) return; // a round is already running, perhaps in another tab
  if (kind === 'daily' && todays()) return home();
  if (kind === 'daily') void refreshClubs(); // so friends are up to date by the end
  // The day here is provisional: play.ts sets it again when question 1 appears.
  const day = utcDay(Date.now());
  const begin = () => play({
    kind, day, seed: kind === 'daily' ? dailySeed(day) : `practice:${randomId()}`, startedAt: 0, entries: [],
    autoClear: store.autoClear(), keys: 0, taps: 0, rules: RULES_VERSION, questions: QUESTIONS_VERSION,
  }, false);
  const past = store.race() ? rivals(kind) : [], rounds = past.some((r) => r.score) ? past.length : 0;
  if (!rounds || store.raceExplained()) return begin();
  store.setRaceExplained();
  show(() => raceIntro(root, rounds, begin));
}
function play(round: ActiveRound, resuming: boolean): void {
  const earlier = store.history(round.kind);
  scrollTo(0, 0);
  show(() => {
    const stop = playScreen(root, round, resuming, (f) => results(f, earlier), home);
    LOOK.play?.(root);
    return stop;
  });
}
function results(f: Finished, earlier = store.history(f.saved.kind).filter((r) => r.finishedAt !== f.saved.finishedAt)): void {
  const screen = f.saved.kind === 'daily' ? LOOK.results : resultScreen;
  show(() => screen(root, f, earlier, { practise: () => start('practice'), progress: () => progress(), home, answers: () => answers(f.log, home), message: () => message(f.saved) }));
}

// A touch on a laptop with a touch screen brings up the number pad there too.
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') document.documentElement.classList.add('touch'); }, true);

/** Picks up a round in progress, or scores it if its time ran out. */
function resume(): boolean {
  const active = store.active();
  if (!active) return false;
  if (active.rules !== RULES_VERSION || questionsVersion(active) !== QUESTIONS_VERSION) {
    // We changed the game mid-round, so its questions are gone. That is our fault: the attempt is void, not used.
    store.setActive(null);
    return false;
  }
  if (Date.now() - active.startedAt < ROUND_MS) play(active, true);
  else results(finish(active));
  return true;
}
addEventListener('hashchange', () => { rememberSource(); invite = invited(); if (invite && !store.active()) home(); });
void sendTimings();
void prepareCode();
if (store.rounds('daily').length || store.active()) void sendSource();
if (!resume()) home();
