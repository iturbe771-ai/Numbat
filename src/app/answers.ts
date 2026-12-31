import { attempts } from '../engine/attempts.ts';
import { questionText } from '../engine/questions.ts';
import { el } from './dom.ts';
import { questionsFor } from './play.ts';
import type { RoundLog } from './storage.ts';

/** Every sum you met, its answer, and what you typed. The last row is the one the clock beat. */
export function answersScreen(root: HTMLElement, log: RoundLog, back: () => void): void {
  const met = attempts(questionsFor(log), log.entries);
  const rows = met.map(({ question: q, took, wrong, solved }, i) =>
    `<li class="${wrong.length || !solved ? 'missed' : ''}"><span>${i + 1}</span><span>${questionText(q)} = <b>${q.answer}</b></span><span>${wrong.map((t) => `<s>${t}</s>`).join(' ')}</span><small>${solved ? `${(took / 1000).toFixed(1)} s` : 'Time'}</small></li>`);
  root.innerHTML = `<main class="answers"><header><strong>All answers</strong><button class="link" id="back">Done</button></header>
    <p class="note left">${met.filter((a) => a.solved).length} right. Wrong tries crossed out</p><ol class="answer-list">${rows.join('')}</ol><button class="second" id="back2">Done</button></main>`;
  el(root, '#back').addEventListener('click', back); el(root, '#back2').addEventListener('click', back);
  scrollTo(0, 0);
}
