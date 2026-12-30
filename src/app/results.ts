import { roundNumber } from '../engine/day.ts';
import { mean, secondsByOperation, slowest } from '../engine/result.ts';
import { questionText } from '../engine/questions.ts';
import { shareText } from '../engine/share.ts';
import { paceGaps, paceOf } from '../engine/stats.ts';
import { historyChart } from './chart.ts';
import { calmMotion, el, markClass, stripHtml } from './dom.ts';
import { againstToday, betterThan, count, everyoneHtml } from './everyone.ts';
import { brand } from './brand.ts';
import { onShare, pageLink } from './share.ts';
import type { Finished } from './play.ts';
import type { SavedRound } from './storage.ts';
import { facts, focusMain, signed } from './ui.ts';

const NAMES = { '+': 'Addition', '-': 'Subtraction', '×': 'Multiplication', '÷': 'Division' };

/** Daily rounds are judged against that day's players, because days differ. Practice is judged against your average. */
export function comparison(saved: SavedRound, before: readonly SavedRound[]): string {
  const { score } = saved;
  if (!score) return '<b class="below">None right</b><small>Counts as 0</small>';
  const scores = before.map((r) => r.score), best = Math.max(...scores);
  const second = !before.length ? 'First score' : score > best ? `<em>New best, +${score - best}</em>` : score === best ? 'Equals best' : `Best ${best}`;
  if (saved.kind === 'daily') {
    const today = againstToday(saved);
    return `<b class="${today.includes('below') ? 'below' : ''}">${today || 'First in today'}</b><small>${second}</small>`;
  }
  if (!before.length) return '<b>First score</b><small>Now beat it</small>';
  const gap = Math.round(score - mean(scores.slice(-30))), average = before.length < 30 ? 'average so far' : '30-game average';
  return `<b class="${gap < 0 ? 'below' : ''}">${gap === 0 ? `Level with ${average}` : `${Math.abs(gap)} ${gap > 0 ? 'above' : 'below'} ${average}`}</b><small>${second}</small>`;
}

/** One line for all six blocks: a tick every 20 seconds, taller at each minute. */
const AXIS = `<div class="axis" role="img" aria-label="0 to 2 minutes, 20 seconds a block">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<i${i % 3 ? '' : ' class="minute"'} style="left:${(i / 6) * 100}%"></i>`).join('')}<span>0</span><span>1 min</span><span>2 min</span></div>`;
export function sections(now: readonly number[], before: readonly SavedRound[]): string {
  const gaps = paceGaps(now, before.map((r) => r.sections));
  const cells = now.map((n, i) => {
    const gap = gaps[i]!;
    const look = paceOf(gap);
    return `<li class="${look}"><b>${n}<em>${signed(gap)}</em></b></li>`;
  }).join('');
  return `<section class="pace"><h2>Correct answers</h2><ol class="sections">${cells}</ol>${AXIS}<p class="note">+/− vs your ${before.length ? 'average' : 'pace this round'}</p></section>`;
}

const REPLAY_MS = 1_500;

/** Replays the round in a second and a half: the strip refills and the score climbs as it really did. */
function reveal(root: HTMLElement, { result }: Pick<Finished, 'result'>, before: readonly SavedRound[]): () => void {
  const main = el(root, '.result'), number = el(root, '#total'), live = el(root, '#live');
  const marks = [...root.querySelectorAll<HTMLElement>('.strip i')];
  const scores = before.map((r) => r.score);
  const average = scores.length ? mean(scores.slice(-30)) : Infinity, best = scores.length ? Math.max(...scores) : Infinity;
  let frame = 0, began = 0, second = 0, count = 0;
  const finish = (): void => {
    cancelAnimationFrame(frame);
    main.removeEventListener('pointerdown', finish);
    window.removeEventListener('keydown', finish);
    marks.forEach((m, i) => { m.className = markClass(result.perSecond[i]!); });
    number.textContent = String(result.score);
    main.classList.remove('revealing');
    focusMain(root);
  };
  if (calmMotion() || !result.score) { finish(); return () => {}; }
  marks.forEach((m) => { m.className = ''; });
  number.textContent = '0';
  main.classList.add('revealing');
  const step = (now: number): void => {
    began ||= now;
    const reached = Math.min(marks.length, Math.floor(((now - began) / REPLAY_MS) * marks.length));
    for (; second < reached; second++) {
      count += result.perSecond[second]!;
      marks[second]!.className = markClass(result.perSecond[second]!);
    }
    number.textContent = String(count);
    const text = count > best ? 'Past best' : count > average ? 'Past average' : '';
    if (live.textContent !== text) live.textContent = text;
    if (reached < marks.length) frame = requestAnimationFrame(step);
    else finish();
  };
  frame = requestAnimationFrame(step);
  // A tap or key skips it. The buttons are hidden until it ends, so a skip cannot press one.
  main.addEventListener('pointerdown', finish);
  window.addEventListener('keydown', finish);
  return finish;
}

export interface ResultActions { practise(): void; progress(): void; home(): void; answers(): void }

export function resultScreen(root: HTMLElement, { saved, result }: Finished, before: readonly SavedRound[], go: ResultActions): () => void {
  const daily = saved.kind === 'daily';
  const ops = secondsByOperation(result.answered), longest = Math.max(...ops.map((o) => o.seconds), 0.1);
  const slow = result.answered.length >= 6 ? slowest(result.answered) : [];
  const history = [...before, saved];
  const usual = before.length ? Math.round(mean(before.slice(-30).map((r) => r.score))) : null;
  const bestRun = Math.max(result.longestRun, ...before.map((r) => r.longestRun ?? 0));
  root.innerHTML = `
  <main class="result">
    <header>${brand}<span>${daily ? `Round ${roundNumber(Date.parse(saved.day))}` : 'Practice'}</span></header>
    <div class="score"><h1 aria-label="${saved.score}"><span id="total" aria-hidden="true">${saved.score}</span></h1><div class="verdict"><p class="later">${comparison(saved, before)}</p><b id="live" aria-hidden="true"></b></div></div>
    ${stripHtml(result.perSecond, `${saved.score} answers across 120 seconds`)}
    <div class="later">
      ${history.length > 1 ? `<section><h2>${daily ? 'Daily' : 'Practice'} rounds</h2>${historyChart(history, { show: 30, height: 150, byDate: daily })}</section>` : ''}
      <div class="actions">${daily
        ? '<button class="main" id="share">Share</button><div class="pair"><button class="second" id="progress">Progress</button><button class="second" id="again">Practice</button><button class="second" id="answers">Answers</button><button class="second" id="home">Done</button></div>'
        : '<button class="main" id="again">Again</button><div class="pair"><button class="second" id="answers">Answers</button><button class="second" id="home">Done</button></div>'}</div>
      ${daily ? `<section id="everyone">${everyoneHtml(saved, usual)}</section>` : ''}
      ${sections(result.sections, before)}
      ${facts([['Longest run', result.longestRun], ['Best run ever', bestRun], ['Wrong', saved.misses]])}
      ${ops.length ? `<section><h2>Time per answer</h2><ul class="ops">${ops.map((o) =>
        `<li><span>${NAMES[o.op]}</span><i class="${o.seconds === longest && ops.length > 1 ? 'slow' : ''}" style="width:${(o.seconds / longest) * 100}%"></i><b>${o.seconds.toFixed(1)} s</b></li>`).join('')}</ul></section>` : ''}
      ${slow.length ? `<section><h2>Slowest</h2><ul class="slow-list">${slow.map(({ question: q, took }) =>
        `<li><span>${questionText(q)} = <b>${q.answer}</b></span><span>${(took / 1000).toFixed(1)} s</span></li>`).join('')}</ul></section>` : ''}
    </div>
  </main>`;
  onShare(root.querySelector('#share'), () => shareText(saved, before, pageLink(), [betterThan(saved)].filter(Boolean)));
  const everyone = root.querySelector('#everyone');
  if (everyone) void count(saved).then(() => { everyone.innerHTML = everyoneHtml(saved, usual); });
  el(root, '#again').addEventListener('click', go.practise);
  root.querySelector('#progress')?.addEventListener('click', go.progress);
  el(root, '#answers').addEventListener('click', go.answers);
  el(root, '#home').addEventListener('click', go.home);
  scrollTo(0, 0);
  return reveal(root, { result }, before);
}
