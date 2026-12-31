import { dailySeed, utcDay, weekdayOf } from '../engine/day.ts';
import { createGame, isPaused, pressClear, pressDelete, pressDigit, replay, ROUND_MS, type Game } from '../engine/game.ts';
import { createRound, orderForPlayer, questionText } from '../engine/questions.ts';
import { summarise, usualBy, type Result } from '../engine/result.ts';
import { createClock } from './clock.ts';
import { note } from './everyone.ts';
import { sendSource } from './sources.ts';
import { keepTimings, sendTimings } from './timings.ts';
import { calmMotion, el, markClass, stripHtml } from './dom.ts';
import { questionsVersion, store, type ActiveRound, type InputType, type Kind, type RoundLog, type SavedRound } from './storage.ts';

export interface Finished { saved: SavedRound; result: Result; log: RoundLog }

export function questionsFor(round: Pick<ActiveRound, 'seed' | 'kind' | 'day'>) {
  return orderForPlayer(round.kind === 'daily' ? createRound(round.seed, weekdayOf(round.day)) : createRound(round.seed), `${round.seed}:${store.player()}`);
}
export function finish(round: ActiveRound): Finished {
  const questions = questionsFor(round), result = summarise(questions, round.entries);
  const input: InputType = !round.taps ? 'keyboard' : !round.keys ? 'touch' : 'mixed';
  const saved: SavedRound = {
    kind: round.kind, day: round.day, finishedAt: Date.now(), score: result.score, misses: result.misses, longestRun: result.longestRun,
    sections: [...result.sections], autoClear: round.autoClear, input, rules: round.rules, questions: questionsVersion(round),
  };
  store.setActive(null);
  const isNew = store.add(saved);
  const log: RoundLog = { kind: round.kind, day: round.day, seed: round.seed, entries: round.entries, questions: questionsVersion(round) };
  if (round.kind === 'daily') { store.setLog(log); if (isNew) keepTimings(round.day, questionsVersion(round), input, questions, round.entries); void sendTimings(); }
  return { saved, result, log };
}

/** Show a run once it is worth protecting. */
const RUN_SHOWN_FROM = 5;

/** You race your own recent rounds of the same kind. Practice never stands in for daily rounds. */
export const rivals = (kind: Kind): SavedRound[] => store.history(kind).slice(-30);
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0', 'Delete'];

export function playScreen(root: HTMLElement, round: ActiveRound, resuming: boolean, done: (f: Finished) => void, quit: () => void): () => void {
  let questions = questionsFor(round);
  const past = store.race() ? rivals(round.kind) : [], pace = past.map((r) => r.sections);
  const best = Math.max(0, ...(past.length ? store.history(round.kind) : []).map((r) => r.score));
  root.innerHTML = `
  <main class="play">
    <div class="hud">
      <div><span class="small">Seconds left</span><b id="left">120</b></div>
      <button class="quit" id="quit">${round.kind === 'practice' ? 'Quit' : 'Cancel'}</button>
      <div class="right"><span class="small">Correct</span><b id="score">0</b></div>
    </div>
    ${stripHtml(new Array(120).fill(0), 'Time passing, with a tall mark for each answer')}
    ${best ? `<div class="race"><div class="track"><i id="usual"></i><i id="me"></i></div><span id="gap"></span></div>` : ''}
    <div class="stage">
      <div class="run" id="run"></div>
      <div class="sum" id="sum" aria-live="assertive"></div>
      <div class="equals" aria-hidden="true">=</div>
      <div class="answer" id="answer"><span id="typed"></span><span id="wrong" aria-hidden="true"></span></div>
    </div>
    <div class="pad">${KEYS.map((k) => `<button data-key="${k}"${k.length > 1 ? ' class="word"' : ''}>${k}</button>`).join('')}</div>
  </main>`;
  const left = el(root, '#left'), score = el(root, '#score'), sum = el(root, '#sum');
  const answer = el(root, '#answer'), typed = el(root, '#typed'), wrong = el(root, '#wrong'), pad = el(root, '.pad');
  const me = root.querySelector<HTMLElement>('#me'), usual = root.querySelector<HTMLElement>('#usual'), gap = root.querySelector<HTMLElement>('#gap');
  const run = el(root, '#run');
  const marks = [...root.querySelectorAll<HTMLElement>('.strip i')];
  const perSecond = new Array<number>(120).fill(0);

  let game: Game = resuming ? replay(questions, round.entries, round.autoClear) : createGame(questions, round.autoClear);
  let clock: ReturnType<typeof createClock> | null = null;
  let wrongFlash: Animation | null = null;
  let frame = 0, timer = 0, shownLeft = -1, reached = 0, ended = false;

  function show(): void {
    const q = game.questions[game.index];
    const text = q ? questionText(q) : '';
    if (sum.textContent !== text) sum.textContent = text;
    typed.textContent = game.input;
    const full = !!q && game.input.length >= String(q.answer).length;
    answer.classList.toggle('bad', full);
    score.textContent = String(game.index);
    run.textContent = game.run >= RUN_SHOWN_FROM ? `${game.run} in a row` : '';
    run.classList.toggle('hot', game.run >= 10);
    race();
  }
  /** The track ends at your best score. Your usual self moves along it at your usual pace. */
  function race(): void {
    if (!me || !usual || !gap) return;
    const expected = usualBy(clock ? clock.elapsed() : 0, pace);
    me.style.left = `${Math.min(1, game.index / best) * 100}%`;
    usual.style.left = `${Math.min(1, expected / best) * 100}%`;
    const lead = game.index - Math.round(expected);
    const text = game.index > best ? `Best +${game.index - best}` : lead === 0 ? 'Level' : `${Math.abs(lead)} ${lead > 0 ? 'ahead' : 'behind'}`;
    if (gap.textContent !== text) gap.textContent = text;
    gap.className = lead > 0 || game.index > best ? 'up' : '';
    me.parentElement!.classList.toggle('beaten', game.index > best);
  }
  function mark(at: number): void {
    const s = Math.floor(at / 1000);
    perSecond[s]!++;
    marks[s]!.className = `past ${markClass(perSecond[s]!)}`;
  }
  function act(change: (g: Game, at: number) => Game, touch: boolean): void {
    if (!clock || ended) return;
    const at = Math.floor(clock.elapsed()), before = game;
    if (at >= ROUND_MS) return;
    game = change(game, at);
    if (game === before) return;
    if (touch) round.taps++; else round.keys++;
    wrongFlash?.cancel(); // never let an old mistake cover the next answer
    if (game.entries.length > before.entries.length) {
      round.entries = [...game.entries];
      store.setActive(round);
      if (game.index > before.index) {
        mark(at); flash(true, '');
        if (game.run % 10 === 0 && !calmMotion()) run.animate([{ transform: 'scale(1.35)' }, {}], { duration: 260, easing: 'ease-out' });
      } else if (game.autoClear) flash(false, String(game.entries.at(-1)!.value));
    }
    show();
  }
  function flash(right: boolean, value: string): void {
    if (right) {
      wrong.textContent = '';
      if (!calmMotion()) answer.animate([{ borderColor: '#fff', transform: 'scaleX(1.06)' }, {}], { duration: 160, easing: 'ease-out' });
      return;
    }
    wrong.textContent = value;
    const shake = calmMotion() ? [{ opacity: 1 }, { opacity: 0 }]
      : [{ opacity: 1, transform: 'translateX(-9px)' }, { opacity: 1, transform: 'translateX(9px)' }, { opacity: 1, transform: 'translateX(-5px)' }, { opacity: 0, transform: 'none' }];
    wrongFlash = wrong.animate(shake, { duration: 380 });
    answer.animate([{ borderColor: 'var(--red)', backgroundColor: 'rgb(255 93 108 / .22)' }, {}], { duration: 380, easing: 'ease-out' });
  }
  function tick(): void {
    if (!clock) return;
    const at = clock.elapsed();
    const seconds = Math.max(0, Math.ceil((ROUND_MS - at) / 1000));
    if (seconds !== shownLeft) {
      left.textContent = String((shownLeft = seconds));
      left.classList.toggle('late', seconds <= 10);
      for (const now = Math.min(120, Math.floor(at / 1000)); reached < now; reached++) marks[reached]!.classList.add('past');
      race();
    }
    root.firstElementChild!.classList.toggle('paused', isPaused(game, at));
    if (at >= ROUND_MS) return end();
    frame = requestAnimationFrame(tick);
  }
  function end(): void {
    ended = true;
    clock?.stop();
    root.firstElementChild!.classList.add('over');
    sum.textContent = 'Time';
    typed.textContent = '';
    // A short stop, so a last tap cannot press a button on the next screen.
    timer = window.setTimeout(() => done(finish(round)), 900);
  }
  /** A round belongs to the UTC day on which question 1 appears, and keeps its full 120 seconds past midnight.
   *  False when another tab has used the day meanwhile. */
  function claim(): boolean {
    if (store.active()) return false; // never overwrite a round running in another tab
    round.startedAt = Date.now();
    round.day = utcDay(round.startedAt);
    if (round.kind === 'daily') {
      if (store.rounds('daily').some((r) => r.day === round.day)) return false;
      round.seed = dailySeed(round.day);
      questions = questionsFor(round);
      game = createGame(questions, round.autoClear);
    }
    store.setActive(round); // from here the attempt is used, whatever happens next
    if (round.kind === 'daily') { note('start'); void sendSource(); }
    return true;
  }
  function begin(): void {
    clock = createClock(round.startedAt);
    if (round.kind === 'daily') root.querySelector('#quit')?.remove();
    for (const a of summarise(questions, game.entries).answered) mark(a.at);
    show();
    tick();
  }
  function countdown(n: number): void {
    if (n === 0) return claim() ? begin() : quit();
    sum.textContent = String(n);
    if (round.kind === 'daily') run.textContent = '1 go today';
    timer = window.setTimeout(() => countdown(n - 1), 700);
  }

  function press(key: string, touch: boolean): void {
    if (/^\d$/.test(key)) act((g, at) => pressDigit(g, Number(key), at), touch);
    else if (key === 'Delete') act(pressDelete, touch);
    else act(pressClear, touch);
  }
  const onKey = (e: KeyboardEvent): void => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // The keypad counts as digits even when Num Lock is off.
    const digit = /^Numpad\d$/.test(e.code) ? e.code.slice(-1) : e.key;
    if (/^\d$/.test(digit)) press(digit, false);
    else if (e.key === 'Backspace') press('Delete', false);
    else if (e.key === 'Delete') press('Clear', false);
    else return;
    e.preventDefault();
  };
  // pointerdown, not click: it answers on touch, and two thumbs can overlap.
  const onPad = (e: PointerEvent): void => {
    const button = (e.target as Element).closest<HTMLElement>('[data-key]');
    if (!button) return;
    e.preventDefault();
    press(button.dataset.key!, true);
    button.classList.add('down');
    window.setTimeout(() => button.classList.remove('down'), 90);
  };
  // A click with no pointer comes from a switch, screen reader or the Enter key.
  const onPadClick = (e: MouseEvent): void => {
    const button = (e.target as Element).closest<HTMLElement>('[data-key]');
    if (button && e.detail === 0) press(button.dataset.key!, true);
  };
  window.addEventListener('keydown', onKey);
  pad.addEventListener('pointerdown', onPad);
  pad.addEventListener('click', onPadClick);
  root.querySelector('#quit')?.addEventListener('click', () => { if (ended) return; if (clock) store.setActive(null); quit(); });

  if (resuming) begin(); else countdown(3);
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    clock?.stop();
    window.removeEventListener('keydown', onKey);
  };
}
