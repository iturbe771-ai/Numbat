import { countryPanel } from './country.ts';
import { dayStreak } from '../engine/day.ts';
import { mean } from '../engine/result.ts';
import { historyChart } from './chart.ts';
import { el } from './dom.ts';
import { everyoneHtml } from './everyone.ts';
import { friendsPanel } from './friends.ts';
import { sections } from './results.ts';
import type { SavedRound } from './storage.ts';
import { facts, tabs } from './ui.ts';

/** An average is named only once it has enough games behind it. */
export const averages = (all: readonly SavedRound[]): [string, string][] => {
  const last = (n: number) => mean(all.slice(-n).map((r) => r.score)).toFixed(1);
  return all.length < 7 ? [['Average so far', last(7)]] : [['7-game average', last(7)], ...(all.length < 30 ? [] : [['30-game average', last(30)] as [string, string]])];
};

/** The home screen after today's round: the same tabs as the results, from what was saved. */
export function dayTabs(today: SavedRound, all: readonly SavedRound[]): string {
  const before = all.filter((r) => r.day < today.day);
  return `<section class="recent">${tabs('panel', ['Everyone', 'Country', 'Friends', 'You', 'Pace'], 0)}
    <div class="panel" id="everyone">${everyone(today, all)}</div>
    <div class="panel" id="country-tab" hidden></div>
    <div class="panel" id="friends" hidden></div>
    <div class="panel" hidden><h2>Daily rounds</h2>${all.length > 1 ? historyChart(all, { show: 30, height: 150, byDate: true }) : ''}${facts([...averages(all).slice(-1), ['Best', Math.max(...all.map((r) => r.score))], ['Played', all.length]])}</div>
    <div class="panel" hidden>${sections(today.sections, before)}${facts([['Longest run', today.longestRun ?? '–'], ['Wrong', today.misses], ['Days running', dayStreak(all.map((r) => r.day), today.day)]])}</div>
  </section>`;
}
const everyone = (today: SavedRound, all: readonly SavedRound[]): string => {
  const before = all.filter((r) => r.day < today.day);
  return everyoneHtml(today, before.length ? Math.round(mean(before.slice(-30).map((r) => r.score))) : null, 'Everyone today');
};
/** Makes the tabs work. Returns how to redraw Everyone once new totals arrive. */
export function wireDayTabs(root: HTMLElement, today: SavedRound, all: readonly SavedRound[], counted: Promise<unknown>): () => void {
  const buttons = [...root.querySelectorAll('.recent [data-tab]')], panels = [...root.querySelectorAll<HTMLElement>('.recent .panel')], first = el(root, '#everyone');
  buttons.forEach((b, i) => b.addEventListener('click', () => {
    panels.forEach((p, k) => { p.hidden = k !== i; });
    buttons.forEach((o, k) => o.setAttribute('aria-pressed', String(k === i)));
  }));
  const before = all.filter((r) => r.day < today.day);
  countryPanel(el(root, '#country-tab'), today, before.length ? Math.round(mean(before.slice(-30).map((r) => r.score))) : null, counted);
  friendsPanel(el(root, '#friends'), counted);
  return () => { first.innerHTML = everyone(today, all); };
}
