import type { Entry } from '../engine/game.ts';
import { questionText } from '../engine/questions.ts';
import { el } from './dom.ts';
import { questionsFor } from './play.ts';
import type { RoundLog } from './storage.ts';

/** Every sum you met, its answer, and what you typed. The last row is the one the clock beat. */
export function answersScreen(root: HTMLElement, log: RoundLog, back: () => void): void {
  const questions = questionsFor(log), rows: string[] = [];
  let index = 0, since = 0, tries: number[] = [];
  const row = (right: string, seconds: string, missed = false): void => {
    const q = questions[index]!;
    rows.push(`<li class="${missed || tries.length ? 'missed' : ''}"><span>${index + 1}</span><span>${questionText(q)} = <b>${q.answer}</b></span><span>${tries.map((t) => `<s>${t}</s>`).join(' ')}${right}</span><small>${seconds}</small></li>`);
  };
  for (const { at, value } of log.entries as readonly Entry[]) {
    if (value !== questions[index]?.answer) { tries.push(value); continue; }
    row('', `${((at - since) / 1000).toFixed(1)} s`);
    index++; since = at; tries = [];
  }
  if (questions[index]) row('', 'Time', true);
  root.innerHTML = `<main class="answers"><header><strong>All answers</strong><button class="link" id="back">Done</button></header>
    <p class="note left">${index} right. Wrong tries crossed out</p><ol class="answer-list">${rows.join('')}</ol><button class="second" id="back2">Done</button></main>`;
  el(root, '#back').addEventListener('click', back); el(root, '#back2').addEventListener('click', back);
  scrollTo(0, 0);
}
