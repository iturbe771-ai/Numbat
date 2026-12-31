import { utcDay } from '../engine/day.ts';
import { EDITION } from '#game';
import { el } from './dom.ts';
import { ask, note } from './everyone.ts';
import { pageLink, send } from './share.ts';
import { store } from './storage.ts';
import { tabs } from './ui.ts';

export interface Member { nick: string; you: boolean; today: number | null; w: number | null; wn: number; m: number | null; mn: number; points?: number | null; played?: number }
export interface Club { code: string; name: string; members: Member[] }
const isClubs = (v: unknown): v is Club[] => Array.isArray(v) && v.every((c) => c && typeof c.code === 'string' && typeof c.name === 'string' && Array.isArray(c.members)
  && c.members.every((m: Partial<Member>) => m && typeof m.nick === 'string' && [m.today, m.w, m.m].every((n) => n === null || typeof n === 'number')));

/** Names come from other people, so they are never treated as page code. */
const safe = (text: string): string => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Fetches this player's groups. Without a connection, the last ones seen stay. */
export async function refreshClubs(): Promise<void> {
  const clubs = await ask('club_mine', { p_game: EDITION.id, p_player: store.player() });
  if (isClubs(clubs)) store.setClubs({ day: utcDay(Date.now()), clubs });
}
export const clubsNow = (): Club[] => { const kept = store.clubs()?.clubs; return isClubs(kept) ? kept : []; };
/** Friends who have played this day, once each. */
export function friendsOn(day: string): { name: string; score: number }[] {
  if (store.clubs()?.day !== day) return [];
  return [...new Map(clubsNow().flatMap((c) => c.members).filter((m) => !m.you && m.today !== null).map((m) => [m.nick, { name: m.nick, score: m.today! }])).values()];
}

/** The week is a total, so skipping a hard day costs points. The month needs enough games, so one lucky day cannot top it. */
const PERIODS = [{ name: 'Today', value: (m: Member) => m.today, games: () => 0, need: 0, of: 0 }, { name: 'This week', value: (m: Member) => m.points ?? null, games: (m: Member) => m.played ?? 0, need: 1, of: 7 }, { name: '30 days', value: (m: Member) => m.m, games: (m: Member) => m.mn, need: 15, of: 30 }] as const;
function table(club: Club, period: number): string {
  const p = PERIODS[period]!, today = store.clubs()?.day === utcDay(Date.now());
  const rows = club.members.map((m) => ({ m, v: period === 0 ? (today ? m.today : null) : p.games(m) >= p.need ? p.value(m) : null })).sort((a, b) => (b.v ?? -1) - (a.v ?? -1));
  return `<ol class="league">${rows.map(({ m, v }) => `<li class="${m.you ? 'you' : ''}"><span>${v === null ? '' : 1 + rows.filter((r) => r.v !== null && r.v > v).length}</span><span>${safe(m.nick)}</span><span>${v === null ? '–' : period === 2 ? v.toFixed(1) : v}</span><small>${period ? `${p.games(m)} of ${p.of}` : v === null ? 'to play' : ''}</small></li>`).join('')}</ol>${period ? `<p class="note">${period === 1 ? 'Total points. Starts again Monday' : `Average. Ranked from ${p.need} rounds`}</p>` : ''}`;
}

const field = (id: string, label: string, max: number, value = '', hint = 'nickname'): string => `<label class="field">${label}<input id="${id}" maxlength="${max}" autocomplete="${hint}" value="${safe(value)}" required></label>`;

/** The Friends tab. `ready` is when today's score has been sent, so the first table already includes it. */
export function friendsPanel(box: HTMLElement, ready: Promise<unknown> = Promise.resolve()): void {
  let period = 0, adding = false, seen = '';
  const draw = (): void => {
    const clubs = clubsNow(); seen = JSON.stringify(clubs);
    if (!clubs.length || adding) {
      box.innerHTML = `<form class="join"><h2>Play your friends</h2>${field('nick', 'Your name', 16, store.nick())}${field('club', 'Group name', 24, '', 'off')}<button class="second">Create group</button><p class="note" role="status">They see your name and scores</p></form>`;
      const form = el<HTMLFormElement>(box, 'form'), status = el(box, '[role=status]'), button = el<HTMLButtonElement>(box, 'button');
      form.addEventListener('submit', async (e) => {
        e.preventDefault(); button.disabled = true;
        const nick = el<HTMLInputElement>(box, '#nick').value.trim(), name = el<HTMLInputElement>(box, '#club').value.trim();
        const code = nick && name ? await ask('club_create', { p_game: EDITION.id, p_player: store.player(), p_nick: nick, p_name: name }) : null;
        button.disabled = false;
        if (typeof code !== 'string') { status.textContent = 'Not saved. Try again'; return; }
        store.setNick(nick); adding = false; await refreshClubs(); draw();
      });
      return;
    }
    box.innerHTML = `${tabs('period', PERIODS.map((p) => p.name), period)}${clubs.map((c, i) => `<section class="club"><h2>${safe(c.name)}</h2>${table(c, period)}<div class="club-row"><button class="second" data-invite="${i}">Invite</button><button class="link" data-leave="${i}">Leave</button></div></section>`).join('')}<button class="link" id="more">New group</button>`;
    el(box, '#period').addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-tab]'); if (b) { period = +b.dataset.tab!; draw(); } });
    box.querySelectorAll<HTMLElement>('[data-invite]').forEach((b) => b.addEventListener('click', () => { const c = clubs[+b.dataset.invite!]!; void send(b, `Join ${c.name} on ${EDITION.title}\n${pageLink()}#join-${c.code}`); note('invite'); }));
    box.querySelectorAll<HTMLElement>('[data-leave]').forEach((b) => b.addEventListener('click', async () => {
      if (b.textContent === 'Leave') { b.textContent = 'Sure? Leave'; return; }
      await ask('club_leave', { p_code: clubs[+b.dataset.leave!]!.code, p_player: store.player() }); await refreshClubs(); draw();
    }));
    el(box, '#more').addEventListener('click', () => { adding = true; draw(); });
  };
  draw();
  void ready.then(refreshClubs).then(() => { if (box.isConnected && JSON.stringify(clubsNow()) !== seen && !adding && !box.contains(document.activeElement)) draw(); });
}

/** The group code in an invite link. */
export const invited = (): string => /^#join-([0-9a-f]{12})$/.exec(location.hash)?.[1] ?? '';

/** What an invited friend sees first. */
export function joinScreen(root: HTMLElement, code: string, done: () => void): void {
  history.replaceState(null, '', location.pathname);
  root.innerHTML = `<main class="intro joining"><header>${EDITION.brand}</header><p class="note" role="status">One moment</p></main>`;
  void ask('club_name', { p_game: EDITION.id, p_code: code }).then((name) => {
    const main = root.querySelector('.joining'); if (!main) return;
    const body = (html: string) => { main.innerHTML = `<header>${EDITION.brand}</header>${html}`; };
    if (typeof name !== 'string') { body('<h1>Group not found</h1><button class="main">Play anyway</button>'); el(root, '.main').addEventListener('click', done); return; }
    body(`<h1>${safe(name)}</h1><form class="join">${field('nick', 'Your name', 16, store.nick())}<button class="main">Join</button><p class="note" role="status">They see your name and scores</p></form><button class="link" id="skip">Not now</button>`);
    el(root, '#skip').addEventListener('click', done);
    el<HTMLFormElement>(root, 'form').addEventListener('submit', async (e) => {
      e.preventDefault(); const button = el<HTMLButtonElement>(root, '.main'), nick = el<HTMLInputElement>(root, '#nick').value.trim(); button.disabled = true;
      const joined = nick ? await ask('club_join', { p_game: EDITION.id, p_code: code, p_player: store.player(), p_nick: nick }) : false;
      button.disabled = false;
      if (joined !== true) { el(root, '[role=status]').textContent = joined === false && nick ? 'Group is full' : 'Not saved. Try again'; return; }
      store.setNick(nick); await refreshClubs();
      const club = clubsNow().find((c) => c.code === code);
      body(`<h1>${safe(name)}</h1><p class="lead">You’re in</p>${club ? table(club, 0) : ''}<button class="main">Continue</button>`);
      el(root, '.main').addEventListener('click', done);
    });
  });
}
