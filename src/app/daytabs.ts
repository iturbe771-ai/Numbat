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
/** Your usual score, from up to 30 rounds before this one. */
export const usualScore = (before: readonly SavedRound[]): number | null => (before.length ? Math.round(mean(before.slice(-30).map((r) => r.score))) : null);
export const dailyChart = (all: readonly SavedRound[]): string => `<h2>Daily rounds</h2>${all.length > 1 ? historyChart(all, { show: 30, height: 150, byDate: true }) : ''}`;
export const bestOf = (all: readonly SavedRound[]): number => Math.max(...all.map((r) => r.score));

/** The five tabs, the same in every game and on the home and results screens. */
export const dayPanels = (tag: 'section' | 'div', everyone: string, you: string, pace: string): string => `${tabs('panel', ['Everyone', 'Country', 'Friends', 'You', 'Pace'], 0)}
    <${tag} class="panel" id="everyone">${everyone}</${tag}>
    <${tag} class="panel" id="country-tab" hidden></${tag}>
    <${tag} class="panel" id="friends" hidden></${tag}>
    <${tag} class="panel" hidden>${you}</${tag}>
    <div class="panel" hidden>${pace}</div>`;
/** You and Pace on a results screen, where the round's own numbers are known. */
export const youPanel = (all: readonly SavedRound[]): string => `${dailyChart(all)}${facts([...averages(all), ['Best', bestOf(all)]])}<button class="link" id="progress">Progress</button>`;

/** Makes the tabs work, and redraws Everyone when new totals arrive. `counted` settles once the score has been sent. */
export function wirePanels(root: HTMLElement, round: SavedRound, usual: number | null, counted: Promise<unknown>, title = ''): void {
  const buttons = [...root.querySelectorAll('#panel [data-tab]')], panels = [...root.querySelectorAll<HTMLElement>('.panel')], first = el(root, '#everyone');
  buttons.forEach((b, i) => b.addEventListener('click', () => {
    panels.forEach((p, k) => { p.hidden = k !== i; });
    buttons.forEach((o, k) => o.setAttribute('aria-pressed', String(k === i)));
  }));
  countryPanel(el(root, '#country-tab'), round, usual, counted);
  friendsPanel(el(root, '#friends'), counted);
  void counted.then(() => { first.innerHTML = everyoneHtml(round, usual, title); });
}

const TODAY = 'Everyone today';
/** The home screen after today's round: the same tabs as the results, from what was saved. */
export function dayTabs(today: SavedRound, all: readonly SavedRound[]): string {
  const before = all.filter((r) => r.day < today.day);
  return `<section class="recent">${dayPanels('div', everyoneHtml(today, usualScore(before), TODAY),
    `${dailyChart(all)}${facts([...averages(all).slice(-1), ['Best', bestOf(all)], ['Played', all.length]])}`,
    `${sections(today.sections, before)}${facts([['Longest run', today.longestRun ?? '–'], ['Wrong', today.misses], ['Days running', dayStreak(all.map((r) => r.day), today.day)]])}`)}</section>`;
}
export const wireDayTabs = (root: HTMLElement, today: SavedRound, all: readonly SavedRound[], counted: Promise<unknown>): void =>
  wirePanels(root, today, usualScore(all.filter((r) => r.day < today.day)), counted, TODAY);
