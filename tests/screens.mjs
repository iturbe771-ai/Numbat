// Plays the built page in a real browser at phone and computer sizes.
// CHROME=/path/to/chrome uses an installed browser. FONT=/path/to/archivo.woff2 replaces the web font offline.
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { chromium } from 'playwright';

await mkdir('test-output', { recursive: true });
// GAME=the120 plays The 120. Everything but the walk is the same test for both games.
const GAMES = { numbat: { store: 'numbat', title: 'Numbat', found: '🔦 Spotted a wombat\n', facts: ['41', '1', '1'] }, the120: { store: 'd120', title: 'The 120', found: '', facts: ['41', '41', '1'] } };
const GAME = process.env.GAME ?? 'numbat', G = GAMES[GAME];
const html = await readFile(`dist/${GAME}.html`);
const server = createServer((_, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(html); }).listen(0);
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const NOON = new Date('2026-12-30T12:00:00Z');

async function open(options, { fake = true, seed } = {}) {
  const context = await browser.newContext(options);
  const page = await context.newPage(); page.setDefaultTimeout(8_000);
  page.problems = [];
  page.on('pageerror', (e) => page.problems.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, async (r) => {
    if (!process.env.FONT) return r.abort();
    if (r.request().url().includes('.woff2')) return r.fulfill({ body: await readFile(process.env.FONT), contentType: 'font/woff2', headers: { 'access-control-allow-origin': '*' } });
    return r.fulfill({ contentType: 'text/css', body: '@font-face{font-family:Archivo;font-weight:100 900;font-stretch:62% 125%;src:url(https://fonts.gstatic.com/a.woff2)}' });
  });
  if (fake) { await page.clock.install({ time: NOON }); }
  await page.addInitScript(`window.KEY='${G.store}';${seed ?? ''}`);
  await page.goto(url);
  return page;
}
const answer = async (page) => String(Function(`return ${(await page.textContent('#sum')).replaceAll('−', '-').replaceAll('×', '*').replaceAll('÷', '/')}`)());
const tap = async (page, text) => { for (const c of text) await page.tap(`[data-key="${c}"]`); };
const EXPLAINED = "localStorage[KEY+'.raceExplained']='true';";
const played = (n, kind = 'daily', extra = {}) => Array.from({ length: n }, (_, i) => ({ kind, day: new Date(Date.UTC(2026, 11, 30 - n + i)).toISOString().slice(0, 10), finishedAt: 1, score: 40 + (i % 9), misses: 1, longestRun: 9, sections: [7, 7, 7, 7, 7, 7], autoClear: true, input: 'touch', rules: 1, ...extra }));
const seedWith = (daily, practice = []) => `${EXPLAINED}if(!localStorage[KEY+'.daily']){localStorage[KEY+'.daily']=${JSON.stringify(JSON.stringify(daily))};localStorage[KEY+'.practice']=${JSON.stringify(JSON.stringify(practice))}}`;
const fits = async (page, name) => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${name} is wider than the screen`);
const shot = (page, name) => page.screenshot({ path: `test-output/${name}.png` });
// ONLY=word runs just the tests with that word in their name.
async function test(name, run) { if (process.env.ONLY && !name.includes(process.env.ONLY)) return; const t = Date.now(); try { await run(); console.log(`ok  ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)`); } catch (e) { process.exitCode = 1; console.log(`FAILED  ${name}\n${e.message.slice(0, 600)}`); } }

await test('phone: a whole daily round with the number pad', async () => {
  const page = await open(phone);
  await shot(page, 'phone-home'); await fits(page, 'home');
  assert.notEqual(await page.evaluate(() => document.activeElement.id), 'go', 'no outline for touch players');
  await page.tap('#go'); await page.clock.runFor(2_200);
  for (let i = 0; i < 46; i++) {
    const right = await answer(page);
    if (i === 5) { await tap(page, right.slice(0, -1) + ((+right.at(-1) + 1) % 10)); assert.equal(await page.textContent('#typed'), ''); assert.equal(await page.textContent('#score'), '5'); }
    if (i === 30) { await tap(page, right.slice(0, 1)); await shot(page, 'phone-play'); await fits(page, 'play'); await page.tap('[data-key="Delete"]'); }
    await tap(page, right);
    await page.clock.runFor(1_000 + (i * 733) % 1_900);
  }
  assert.equal(await page.textContent('#score'), '46');
  await page.clock.runFor(60_000);
  assert.equal(await page.textContent('.result h1'), '46');
  assert.match(await page.textContent('.result header'), /Round 1/);
  await page.tap('#panel [data-tab="4"]');
  assert.deepEqual(await page.locator('.facts dd:visible').allTextContents(), G.facts, 'longest run, then best run or wrong');
  await fits(page, 'result'); await page.screenshot({ path: 'test-output/phone-result.png', fullPage: true });
  assert.equal(await page.textContent('.result .main'), 'Share', 'sharing is the main action after a daily round');
  await page.tap('#home');
  assert.equal(await page.textContent('.home h1'), '46'); await shot(page, 'phone-home-after');
  await page.reload();
  assert.doesNotMatch(await page.textContent('#go'), /today/, 'the daily round cannot be played twice');
  assert.match(await page.textContent('.recent'), /Daily rounds.*46/s, 'home shows daily results');
  assert.ok(await page.isVisible('#everyone')); await page.tap('.recent [data-tab="4"]');
  assert.deepEqual(await page.locator('.facts dd:visible').allTextContents(), ['41', '1', '1'], 'pace is still there after a reload'); assert.equal(await page.isVisible('#everyone'), false); await fits(page, 'home pace');
  await page.clock.fastForward(13 * 3_600_000); await page.reload();
  assert.match(await page.textContent('#go'), /today/, 'a new round opens after midnight UTC');
  assert.deepEqual(page.problems, []);
});

await test('phone: reloading mid-round resumes with the clock still running', async () => {
  const page = await open(phone);
  await page.tap('#go'); await page.clock.runFor(2_200);
  for (let i = 0; i < 4; i++) { await tap(page, await answer(page)); await page.clock.runFor(1_000); }
  const sum = await page.textContent('#sum');
  await page.reload(); await page.clock.runFor(1_000);
  assert.equal(await page.textContent('#score'), '4');
  assert.equal(await page.textContent('#sum'), sum);
  assert.ok(+(await page.textContent('#left')) <= 115);
  await page.close();
});

await test('phone: leaving and returning after time is up saves the score', async () => {
  const page = await open(phone);
  await page.tap('#go'); await page.clock.runFor(2_200);
  await tap(page, await answer(page));
  await page.goto('about:blank'); await page.clock.runFor(300_000); await page.goto(url); await page.clock.runFor(3_000);
  assert.equal(await page.textContent('.result h1'), '1');
});

await test('computer: keyboard, wrong answers, quitting, saved setting', async () => {
  const page = await open({ viewport: { width: 1280, height: 800 } });
  await page.click('#settings');
  assert.equal(await page.innerText('.switch:has(#clear) .state'), 'On');
  await page.click('.switch:has(#clear)');
  assert.equal(await page.innerText('.switch:has(#clear) .state'), 'Off'); await shot(page, 'settings');
  await page.keyboard.press('Escape');
  await page.click('#practice'); await page.clock.runFor(2_200);
  assert.equal(await page.isVisible('.pad'), false);
  const right = await answer(page), bad = right.slice(0, -1) + ((+right.at(-1) + 1) % 10);
  await page.keyboard.type(bad);
  assert.equal(await page.textContent('#typed'), bad, 'stays when clearing is off');
  assert.match(await page.getAttribute('#answer', 'class'), /bad/, 'and turns red');
  await page.keyboard.press('Backspace'); await page.keyboard.type(right.at(-1));
  assert.equal(await page.textContent('#score'), '1');
  for (let i = 0; i < 20; i++) { await page.keyboard.type(await answer(page)); await page.clock.runFor(1_100 + (i * 331) % 900); }
  await page.keyboard.type((await answer(page)).slice(0, 1));
  await shot(page, 'computer-play'); await fits(page, 'computer play');
  await page.click('#quit');
  assert.equal(await page.isChecked('#clear'), false); await shot(page, 'computer-home');
  assert.deepEqual(page.problems, []);
});

await test('results: the reveal, and comparison with your usual pace', async () => {
  const past = Array.from({ length: 8 }, (_, i) => ({ kind: 'practice', day: '2026-12-29', finishedAt: 1, score: 40 + i, misses: 1, sections: [8, 7, 7, 7, 7, 7], autoClear: true, input: 'touch', rules: 1 }));
  const page = await open(phone, { seed: `if(!localStorage[KEY+'.practice'])localStorage[KEY+'.practice']=${JSON.stringify(JSON.stringify(past))};${EXPLAINED}` });
  await shot(page, 'phone-home-history');
  await page.tap('#practice'); await page.clock.runFor(2_200);
  let i = 0;
  for (const gap of [...Array(11).fill(1_700), ...Array(7).fill(2_800), ...Array(3).fill(6_000)]) { await tap(page, await answer(page)); await page.clock.runFor(gap); if (i === 11) { assert.match(await page.textContent('#gap'), /ahead/); assert.equal(await page.textContent('#run'), '12 in a row'); await shot(page, 'phone-race'); } i++; }
  await page.clock.runFor(20_000); assert.match(await page.textContent('#gap'), /behind/);
  while (!(await page.$('.result'))) await page.clock.runFor(500);
  await page.clock.runFor(150);
  const midway = +(await page.textContent('.result h1'));
  assert.ok(midway > 0 && midway < 21, `the score climbs, now ${midway}`);
  assert.equal(await page.isVisible('#again'), false, 'buttons wait for the reveal');
  await page.locator('.result').tap({ position: { x: 195, y: 420 } });
  assert.equal(await page.textContent('.result h1'), '21', 'a tap skips to the end');
  assert.equal(await page.isVisible('#again'), true);
  assert.equal(await page.getAttribute('.sections li:first-child', 'class'), 'ahead');
  assert.equal(await page.getAttribute('.sections li:last-child', 'class'), 'behind');
  await page.screenshot({ path: 'test-output/phone-result-compared.png', fullPage: true });
});

for (const [name, width, height] of [['iPhone in Safari', 390, 670], ['small', 320, 568], ['sideways', 844, 390], ['tablet', 820, 1180]])
  await test(`${name} touch screen: everything needed is on screen`, async () => {
    const page = await open({ ...phone, viewport: { width, height } });
    await page.evaluate((r) => { localStorage[KEY+'.practice'] = r; localStorage[KEY+'.raceExplained'] = 'true'; }, JSON.stringify([{ kind: 'practice', day: '2026-12-29', score: 47, misses: 1, sections: [8, 8, 8, 8, 8, 7], rules: 1 }])); await page.reload();
    await fits(page, name); await page.tap('#practice'); await page.clock.runFor(2_200);
    await page.evaluate(() => { document.querySelector('#sum').textContent = '1200 ÷ 12'; document.querySelector('#typed').textContent = '1188'; document.querySelector('#run').textContent = '12 in a row'; });
    for (const s of ['#sum', '#answer', '#run', '#gap', '#left', '#score', '[data-key="1"]', '[data-key="Delete"]']) {
      const b = await page.locator(s).boundingBox();
      assert.ok(b && b.x >= 0 && b.y >= 0 && b.x + b.width <= width && b.y + b.height <= height, `${s} is cut off`);
    }
    const box = async (s) => page.locator(s).boundingBox();
    const [r, q, g, a, k] = [await box('#run'), await box('#sum'), await box('#gap'), await box('#answer'), await box('[data-key="1"]')];
    assert.ok(r.y + r.height <= q.y + 6 && g.y + g.height <= r.y + 6, 'the run covers something');
    assert.ok(width > 559 || a.y + a.height <= k.y, 'the answer touches the pad');
    await shot(page, `${name}-play`);
  });

await test('race: explained once, daily never races practice, and it can be hidden', async () => {
  const page = await open(phone, { seed: seedWith([], played(9, 'practice')).replace(EXPLAINED, '') });
  await page.tap('#go'); await page.clock.runFor(2_200);
  assert.equal(await page.$('.race'), null, 'no daily history, so no race, whatever practice holds');
  await page.evaluate(() => localStorage.removeItem(KEY+'.active')); await page.reload();
  await page.tap('#practice');
  assert.match(await page.textContent('.intro'), /Your average/); await shot(page, 'race-intro');
  await page.tap('#ready'); await page.clock.runFor(2_200);
  assert.ok(await page.$('.race'));
  await page.tap('#quit'); await page.tap('#practice'); await page.clock.runFor(2_200);
  assert.ok(await page.$('.race'), 'the explanation is not shown twice');
  await page.tap('#quit'); await page.tap('#settings'); await page.tap('.switch:has(#race)'); await page.tap('dialog .second');
  await page.tap('#practice'); await page.clock.runFor(2_200);
  assert.equal(await page.$('.race'), null);
});

await test('one attempt: Cancel in the countdown is free, but seeing question 1 uses the day', async () => {
  const page = await open(phone, { seed: seedWith(played(8)) });
  await page.tap('#go'); await page.clock.runFor(900);
  assert.match(await page.textContent('.play'), /1 go today/); await shot(page, 'countdown');
  await page.tap('#quit'); await page.reload();
  assert.match(await page.textContent('#go'), /today/, 'cancelling costs nothing');
  await page.tap('#go'); await page.clock.runFor(2_200);
  assert.equal(await page.$('#quit'), null, 'no way back once question 1 shows');
  const first = await page.textContent('#sum');
  await page.reload(); await page.clock.runFor(1_000);
  assert.equal(await page.textContent('#sum'), first); assert.ok(+(await page.textContent('#left')) < 120, 'a reload does not restart the clock');
  await page.goto('about:blank'); await page.clock.runFor(200_000); await page.goto(url); await page.clock.runFor(2_000);
  assert.match(await page.textContent('.result'), /Counts as 0/);
  await page.tap('#home');
  assert.doesNotMatch(await page.textContent('#go'), /today/, 'the day is used');
  assert.match(await page.textContent('.recent'), /38\.1/, 'an abandoned round counts as zero in the last 7 games');
  await page.tap('#go');
  assert.equal(await page.locator('circle').count(), 9, 'and is on the chart');
  assert.match(await page.textContent('main'), /Days running9|Days running\s*9/, 'and keeps the streak');
});

const at = async (time, seed) => { const page = await open(phone, { fake: false, seed }); await page.clock.install({ time: new Date(time) }); await page.goto(url); return page; };
await test('midnight: the round belongs to the day question 1 appears', async () => {
  const page = await at('2026-12-30T23:59:59Z');
  await page.tap('#go'); await page.clock.runFor(2_200);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage[KEY+'.active']).day), '2026-12-31');
  const first = await page.textContent('#sum'); await page.reload(); await page.clock.runFor(500);
  assert.equal(await page.textContent('#sum'), first, 'the same questions after a reload');
  await page.clock.runFor(125_000);
  assert.match(await page.textContent('.result header'), /Round 2/);
});
await test('midnight: a round started before it finishes in full, and the new round is still open', async () => {
  const page = await at('2026-12-30T23:59:30Z');
  await page.tap('#go'); await page.clock.runFor(2_200); await page.clock.runFor(60_000);
  await tap(page, await answer(page)); assert.ok(+(await page.textContent('#left')) > 50);
  await page.clock.runFor(65_000);
  assert.match(await page.textContent('.result header'), /Round 1/); assert.equal(await page.textContent('.result h1'), '1');
  await page.tap('#home'); assert.match(await page.textContent('#go'), /today/);
});
await test('midnight: a home page left open moves on to the new round', async () => {
  const page = await at('2026-12-30T23:59:00Z');
  assert.match(await page.textContent('.round'), /Round 1$/); await page.clock.runFor(70_000);
  assert.match(await page.textContent('.round'), /Round 2$/);
});
await test('versions: a round from other questions is void, and its scores are not pooled', async () => {
  const other = { kind: 'daily', day: '2026-12-30', seed: 'daily:2026-12-30', startedAt: +NOON - 5_000, entries: [], autoClear: true, keys: 0, taps: 0, rules: 2, questions: 99 };
  const page = await open(phone, { seed: seedWith([...played(3), ...played(1, 'daily', { score: 99, questions: 99 })]) + `if(!sessionStorage.x){sessionStorage.x=1;localStorage[KEY+'.active']=${JSON.stringify(JSON.stringify(other))}}` });
  assert.match(await page.textContent('#go'), /today/, 'our change does not cost the player the day');
  assert.doesNotMatch(await page.textContent('.recent'), /99/);
  await page.tap('#go'); await page.clock.runFor(2_200);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage[KEY+'.active']).questions), 2);
  await page.clock.runFor(125_000);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage[KEY+'.daily']).at(-1).questions), 2);
});
await test('two tabs: the second picks up the running round instead of starting another', async () => {
  const page = await open(phone);
  const second = await page.context().newPage(); await second.clock.install({ time: NOON }); await second.goto(url);
  await page.tap('#go'); await page.clock.runFor(2_200); const sum = await page.textContent('#sum');
  await second.tap('#practice'); await second.clock.runFor(500);
  assert.equal(await second.textContent('#sum'), sum); assert.equal(await second.$('#quit'), null);
});

await test('race: passing your best is marked', async () => {
  const page = await open(phone, { seed: seedWith([], played(3, 'practice', { score: 3, sections: [1, 1, 1, 0, 0, 0] })) });
  await page.tap('#practice'); await page.clock.runFor(2_200);
  for (let i = 0; i < 5; i++) await tap(page, await answer(page));
  assert.equal(await page.textContent('#gap'), 'Best +2'); assert.ok(await page.$('.beaten')); await shot(page, 'race-beaten');
});

await test('sharing: a phone opens its share screen, a computer copies, and closing it is harmless', async () => {
  const today = played(1, 'daily', { day: '2026-12-30', score: 20, sections: [3, 4, 2, 3, 7, 1] });
  const spy = (outcome) => `;window.sent=[];navigator.share=(d)=>{sent.push(d);return ${outcome}};Object.defineProperty(navigator,'clipboard',{value:{writeText:async(t)=>{sent.push('copied '+t)}}});`;
  const code = (list) => JSON.parse(JSON.stringify(list).replace(/#from-[0-9a-f]{10}/, '#from-CODE'));
  const want = `${G.title} #1\n20 correct in 120 seconds\n🟩🟩🟩⬜⬜⬜⬜⬜⬜⬜\n${G.found}\nBeat me: ${url}#from-CODE`;
  let page = await open(phone, { seed: seedWith(today) + spy('Promise.resolve()') });
  await shot(page, 'home-share'); await fits(page, 'home with share'); await page.tap('#share');
  assert.deepEqual(code(await page.evaluate(() => sent)), [{ text: want }]);
  page = await open(phone, { seed: seedWith(today) + spy("Promise.reject(new DOMException('closed','AbortError'))") });
  await page.tap('#share'); assert.equal((await page.evaluate(() => sent)).length, 1, 'closing the share screen copies nothing');
  assert.equal(await page.textContent('#share'), 'Share');
  page = await open({ viewport: { width: 1280, height: 800 } }, { seed: seedWith(today) + spy('Promise.resolve()') });
  await page.click('#share'); assert.deepEqual(code(await page.evaluate(() => sent)), ['copied ' + want]);
  assert.equal(await page.textContent('#share'), 'Copied'); await page.clock.runFor(2_000); assert.equal(await page.textContent('#share'), 'Share');
});

await test('counter: sends one score, shows and shares the percentage, and copes without a connection', async () => {
  const today = played(1, 'daily', { day: '2026-12-30', score: 20, sections: [3, 4, 2, 3, 7, 1] });
  const spy = ";window.sent=[];navigator.share=async(d)=>{sent.push(d.text)};";
  const visit = async (reply, live = true) => {
    const page = await open(phone, { seed: seedWith(today) + spy + (live ? "localStorage[KEY+'.testCounter']='true';" : '') });
    page.asked = [];
    await page.route(/supabase\.co/, (r) => { if (!r.request().url().includes('submit_score')) return r.fulfill({ json: [], headers: { 'access-control-allow-origin': '*' } }); page.asked.push(r.request().postDataJSON()); return reply ? r.fulfill({ json: reply, headers: { 'access-control-allow-origin': '*' } }) : r.abort(); });
    page.asked.length = 0; await page.reload(); await page.waitForTimeout(400); return page;
  };
  let page = await visit([[12, 3], [20, 1], [31, 1]]);
  assert.equal(page.asked.length, 1); assert.deepEqual([page.asked[0].p_day, page.asked[0].p_score], ['2026-12-30', 20]); assert.match(page.asked[0].p_player, /^[0-9a-f]{32}$/);
  assert.equal(await page.textContent('#better'), 'Better than 60% of players'); await shot(page, 'home-better'); await fits(page, 'home with percentage');
  await page.tap('#share'); assert.match((await page.evaluate(() => sent))[0], new RegExp(`🟩🟩🟩⬜⬜⬜⬜⬜⬜⬜\n${G.found}Better than 60% of players\n\nBeat me`));
  for (const reply of [[[20, 1]], [[20, 1], [40, 5]], null, { odd: true }, [['20', 1]]]) {
    page = await visit(reply); assert.equal(await page.textContent('#better'), '');
    await page.tap('#share'); assert.doesNotMatch((await page.evaluate(() => sent))[0], /Better|NaN|undefined/); assert.deepEqual(page.problems, []);
  }
  page = await visit([[12, 3], [20, 1]], false); assert.equal(page.asked.length, 0, 'test copies never count');
});
await test('counter: the chart shows real results however few', async () => {
  for (const [reply, chart] of [[[[10, 40], [20, 9], [1, 1]], true], [[[10, 1], [20, 1]], true]]) {
    const page = await open(phone, { seed: "localStorage[KEY+'.testCounter']='true'" });
    await page.route(/supabase\.co/, (r) => r.fulfill({ json: reply, headers: { 'access-control-allow-origin': '*' } }));
    await page.tap('#go'); await page.clock.runFor(2_200); for (let i = 0; i < 12; i++) await tap(page, await answer(page));
    await page.clock.runFor(125_000); await page.waitForTimeout(300);
    assert.match(await page.textContent('#everyone h2'), /^Better than \d+% of players$/);
    assert.equal(!!(await page.$('#everyone .dist')), chart); assert.equal(!!(await page.$('#everyone .soon')), !chart); await fits(page, 'everyone');
  }
});

await test('two thumbs: an answer straight after a mistake is accepted and never covered', async () => {
  const page = await open(phone);
  await page.tap('#practice'); await page.clock.runFor(2_200);
  const right = await answer(page), wrong = right.slice(0, -1) + ((+right.at(-1) + 1) % 10);
  const result = await page.evaluate(([bad, good]) => {
    const press = (d) => document.querySelector(`[data-key="${d}"]`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' }));
    [...bad].forEach(press);
    const flashing = document.querySelector('#wrong').getAnimations().length;
    press(good[0]);
    const after = document.querySelector('#wrong').getAnimations().length, typed = document.querySelector('#typed').textContent;
    [...good.slice(1)].forEach(press);
    return { flashing, after, typed, score: document.querySelector('#score').textContent };
  }, [wrong, right]);
  assert.deepEqual(result, { flashing: 1, after: 0, typed: right.length > 1 ? right[0] : '', score: '1' });
});

await test('keyboard only: a round can be started and left without a mouse', async () => {
  const page = await open({ viewport: { width: 1280, height: 800 } });
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'go');
  await page.keyboard.press('Enter'); await page.clock.runFor(2_200);
  assert.ok(await page.$('.play'));
  for (const c of await answer(page)) await page.keyboard.press(`Numpad${c}`);
  assert.equal(await page.textContent('#score'), '1', 'the numeric keypad works');
});

await test('touch-screen laptop: a touch brings up the number pad, and keys still work', async () => {
  const page = await open({ viewport: { width: 1280, height: 800 } });
  await page.click('#practice'); await page.clock.runFor(2_200);
  assert.equal(await page.isVisible('.pad'), false);
  await page.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' })));
  assert.equal(await page.isVisible('.pad'), true); await fits(page, 'laptop with pad'); await shot(page, 'laptop-touch');
  await page.keyboard.type(await answer(page)); assert.equal(await page.textContent('#score'), '1');
});

await test('progress: ranked and practice stay apart, with averages only when earned', async () => {
  const page = await open(phone, { seed: seedWith(played(40), played(3, 'practice', { score: 99 })) });
  await shot(page, 'home-history'); await fits(page, 'home with history');
  await page.tap('#progress');
  assert.doesNotMatch(await page.textContent('main'), /99/);
  assert.ok(await page.$('.a7')); assert.ok(await page.$('.a30'));
  assert.equal(await page.locator('circle').count(), 30);
  await page.tap('#period [data-tab="2"]'); assert.equal(await page.locator('circle').count(), 40);
  await fits(page, 'progress'); await page.screenshot({ path: 'test-output/progress.png', fullPage: true });
  await page.tap('#kind [data-tab="1"]');
  assert.match(await page.textContent('main'), /99/); assert.equal(await page.$('.a7'), null);
  await page.tap('#back'); assert.ok(await page.$('.home'));
});

if (GAME === 'numbat') await test('walk: only the eyes show until the torch settles, every animal is found, and nothing waits for it', async () => {
  const shown = [];
  for (const score of [0, 14, 18, 22, 26, 31, 37, 45, 60, 80]) {
    const page = await open(phone);
    // A round whose time ran out while away goes straight to its result.
    await page.tap('#go'); await page.clock.runFor(2_200);
    for (let i = 0; i < score; i++) await tap(page, await answer(page));
    await page.goto('about:blank'); await page.clock.fastForward(130_000); await page.goto(url);
    assert.equal(await page.textContent('.result h1'), String(score)); assert.ok(await page.isVisible('#share')); assert.equal(await page.$('.found'), null, 'the score comes first');
    await page.clock.runFor(1_200); assert.equal(await page.locator('.eyes.pass').count() > 0, score > 2, 'others watch you pass');
    await page.clock.runFor(1_900); assert.equal(await page.$('.eyes.pass'), null, 'and are behind you when you stop'); assert.ok(await page.$('.eyes.own'), 'eyes in the dark'); assert.equal(await page.$('.found'), null);
    await page.clock.runFor(4_500); assert.equal(await page.$('.eyes'), null, 'the eyes have faded');
    shown.push((await page.textContent('.name')).replace(/\+\d+$/, '').trim()); assert.deepEqual(page.problems, []); await page.context().close();
  }
  assert.deepEqual(shown, ['Kangaroo', 'Emu', 'Wombat', 'Echidna', 'Platypus', 'Bilby', 'Quoll', 'Night parrot', 'Tasmanian tiger extinct', 'Drop bear mythical']);
});

await test('friends: create a group, invite, join by link, rank, and never trust a name as page code', async () => {
  const clubs = {}, scores = {}, code = 'abcdef012345';
  const reply = (fn, a) => {
    if (fn.startsWith('submit_score')) { scores[a.p_player] ??= a.p_score; return Object.values(scores).map((s) => [s, 1]); }
    if (fn === 'club_create') { clubs[code] = { name: a.p_name, m: { [a.p_player]: a.p_nick } }; return code; }
    if (fn === 'club_name') return clubs[a.p_code]?.name ?? null;
    if (fn === 'club_join') { if (!clubs[a.p_code]) return false; clubs[a.p_code].m[a.p_player] = a.p_nick; return true; }
    if (fn === 'club_mine') return Object.entries(clubs).filter(([, c]) => c.m[a.p_player]).map(([k, c]) => ({ code: k, name: c.name, members: Object.entries(c.m).map(([p, nick]) => ({ nick, you: p === a.p_player, today: scores[p] ?? null, w: null, wn: 0, m: null, mn: 0 })) }));
    return null;
  };
  const device = async (score) => {
    const page = await open(phone, { seed: `${seedWith(score ? played(1, 'daily', { day: '2026-12-30', score }) : [])};localStorage[KEY+'.testCounter']='true';window.sent=[];navigator.share=async(d)=>{sent.push(d.text)}` });
    await page.route(/supabase\.co/, (r) => r.fulfill({ json: reply(r.request().url().split('/').at(-1), r.request().postDataJSON()), headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }));
    await page.reload(); return page;
  };
  const you = await device(20);
  assert.deepEqual(await you.locator('#panel button').allTextContents(), ['Everyone', 'Country', 'Friends', 'You', 'Pace']);
  await you.tap('#panel [data-tab="2"]'); await you.fill('#nick', '<img src=x onerror=alert(1)>'.slice(0, 16)); await you.fill('#club', 'Sunday'); await you.tap('.join .second');
  await you.waitForSelector('.league'); assert.equal(await you.locator('.league img').count(), 0); await you.tap('[data-invite]');
  const link = (await you.evaluate(() => sent))[0].split('\n')[1]; assert.match(link, new RegExp(`^${url}#join-${code}-[0-9a-f]{10}$`));
  const friend = await device(30); await friend.goto('about:blank'); await friend.goto(link);
  await friend.fill('#nick', 'Tom'); await friend.tap('.main'); await friend.waitForSelector('.joining .league'); await friend.tap('.main');
  await friend.tap('#panel [data-tab="2"]'); await friend.waitForSelector('.league'); await friend.waitForTimeout(300);
  assert.match(await friend.textContent('.league li:first-child'), /1Tom30/); await fits(friend, 'friends');
  await friend.goto('about:blank'); await friend.goto(`${url}#join-ffffffffffff`); await friend.waitForFunction(() => /not found/.test(document.querySelector('h1')?.textContent)); await friend.tap('.main'); assert.ok(await friend.$('.home'));
  assert.deepEqual([...you.problems, ...friend.problems].filter((m) => !/localStorage/.test(m)), [], 'the blank page in between has no storage');
});

await test('answers: every sum, wrong tries, and the one the clock beat, still there after a reload', async () => {
  const page = await open(phone);
  await page.tap('#go'); await page.clock.runFor(2_200); const met = [];
  for (let i = 0; i < 4; i++) {
    const right = await answer(page); met.push(`${await page.textContent('#sum')} = ${right}`);
    if (i === 1) await tap(page, right.slice(0, -1) + ((+right.at(-1) + 1) % 10 || 1));
    await tap(page, right); await page.clock.runFor(900);
  }
  met.push(`${await page.textContent('#sum')} = ${await answer(page)}`);
  await page.clock.runFor(130_000);
  const check = async () => { await page.tap('#answers'); assert.deepEqual(await page.locator('.answer-list li > span:nth-child(2)').allTextContents(), met); assert.equal(await page.locator('.answer-list s').count(), 1); assert.match(await page.textContent('.answer-list li:last-child'), /Time$/); await fits(page, 'answers'); await shot(page, 'answers'); await page.tap('#back'); };
  await check(); assert.ok(await page.$('.home')); await page.reload(); await check(); assert.deepEqual(page.problems, []);
});

await test('share links: a new player is linked to whoever sent them, once, and only if they play', async () => {
  const made = (page) => page.evaluate(() => JSON.parse(localStorage[KEY + '.code']));
  const visit = async (hash, seed = '') => {
    const page = await open(phone, { seed: `localStorage[KEY+'.testCounter']='true';${seed}` }); page.told = [];
    await page.route(/supabase\.co/, (r) => { if (r.request().url().endsWith('/note_source')) page.told.push(r.request().postDataJSON()); return r.fulfill({ json: r.request().url().endsWith('/note_source') ? true : [], headers: { 'access-control-allow-origin': '*' } }); });
    await page.goto('about:blank'); await page.goto(url + hash); await page.waitForTimeout(200); return page;
  };
  const play = async (page) => { await page.tap('#go'); await page.clock.runFor(2_200); await page.waitForTimeout(200); };
  const sharer = await visit(''), code = await made(sharer), id = await sharer.evaluate(() => JSON.parse(localStorage[KEY + '.player']));
  assert.equal(code, createHash('sha256').update(id).digest('hex').slice(0, 10), 'the same code the database makes');
  await sharer.goto('about:blank'); await sharer.goto(`${url}#from-${code}`); await play(sharer); assert.equal(sharer.told.length, 0, 'your own link is not a new player');
  const friend = await visit(`#from-${code}`); assert.ok(await friend.$('.home')); assert.equal(friend.told.length, 0, 'opening it is not enough');
  await friend.goto('about:blank'); await friend.goto(`${url}#from-0123456789`); await play(friend);
  assert.deepEqual(friend.told.map((t) => [t.p_game, t.p_code]), [[GAME === 'numbat' ? 'numbat' : '120', code]], 'the first link counts');
  await friend.reload(); await friend.waitForTimeout(200); assert.equal(friend.told.length, 1, 'told once');
  const regular = await visit(`#from-${code}`, seedWith(played(3))); await play(regular); assert.equal(regular.told.length, 0, 'someone who already plays is not new');
  const group = await visit(`#join-abcdef012345-${code}`); await group.tap('.main'); await play(group); assert.deepEqual(group.told.map((t) => t.p_code), [code], 'group invites count too');
  for (const p of [sharer, friend, regular, group]) assert.deepEqual(p.problems.filter((m) => !/localStorage/.test(m)), []);
});

await test('timings: every sum of a daily round is sent once, without the player, and waits when there is no connection', async () => {
  const page = await open(phone, { seed: "localStorage[KEY+'.testCounter']='true'" }), sent = []; let online = false;
  await page.route(/supabase\.co/, (r) => {
    if (!r.request().url().endsWith('/submit_timings')) return r.fulfill({ json: [], headers: { 'access-control-allow-origin': '*' } });
    if (!online) return r.abort();
    sent.push(r.request().postDataJSON()); return r.fulfill({ json: true, headers: { 'access-control-allow-origin': '*' } });
  });
  await page.tap('#practice'); await page.clock.runFor(2_200); await tap(page, await answer(page)); await page.tap('#quit');
  await page.tap('#go'); await page.clock.runFor(2_200); const met = [];
  for (let i = 0; i < 3; i++) {
    const right = await answer(page); met.push(await page.textContent('#sum'));
    if (i === 1) await tap(page, right.slice(0, -1) + ((+right.at(-1) + 1) % 10 || 1));
    await page.clock.runFor(1_000); await tap(page, right);
  }
  met.push(await page.textContent('#sum')); await page.clock.runFor(130_000); await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage[KEY + '.unsent']).length), 1, 'kept until it can be sent');
  online = true; await page.reload(); await page.waitForTimeout(400); await page.reload(); await page.waitForTimeout(400);
  assert.equal(sent.length, 1); const [t] = sent, player = await page.evaluate(() => JSON.parse(localStorage[KEY + '.player']));
  assert.deepEqual([t.p_game, t.p_day, t.p_questions, t.p_input], [GAME === 'numbat' ? 'numbat' : '120', '2026-12-30', 2, 'touch']);
  assert.match(t.p_id, /^[0-9a-f]{32}$/); assert.ok(!JSON.stringify(t).includes(player), 'says nothing about who played');
  assert.deepEqual(t.p_sums.map(([op, a, b]) => `${a} ${op.replace('-', '−')} ${b}`), met);
  assert.deepEqual(t.p_sums.map((q) => q.slice(4)), [[0, 1], [1, 1], [0, 1], [0, 0]]);
  assert.ok(t.p_sums.every((q) => Number.isInteger(q[3]) && q[3] >= 0)); assert.equal(t.p_sums.reduce((n, q) => n + q[3], 0), 120_000, 'the times fill the round');
  assert.deepEqual(page.problems, []);
});

await test('branding: on home and results, never during play, and no made-up players anywhere', async () => {
  const page = await open(phone);
  assert.equal(await page.title(), G.title); assert.ok(await page.isVisible('.home .brand'));
  assert.equal(await page.$('#preview'), null);
  await page.tap('#go'); await page.clock.runFor(2_200);
  assert.equal(await page.$('.brand'), null); assert.ok(!(await page.textContent('main')).includes(G.title));
  await tap(page, await answer(page)); await page.clock.runFor(125_000);
  assert.ok(await page.isVisible('.result .brand')); assert.match(await page.textContent('.result'), /No scores yet/);
  await page.tap('#panel [data-tab="4"]');  assert.equal(await page.locator('.axis i').count(), 7); await fits(page, 'branded results');
  assert.doesNotMatch(await page.textContent('.result'), /Priya|Sunday|Sample|Prototype/i);
});

await test('real time: fast typing loses nothing and the clock is honest', async () => {
  const page = await open({ viewport: { width: 1280, height: 800 } }, { fake: false });
  await page.click('#practice'); await page.waitForFunction(() => /\s/.test(document.querySelector('#sum').textContent));
  const began = Date.now(); let n = 0;
  while (n < 200) { await page.keyboard.type(await answer(page)); n++; }
  assert.equal(+(await page.textContent('#score')), n);
  await page.waitForSelector('.result', { timeout: 135_000 });
  const took = Date.now() - began;
  await page.waitForFunction(() => !document.querySelector('.revealing'));
  assert.equal(await page.textContent('.result h1'), String(n));
  assert.ok(took > 120_000 && took < 122_500, `round took ${took} ms`);
  console.log(`    ${n} answers typed by machine, none lost. Round lasted ${((took - 900) / 1000).toFixed(1)} s`);
});
await browser.close(); server.close();
