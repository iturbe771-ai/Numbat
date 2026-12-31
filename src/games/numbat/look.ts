import { roundNumber, dayStreak } from '../../engine/day.ts';
import { dayPanels, usualScore, wirePanels, youPanel } from '../../app/daytabs.ts';
import { el, stripHtml } from '../../app/dom.ts';
import { count, everyoneHtml } from '../../app/everyone.ts';
import { friendsOn } from '../../app/friends.ts';
import type { Look } from '../../app/look.ts';
import { comparison, sections } from '../../app/results.ts';
import { onShare } from '../../app/share.ts';
import { facts, focusMain } from '../../app/ui.ts';
import { bushView, eyes, journey, MOON, PERCHES, tallOf, tierOf, TIERS, torch, type Beast } from './bush.ts';
import { EDITION } from './game.ts';

/** Everyone on the ground, by its own home. */
const HOMES = [['kangaroo', .36, .6, 50], ['parrot', .82, .72, 62], ['platypus', .64, .9, 112], ['echidna', .2, .86, 92]] as const;

/** Moonlight and a torch. After each daily round, a walk through the bush finds an animal. */
export const LOOK: Look = {
  start() { document.body.classList.add('moon'); },
  home(root) {
    const main = el(root, '.home'), top = document.createElement('div');
    top.className = 'scene sky';
    main.classList.add('dark'); main.prepend(top);
    const view = bushView(top, [], MOON), beasts: Beast[] = HOMES.map(([id, x, y, w]) => ({ id, x: x * view.W, y: y * view.H, w }));
    for (const b of beasts) {
      const t = TIERS.find((k) => k.id === b.id)!, high = b.w * tallOf(b.id);
      // On its own head, and tied to its outline: they go dark before the light touches any of it.
      top.insertAdjacentHTML('beforeend', eyes((b.x + (t.ex - .5) * b.w) / view.W, (b.y - high * (1 - t.ey)) / view.H, Math.max(3, Math.min(6, b.w * .06))));
      (top.lastElementChild as HTMLElement).dataset.box = [b.x - b.w / 2, b.y - high, b.x + b.w / 2, b.y].join();
    }
    top.insertAdjacentHTML('beforeend', eyes(...PERCHES[0]!, 7, 'shy'));
    const light = torch(top, Math.min(80, innerWidth * .2), (x, y, r) => view.draw(0, 0, { x, y, r }, beasts));
    return () => light.stop();
  },
  play(root) {
    // A still view of the bush behind the sum. Nothing moves while you play.
    const sky = document.createElement('div'); sky.className = 'scene far'; el(root, '.stage').prepend(sky);
    const view = bushView(sky, [], MOON); view.draw(0, 0, { x: view.W / 2, y: view.H * .8, r: view.W * .34 });
  },
  /** The score and every button are there from the first moment. The walk never holds anything up. */
  results(root, { saved, result }, earlier, go) {
    const at = tierOf(saved.score), t = TIERS[at]!, next = TIERS[at + 1], all = [...earlier, saved], usual = usualScore(earlier);
    root.innerHTML = `<main class="result"><header>${EDITION.brand}<span>Round ${roundNumber(Date.parse(saved.day))}</span></header>
      <div class="score"><h1>${saved.score}</h1><div class="verdict"><p>${comparison(saved, earlier)}</p></div></div>${stripHtml(result.perSecond, `${saved.score} answers across 120 seconds`)}
      <div class="scene big"><p class="name"></p></div>
      <div class="actions"><button class="main" id="share">Share</button></div>${dayPanels('section', everyoneHtml(saved, usual), youPanel(all),
        `${sections(result.sections, earlier)}${facts([['Longest run', result.longestRun], ['Wrong', saved.misses], ['Days running', dayStreak(all.map((r) => r.day), saved.day)]])}`)}
      <div class="pair"><button class="second" id="again">Practice</button><button class="second" id="answers">Answers</button><button class="second" id="home">Done</button></div></main>`;
    const counted = count(saved), on = (query: string, run: () => void) => el(root, query).addEventListener('click', run);
    let here = true;
    wirePanels(root, saved, usual, counted);
    void counted.then(() => { if (here) el(root, '.verdict p').innerHTML = comparison(saved, earlier); });
    onShare(el(root, '#share'), go.message);
    on('#again', go.practise); on('#progress', go.progress); on('#answers', go.answers); on('#home', go.home);
    scrollTo(0, 0); focusMain(root);
    // Friends who have already played today, as campfires where their score got them. The six nearest to yours.
    const fires = friendsOn(saved.day).sort((a, b) => Math.abs(a.score - saved.score) - Math.abs(b.score - saved.score)).slice(0, 6).map((m, i) => ({ name: m.name, at: m.score, kind: 'fire', side: i % 2 ? 1 : -1 }));
    const stop = journey(el(root, '.scene'), saved.score, fires, { search: true, ms: 2300, pal: MOON, light: 136, onFound() {
      el(root, '.name').innerHTML = `${t.name}${t.note ? ` <i>${t.note}</i>` : ''}${next ? `<span>+${next.from - saved.score}</span>` : ''}`;
    } });
    return () => { here = false; stop(); };
  },
  share(round) {
    const t = TIERS[tierOf(round.score)]!, name = t.id === 'tiger' ? t.name : t.name.toLowerCase();
    return [`🔦 Spotted ${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`];
  },
};
