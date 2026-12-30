import { dayStreak, msToNextRound, roundNumber, utcDay, WEEKDAYS, weekdayOf } from '../engine/day.ts';
import { QUESTIONS_VERSION } from '../engine/questions.ts';
import { mean } from '../engine/result.ts';
import { historyChart } from './chart.ts';
import { betterThan, count } from './everyone.ts';
import { brand } from './brand.ts';
import { clubsNow } from './friends.ts';
import { onShare, pageLink } from './share.ts';
import { shareText } from '../engine/share.ts';
import { dayTabs, wireDayTabs } from './daytabs.ts';
import { el, stripHtml } from './dom.ts';
import { questionsVersion, store, type Kind, type RoundLog, type SavedRound } from './storage.ts';
import { countdown, facts, focusMain } from './ui.ts';

export interface HomeActions { start(kind: Kind): void; progress(): void; answers(log: RoundLog): void }

const setting = (id: string, name: string, on: boolean, whenOn: string, whenOff: string): string =>
  `<label class="switch"><span><b>${name}</b><small class="on">${whenOn}</small><small class="off">${whenOff}</small></span><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span class="state" aria-hidden="true"><i class="on">On</i><i class="off">Off</i></span></label>`;

export function homeScreen(root: HTMLElement, today: SavedRound | undefined, go: HomeActions): void {
  const now = Date.now(), daily = store.history('daily'), scores = daily.map((r) => r.score);
  const streak = dayStreak(daily.map((r) => r.day), utcDay(now));
  const isNew = !scores.length, kept = store.log(), log = today && kept?.day === today.day && questionsVersion(kept) === QUESTIONS_VERSION ? kept : null;
  root.innerHTML = `
  <main class="home">
    <header>${brand}<span>${streak > 1 ? `<b class="streak">${streak} days running</b>` : ''}<button class="icon" id="settings" aria-label="Settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg></button></span></header>
    <p class="round">${WEEKDAYS[weekdayOf(utcDay(now))]}. Round ${roundNumber(now)}</p>
    <h1>${today ? today.score : '120'}</h1>
    <p class="lead">${today ? 'today' : 'seconds. Max sums'}</p>${today ? `<p class="note" id="better">${betterThan(today)}</p>` : ''}
    ${stripHtml(new Array(120).fill(0), 'One mark for each of the 120 seconds')}
    ${today
      ? '<button class="main" id="share">Share</button><div class="pair"><button class="second" id="go">Progress</button><button class="second" id="practice">Practice</button>' + (log ? '<button class="second" id="answers">Answers</button>' : '') + '</div>'
      : '<button class="main" id="go">Play today</button><button class="second" id="practice">Practice</button>'}
    <p class="note">${today ? `Round ${roundNumber(now) + 1} in ${countdown(msToNextRound(now))}` : isNew ? 'Free. No sign-up' : '1 go a day. Harder each day to Sunday'}</p>
    ${today ? dayTabs(today, daily) : isNew ? '' : `<section class="recent"><h2>Daily rounds</h2>${scores.length > 1 ? historyChart(daily, { show: 30, height: 150, byDate: true }) : ''}${facts([[scores.length < 30 ? 'Average so far' : '30-game average', mean(scores.slice(-30)).toFixed(1)], ['Best', Math.max(...scores)], ['Played', scores.length]])}<button class="link" id="progress">Progress</button></section>`}
    <p class="note foot">History on this device. ${clubsNow().length ? 'Friends see your name and scores' : 'Score sent anonymously'}</p>
    <dialog id="sheet" aria-labelledby="sheet-title"><form method="dialog">
      <h2 id="sheet-title">Settings</h2>
      ${setting('clear', 'Clear wrong answers', store.autoClear(), 'Flash red, vanish', 'Stay red until deleted')}
      ${setting('race', 'Race your average', store.race(), 'Track shown', 'Track hidden')}
      <button class="second" value="done">Done</button>
    </form></dialog>
  </main>`;
  const sheet = el<HTMLDialogElement>(root, '#sheet');
  const on = (id: string, run: () => void) => root.querySelector(id)?.addEventListener('click', run);
  on('#go', () => (today ? go.progress() : go.start('daily')));
  if (today) {
    onShare(root.querySelector('#share'), () => shareText(today, daily.filter((r) => r.day < today.day), pageLink(), [betterThan(today)].filter(Boolean)));
    const better = el(root, '#better'), counted = count(today), redraw = wireDayTabs(root, today, daily, counted);
    void counted.then(() => { better.textContent = betterThan(today); redraw(); });
  }
  if (log) on('#answers', () => go.answers(log));
  on('#practice', () => go.start('practice'));
  on('#progress', go.progress);
  on('#settings', () => sheet.showModal());
  sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });
  el<HTMLInputElement>(root, '#clear').addEventListener('change', (e) => store.setAutoClear((e.target as HTMLInputElement).checked));
  el<HTMLInputElement>(root, '#race').addEventListener('change', (e) => store.setRace((e.target as HTMLInputElement).checked));
  scrollTo(0, 0);
  focusMain(root);
}

/** Shown once, the first time there is something to race. */
export function raceIntro(root: HTMLElement, rounds: number, start: () => void): void {
  root.innerHTML = `
  <main class="intro">
    <h1>Race yourself</h1>
    <div class="race demo"><div class="track"><i id="usual" style="left:46%"></i><i id="me" style="left:60%"></i></div><span id="gap" class="up">3 ahead</span></div>
    <ul><li><i class="dot me"></i>You</li><li><i class="dot usual"></i>Your average${rounds < 7 ? ` so far` : ''}</li><li><i class="dot end"></i>Your best</li></ul>
    <button class="main" id="ready">Start</button>
    <p class="note">Turn off in settings</p>
  </main>`;
  el(root, '#ready').addEventListener('click', start);
  focusMain(root);
}
