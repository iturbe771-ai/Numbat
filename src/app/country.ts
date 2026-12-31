import { EDITION } from '#game';
import { standing } from '../engine/stats.ts';
import { distributionChart } from './chart.ts';
import { ask, isPairs, playersToday } from './everyone.ts';
import { el } from './dom.ts';
import { store, type SavedRound } from './storage.ts';

const CODES = 'AD AE AF AG AI AL AM AO AR AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FO FR GA GB GD GE GH GI GL GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NC NE NG NI NL NO NP NR NZ OM PA PE PF PG PH PK PL PR PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW'.split(' ');
const names = (() => { try { return new Intl.DisplayNames(['en'], { type: 'region' }); } catch { return null; } })();
const nameOf = (code: string): string => names?.of(code) ?? code;

/** The Country tab. The player picks: it is never guessed from where they are. */
export function countryPanel(box: HTMLElement, round: SavedRound, average: number | null, ready: Promise<unknown>): void {
  const pick = (): void => {
    const list = CODES.map((c) => [c, nameOf(c)] as const).sort((a, b) => a[1].localeCompare(b[1]));
    box.innerHTML = `<h2>Your country</h2><label class="field">Country<select id="country"><option value="">Choose</option>${list.map(([c, n]) => `<option value="${c}"${c === store.country() ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
    const select = el<HTMLSelectElement>(box, 'select');
    select.addEventListener('change', () => { if (select.value) { store.setCountry(select.value); void show(); } });
  };
  const show = async (): Promise<void> => {
    const code = store.country(), name = nameOf(code);
    box.innerHTML = `<h2>${name}</h2><p class="soon">One moment</p>`;
    await ready;
    const pairs = await ask('country_today', { p_game: EDITION.id, p_player: store.player(), p_country: code, p_day: round.day });
    if (!box.isConnected || code !== store.country()) return;
    const counts = new Map(isPairs(pairs) ? pairs : []), s = standing(counts, round.score);
    box.innerHTML = `<h2>${s && s.betterThan > 0 ? `Better than ${s.betterThan}% in ${name}` : name}</h2>${s ? distributionChart(counts, round.score, average, s.median) + playersToday(s.players) : `<p class="soon">${pairs ? 'No scores yet' : 'No connection'}</p>`}<button class="link" id="change">Change country</button>`;
    el(box, '#change').addEventListener('click', pick);
  };
  if (store.country()) void show(); else pick();
}
