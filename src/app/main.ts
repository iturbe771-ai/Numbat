// Screens, and what leads to what. After each daily round, a torchlit walk through the bush finds an animal.
import { dailySeed, dayStreak, roundNumber, utcDay } from '../engine/day.ts';
import { ROUND_MS } from '../engine/game.ts';
import { QUESTIONS_VERSION, RULES_VERSION } from '../engine/questions.ts';
import { mean } from '../engine/result.ts';
import { shareText } from '../engine/share.ts';
import { brand } from './brand.ts';
import { historyChart } from './chart.ts';
import { el, stripHtml } from './dom.ts';
import { betterThan, count, everyoneHtml } from './everyone.ts';
import { countryPanel } from './country.ts';
import { friendsPanel, invited, joinScreen, friendsOn, refreshClubs } from './friends.ts';
import { answersScreen } from './answers.ts';
import { homeScreen, raceIntro } from './home.ts';
import { finish, playScreen, rivals, type Finished } from './play.ts';
import { progressScreen } from './progress.ts';
import { comparison, resultScreen, sections } from './results.ts';
import { onShare, pageLink } from './share.ts';
import { questionsVersion, randomId, store, type ActiveRound, type Kind, type RoundLog, type SavedRound } from './storage.ts';
import { facts, focusMain, tabs } from './ui.ts';
import { bushView, eyes, journey, MOON, PERCHES, tallOf, tierOf, TIERS, torch, type Beast } from './bush.ts';

const root = document.getElementById('app')!;
document.body.classList.add('moon');
let leave = (): void => {};
/** Every screen change goes through here, so timers and key handlers never outlive their screen. */
function show(screen: () => void | (() => void)): void { leave(); leave = () => {}; leave = screen() ?? (() => {}); }
const on = (query: string, run: () => void) => root.querySelector(query)?.addEventListener('click', run);
const todays = () => store.rounds('daily').find((r) => r.day === utcDay(Date.now()));
const before = (round: SavedRound) => store.history('daily').filter((r) => r.day < round.day);

function message(saved: SavedRound): string {
  const t = TIERS[tierOf(saved.score)]!, name = t.id === 'tiger' ? t.name : t.name.toLowerCase();
  return shareText(saved, before(saved), pageLink(), [`🔦 Spotted ${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`, betterThan(saved)].filter(Boolean));
}

/** Everyone on the ground, by its own home. */
const HOMES = [['kangaroo', .36, .6, 50], ['parrot', .82, .72, 62], ['platypus', .64, .9, 112], ['echidna', .2, .86, 92]] as const;
let invite = invited(); // kept until any running round is finished
const home = (): void => show(() => {
  if (invite) { const code = invite; invite = ''; return joinScreen(root, code, home); }
  const day = utcDay(Date.now()), now = todays();
  homeScreen(root, now, { start, progress: () => progress(), answers: (log) => answers(log, home) });
  const plain = root.querySelector('#share');
  if (plain && now) { const share = plain.cloneNode(true) as HTMLElement; plain.replaceWith(share); onShare(share, () => message(now)); }
  const main = el(root, '.home'), top = document.createElement('div');
  top.className = 'scene sky';
  main.classList.add('dark'); main.prepend(top);
  const view = bushView(top, [], MOON), beasts: Beast[] = HOMES.map(([id, x, y, w]) => ({ id, x: x * view.W, y: y * view.H, w }));
  for (const b of beasts) { const t = TIERS.find((k) => k.id === b.id)!; const high = b.w * tallOf(b.id);
    // On its own head, and tied to its outline: they go dark before the light touches any of it.
    top.insertAdjacentHTML('beforeend', eyes((b.x + (t.ex - .5) * b.w) / view.W, (b.y - high * (1 - t.ey)) / view.H, Math.max(3, Math.min(6, b.w * .06))));
    (top.lastElementChild as HTMLElement).dataset.box = [b.x - b.w / 2, b.y - high, b.x + b.w / 2, b.y].join(); }
  top.insertAdjacentHTML('beforeend', eyes(...PERCHES[0]!, 7, 'shy'));
  const light = torch(top, Math.min(80, innerWidth * .2), (x, y, r) => view.draw(0, 0, { x, y, r }, beasts));
  // A tab left open overnight moves on to the new round by itself.
  const check = window.setInterval(() => { if (utcDay(Date.now()) !== day) home(); }, 5_000);
  return () => { clearInterval(check); light.stop(); };
});
const progress = (kind = 0): void => show(() => { progressScreen(root, home, kind); scrollTo(0, 0); });

const answers = (log: RoundLog, back: () => void): void => show(() => answersScreen(root, log, back));
function start(kind: Kind): void {
  if (resume()) return; // a round is already running, perhaps in another tab
  if (kind === 'daily' && todays()) return home();
  if (kind === 'daily') void refreshClubs(); // so friends' fires are ready by the end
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
    // A still view of the bush behind the sum. Nothing moves while you play.
    const sky = document.createElement('div'); sky.className = 'scene far'; el(root, '.stage').prepend(sky);
    const view = bushView(sky, [], MOON); view.draw(0, 0, { x: view.W / 2, y: view.H * .8, r: view.W * .34 });
    return stop;
  });
}

/** The score and every button are there from the first moment. The walk never holds anything up. */
function results(f: Finished, earlier = store.history(f.saved.kind).filter((r) => r.finishedAt !== f.saved.finishedAt)): void {
  const { saved, result } = f;
  if (saved.kind === 'practice') return show(() => resultScreen(root, f, earlier, { practise: () => start('practice'), progress: () => progress(), home, answers: () => answers(f.log, home) }));
  show(() => {
    const at = tierOf(saved.score), t = TIERS[at]!, next = TIERS[at + 1], all = [...earlier, saved], scores = all.map((r) => r.score);
    const usual = earlier.length ? Math.round(mean(earlier.slice(-30).map((r) => r.score))) : null;
    const averages = ([[7, '7-game average'], [30, '30-game average']] as const).filter(([n]) => scores.length >= n).map(([n, name]) => [name, mean(scores.slice(-n)).toFixed(1)] as const);
    const panels = [
      () => `<div id="everyone">${everyoneHtml(saved, usual)}</div>`,
      () => '<div id="country-tab"></div>',
      () => '<div id="friends"></div>',
      () => `<h2>Daily rounds</h2>${all.length > 1 ? historyChart(all, { show: 30, height: 150, byDate: true }) : ''}${facts([...(averages.length ? averages : [['Average so far', mean(scores).toFixed(1)] as const]), ['Best', Math.max(...scores)]])}<button class="link" id="progress">Progress</button>`,
      () => `${sections(result.sections, earlier)}${facts([['Longest run', result.longestRun], ['Wrong', saved.misses], ['Days running', dayStreak(all.map((r) => r.day), saved.day)]])}`];
    root.innerHTML = `<main class="result"><header>${brand}<span>Round ${roundNumber(Date.parse(saved.day))}</span></header>
      <div class="score"><h1>${saved.score}</h1><div class="verdict"><p>${comparison(saved, earlier)}</p></div></div>${stripHtml(result.perSecond, `${saved.score} answers across 120 seconds`)}
      <div class="scene big"><p class="name"></p></div>
      <div class="actions"><button class="main" id="share">Share</button></div>${tabs('panel', ['Everyone', 'Country', 'Friends', 'You', 'Pace'], 0)}<section class="panel"></section>
      <div class="pair"><button class="second" id="again">Practice</button><button class="second" id="answers">Answers</button><button class="second" id="home">Done</button></div></main>`;
    const counted = count(saved), panel = el(root, '.panel'); let shown = 0;
    const open = (i: number) => { shown = i; panel.innerHTML = panels[i]!(); root.querySelectorAll('#panel [data-tab]').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); on('#progress', () => progress()); const friends = panel.querySelector<HTMLElement>('#friends'); if (friends) friendsPanel(friends, counted); const country = panel.querySelector<HTMLElement>('#country-tab'); if (country) countryPanel(country, saved, usual, counted); };
    open(0);
    el(root, '#panel').addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-tab]'); if (b) open(+b.dataset.tab!); });
    onShare(root.querySelector('#share'), () => message(saved));
    on('#again', () => start('practice')); on('#home', home); on('#answers', () => answers(f.log, home));
    let here = true;
    void counted.then(() => { if (!here) return; el(root, '.verdict p').innerHTML = comparison(saved, earlier); if (shown === 0) open(0); });
    scrollTo(0, 0); focusMain(root);
    // Friends who have already played today, as campfires where their score got them. The six nearest to yours.
    const fires = friendsOn(saved.day).sort((a, b) => Math.abs(a.score - saved.score) - Math.abs(b.score - saved.score)).slice(0, 6).map((m, i) => ({ name: m.name, at: m.score, kind: 'fire', side: i % 2 ? 1 : -1 }));
    const stop = journey(el(root, '.scene'), saved.score, fires, { search: true, ms: 2300, pal: MOON, light: 136, onFound() {
      el(root, '.name').innerHTML = `${t.name}${t.note ? ` <i>${t.note}</i>` : ''}${next ? `<span>+${next.from - saved.score}</span>` : ''}`;
    } });
    return () => { here = false; stop(); };
  });
}

// A touch on a laptop with a touch screen brings up the number pad there too.
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') document.documentElement.classList.add('touch'); }, true);

/** Picks up a round in progress, or scores it if its time ran out. */
function resume(): boolean {
  const active = store.active();
  if (!active) return false;
  if (active.rules !== RULES_VERSION || questionsVersion(active) !== QUESTIONS_VERSION) { store.setActive(null); return false; } // we changed the game mid-round: void, not used
  if (Date.now() - active.startedAt < ROUND_MS) play(active, true);
  else results(finish(active));
  return true;
}
addEventListener('hashchange', () => { invite = invited(); if (invite && !store.active()) home(); });
if (!resume()) home();
