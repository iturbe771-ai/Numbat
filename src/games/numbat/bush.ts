// The bush by moonlight: drawing, torch and the walk after a round.
import { ART } from './animals.gen.ts';
import { ROUND_MS } from '../../engine/game.ts';
import { LEVELS, levelOf } from '../../engine/levels.ts';
const SECONDS = ROUND_MS / 1000;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** One for each of LEVELS. w and the eye position describe the drawing. */
export const TIERS = [
  { id: 'kangaroo', name: 'Kangaroo', w: 178, ex: .14, ey: .24, note: '' }, { id: 'emu', name: 'Emu', w: 152, ex: .2, ey: .09, note: '' },
  { id: 'wombat', name: 'Wombat', w: 222, ex: .13, ey: .46, note: '' }, { id: 'echidna', name: 'Echidna', w: 236, ex: .25, ey: .72, note: '' },
  { id: 'platypus', name: 'Platypus', w: 262, ex: .28, ey: .34, note: '' }, { id: 'bilby', name: 'Bilby', w: 232, ex: .19, ey: .58, note: '' },
  { id: 'quoll', name: 'Quoll', w: 268, ex: .126, ey: .375, note: '' }, { id: 'parrot', name: 'Night parrot', w: 226, ex: .18, ey: .2, note: '' },
  { id: 'tiger', name: 'Tasmanian tiger', w: 288, ex: .15, ey: .22, note: 'extinct' }, { id: 'bear', name: 'Drop bear', w: 288, ex: .35, ey: .53, note: 'mythical' },
].map((t, i) => ({ ...t, from: LEVELS[i]! }));
export const tierOf = levelOf;
export interface Palette { dusk: Rgb[]; near: Rgb; base: string; soil: string; soft?: true }
export const eyes = (x: number, y: number, size: number, extra = '') =>
  `<span class="eyes ${extra}" data-x="${x}" data-y="${y}" style="left:${x * 100}%;top:${y * 100}%;--s:${size}px;animation-delay:-${(x * 7 + y * 5) % 6}s"><i></i><i></i></span>`;

/** Where the drop bear's red eyes may show on the home screen: in the treetops, clear of the name, the settings and the moon. */
export const PERCHES: readonly (readonly [number, number])[] = [[.09, .33], [.34, .3], [.72, .4], [.9, .38]];
/** A torch over a dark scene. It follows a finger, a mouse or its own slow drift. */
export function torch(scene: HTMLElement, radius: number, onMove?: (x: number, y: number, r: number) => void, drift = true) {
  let x = scene.clientWidth * .3, y = scene.clientHeight * .75, tx = x, ty = y, r = radius, tr = radius, held = false, locked = false, frame = 0, pull = .07, pace = .07, idleFrom = performance.now() - 4e3;
  const aim = (e: PointerEvent) => { if (locked) return; const b = scene.getBoundingClientRect(); tx = e.clientX - b.left; ty = e.clientY - b.top - (e.pointerType === 'touch' ? 34 : 0); held = true; };
  const down = (e: PointerEvent) => { aim(e); try { scene.setPointerCapture(e.pointerId); } catch { /* already released */ } };
  const move = (e: PointerEvent) => { if (e.pointerType === 'mouse' || e.buttons) aim(e); };
  const up = () => { held = false; idleFrom = performance.now(); };
  scene.addEventListener('pointerdown', down); scene.addEventListener('pointermove', move);
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) scene.addEventListener(n, up);
  const step = (now: number) => {
    const w = scene.clientWidth, h = scene.clientHeight;
    if (drift && !held && !locked && !calm && now - idleFrom > 2500) { tx = w * (.5 + .36 * Math.sin(now / 2300)); ty = h * (.55 + .27 * Math.sin(now / 1500 + 1)); }
    pull += (pace - pull) * .06; const k = calm ? 1 : held ? .34 : pull; x += (tx - x) * k; y += (ty - y) * k; r += (tr - r) * (calm ? 1 : .1);
    scene.style.setProperty('--x', `${x}px`); scene.style.setProperty('--y', `${y}px`); scene.style.setProperty('--r', `${r}px`);
    for (const p of scene.querySelectorAll<HTMLElement>('.eyes:not(.own,.pass)')) { // the found animal's eyes are drawn by the journey
      const px = +p.dataset.x! * w, py = +p.dataset.y! * h, box = p.dataset.box?.split(',').map(Number), glow = r * 1.25;
      // How far the edge of the light is from the animal, or from the eyes when they belong to nothing drawn.
      const away = 8 + (box ? Math.hypot(Math.max(box[0]! - x, 0, x - box[2]!), Math.max(box[1]! - y, 0, y - box[3]!)) : Math.hypot(px - x, py - y)) - glow, near = away < 10;
      p.style.opacity = near ? '0' : String(Math.min(1, (away - 10) / 14) * Math.max(0, 1 - Math.max(0, away - 50) / 60)); // fades out as the light arrives, and with distance
      // The red pair never lets the torch land on it.
      if (near && p.classList.contains('shy') && !p.dataset.moved) { p.dataset.moved = '1'; window.setTimeout(() => { const far = PERCHES.filter(([a, b]) => Math.hypot(a * w - x, b * h - y) > glow + 24), [a, b] = far[Math.floor(Math.random() * far.length)] ?? PERCHES[0]!;
        p.dataset.x = `${a}`; p.dataset.y = `${b}`; p.style.left = `${a * 100}%`; p.style.top = `${b * 100}%`; delete p.dataset.moved; }, 900); }
    }
    onMove?.(x, y, r); frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return { held: () => held, /** How closely the light keeps up with its target. */ pace(to: number, from?: number) { pace = to; if (from) pull = from; }, aim(ax: number, ay: number, ar: number, free = false, wander = free) { locked = !free; drift = wander; held = false; idleFrom = performance.now() - 1200; tx = ax; ty = ay; tr = ar; }, lock(ax: number, ay: number, ar: number) { locked = true; tx = ax; ty = ay; tr = ar; }, stop: () => cancelAnimationFrame(frame) };
}
/** You walk into the bush a few paces for each right answer. The same pace of play reaches the same place at any length. */
const PACES = 90 / SECONDS, SEEN = 24;
type Rgb = readonly [number, number, number];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: Rgb, o = 1) => `rgb(${c[0] | 0} ${c[1] | 0} ${c[2] | 0} / ${o})`;
let grain = 7; const rnd = () => ((grain = (grain * 16807) % 2147483647) / 2147483647);

// --- Plants. 1 unit is eye height, the foot is at 0,0 and up is negative.
const blob = (x: number, y: number, r: number) => { let d = ''; const n = 9; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, k = r * (i % n ? .82 + rnd() * .34 : 1), X = x + Math.cos(a) * k * 1.25, Y = y + Math.sin(a) * k * .8; d += i ? `Q${x + Math.cos(a - .35) * k * 1.6} ${y + Math.sin(a - .35) * k * 1.02} ${X} ${Y}` : `M${X} ${Y}`; } return d + 'z'; };
const limb = (x1: number, y1: number, x2: number, y2: number, w1: number, w2: number) => { const mx = (x1 + x2) / 2 + (y2 - y1) * .08, my = (y1 + y2) / 2; return `M${x1 - w1} ${y1}Q${mx - w1} ${my} ${x2 - w2} ${y2}L${x2 + w2} ${y2}Q${mx + w1} ${my} ${x1 + w1} ${y1}z`; };
const gum = (h: number) => { const lean = (rnd() - .5) * .9, w = .13 + h * .012; let d = limb(0, .08, lean, -h, w, .05);
  for (let i = 0; i < 4; i++) { const t = .5 + i * .13, side = i % 2 ? 1 : -1, x = lean * t, y = -h * t, X = x + side * (.7 + rnd() * .8), Y = y - .6 - rnd() * .5; d += limb(x, y, X, Y, .06, .025) + blob(X, Y - .15, .48 + rnd() * .3); }
  return d + blob(lean, -h - .1, .75 + rnd() * .3); };
const dead = (h: number) => { const lean = (rnd() - .5); let d = limb(0, .08, lean, -h, .16, .03); for (let i = 0; i < 5; i++) { const t = .35 + i * .13, side = i % 2 ? 1 : -1, x = lean * t, y = -h * t, X = x + side * (.6 + rnd() * .7), Y = y - .5 - rnd() * .6; d += limb(x, y, X, Y, .055, .015) + limb((x + X) / 2, (y + Y) / 2, X + side * .1, Y - .7, .03, .01); } return d; };
const tuft = (h: number, n: number, spread: number) => { let d = ''; for (let i = 0; i < n; i++) { const t = i / (n - 1) * 2 - 1, X = t * spread, Y = -h * (1.05 - Math.abs(t) * .5) * (.8 + rnd() * .35); d += `M${t * .12 - .03} .05Q${X * .35} ${Y * .8} ${X} ${Y}Q${X * .3 + .05} ${Y * .5} ${t * .12 + .04} .05z`; } return d; };
const bush = () => blob(0, -.32, .5) + blob(-.45, -.2, .32) + blob(.48, -.22, .34);
const rock = () => `M-.7 .06Q-.72 -.4 -.3 -.52Q.05 -.75 .38 -.45Q.75 -.35 .74 .06z`;
const mound = () => `M-.3 .06Q-.24 -.8 -.05 -1.25Q.08 -1.4 .14 -1.1Q.3 -.6 .36 .06z`;
const post = () => 'M-.06 .05V-.9L.02 -.96L.07 -.88V.05z';
const many = (n: number, make: () => string) => Array.from({ length: n }, () => new Path2D(make()));
const P = { gum: many(6, () => gum(3.6 + rnd() * 1.6)), tall: many(5, () => gum(6 + rnd() * 2)), dead: many(4, () => dead(3 + rnd() * 1.4)), grass: many(4, () => tuft(.5, 9, .4)), fern: many(4, () => tuft(.75, 13, .85)), spin: many(3, () => tuft(.5, 21, .62)), bush: many(4, bush), rock: many(2, rock), mound: many(3, mound), post: many(1, post) };
/** What grows where, by right answers. It gets taller and closer the further in you go. */
const COUNTRY: { to: number; big: (keyof typeof P)[]; low: (keyof typeof P)[]; thick: number }[] = [
  { to: 4, big: ['gum'], low: ['grass', 'post', 'grass', 'bush'], thick: .3 }, { to: 8, big: ['gum', 'gum', 'dead'], low: ['bush', 'grass', 'grass'], thick: .5 },
  { to: 10, big: ['gum', 'mound'], low: ['mound', 'grass', 'mound'], thick: .5 }, { to: 14, big: ['gum'], low: ['fern', 'fern', 'bush'], thick: .7 },
  { to: 18, big: ['gum', 'tall', 'dead'], low: ['spin', 'rock', 'spin'], thick: .7 }, { to: 23, big: ['dead', 'dead', 'tall'], low: ['rock', 'fern', 'spin'], thick: .85 },
  { to: 99, big: ['tall'], low: ['fern', 'bush', 'fern'], thick: 1 },
];
interface Thing { x: number; z: number; k: number; path: Path2D; tone: string }
const things: Thing[] = [];
for (let z = 2.4; z < 150; z += .55) for (const side of [-1, 1]) {
  const land = COUNTRY.find((c) => z / 3 < c.to)!, pick = (names: (keyof typeof P)[]) => { const tone = names[Math.floor(rnd() * names.length)]!, set = P[tone]; return { tone, path: set[Math.floor(rnd() * set.length)]! }; };
  if (rnd() < land.thick * .8) things.push({ x: side * (1.75 + rnd() ** 1.3 * 7), z: z + rnd() * .5, k: .85 + rnd() * .35, ...pick(land.big) });
  if (rnd() < .75) things.push({ x: side * (1 + rnd() ** 1.5 * 5), z: z + rnd() * .5, k: .7 + rnd() * .6, ...pick(land.low) });
}
things.sort((a, b) => b.z - a.z);
export const bend = (z: number) => Math.sin(z * .21) * 1.1 + Math.sin(z * .083) * 1.4;
/** Moonlight: silver-blue dark, and a soft torch that shows the bush in its own colours. */
export const MOON: Palette = { dusk: [[92, 116, 134], [86, 110, 130], [78, 102, 124], [70, 94, 118], [62, 86, 112]], near: [13, 21, 28], base: '#1B2A38', soil: '#0F1A22', soft: true };
/** Near colours in torchlight: bark, leaf, stone, earth. */
const TONES: Record<string, Rgb> = { gum: [104, 98, 82], tall: [112, 106, 90], dead: [122, 112, 96], grass: [122, 124, 74], fern: [84, 106, 70], spin: [140, 134, 86], bush: [82, 98, 70], rock: [118, 112, 104], mound: [146, 100, 68], post: [110, 98, 82] };
/** Animals are only ever drawn inside the torch's circle, so nothing can show in the dark. */
const PIC = Object.fromEntries(Object.entries(ART).map(([id, svg]) => { const [, , w, h] = svg.match(/viewBox="([^"]+)"/)![1]!.split(' ').map(Number) as [number, number, number, number], img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace(/<svg [^>]*?viewBox/, `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${Math.round(900 * h / w)}" viewBox`)); return [id, { img, tall: h / w }]; }));
/** Height for each unit of width. */
export const tallOf = (id: string): number => PIC[id]!.tall;
/** x is the middle, y the feet, w the width. */
export interface Beast { away?: boolean; home?: number; id: string; x: number; y: number; w: number; ground?: number }
export interface Mark { name: string; at: number; kind: string; side: number }

/** Draws the bush from where you stand. In the torch's circle the same bush is drawn again, lit. */
export function bushView(scene: HTMLElement, marks: Mark[] = [], pal: Palette = MOON, glow = 1, spread = PACES, near0 = 2.7, front = false) {
  const cv = document.createElement('canvas'); scene.prepend(cv);
  let g = cv.getContext('2d')!, sheet: HTMLCanvasElement | undefined;
  const dpr = Math.min(2, devicePixelRatio || 1), W = scene.clientWidth, H = scene.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const level = H * .45; let horizon = level; const f = Math.max(W * .82, H * .8);
  const pass = (c: number, time: number, light: { x: number; y: number; r: number } | null) => {
    const n = c / 3, i = Math.min(pal.dusk.length - 1.001, n / 6), dusk = mix(pal.dusk[Math.floor(i)]!, pal.dusk[Math.floor(i) + 1]!, i % 1).map((v) => Math.min(255, v * glow)) as unknown as Rgb;
    const soft = !!pal.soft, back: Rgb = light ? (soft ? [206, 208, 186] : [255, 240, 194]) : dusk, near: Rgb = light ? [92, 60, 18] : pal.near;
    if (soft) {
      const s = g.createLinearGradient(0, 0, 0, horizon); s.addColorStop(0, light ? '#7F8F92' : pal.base); s.addColorStop(1, light ? '#CDD2BE' : css(dusk)); g.fillStyle = s; g.fillRect(0, 0, W, horizon + 1);
      if (!light && !scene.classList.contains('far')) moon(); // never behind the sum
    } else if (light) { const b = g.createRadialGradient(light.x, light.y, 0, light.x, light.y, light.r); b.addColorStop(0, '#FFF6D6'); b.addColorStop(.6, '#FFE9A8'); b.addColorStop(1, '#F0C158'); g.fillStyle = b; g.fillRect(light.x - light.r, light.y - light.r, light.r * 2, light.r * 2); }
    else { const b = g.createLinearGradient(0, 0, 0, horizon); b.addColorStop(0, pal.base); b.addColorStop(1, css(dusk, .85)); g.fillStyle = pal.base; g.fillRect(0, 0, W, H); g.fillStyle = b; g.fillRect(0, 0, W, horizon + 1); }
    const soil = g.createLinearGradient(0, horizon, 0, H); soil.addColorStop(0, light ? (soft ? '#B9B48E' : '#EFCB74') : css(mix(dusk, pal.near, .35))); soil.addColorStop(light ? 1 : .55, light ? (soft ? '#77704E' : '#9A6C22') : pal.soil); g.fillStyle = soil; g.fillRect(0, horizon, W, H - horizon);
    const at = (z: number) => W / 2 + (bend(z) - bend(c)) * f / (z - c);
    g.beginPath(); const L: [number, number][] = [], R: [number, number][] = [];
    for (let d = .8; d < 40; d *= 1.16) { const y = horizon + f / d, x = at(c + d), w = .62 * f / d; L.push([x - w, y]); R.push([x + w, y]); }
    [...L, ...R.reverse()].forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.fillStyle = soft ? (light ? 'rgb(214 194 150 / .85)' : 'rgb(150 176 192 / .26)') : light ? 'rgb(255 236 178 / .75)' : css(mix(dusk, [0, 0, 0], .3), .5); g.fill();
    const m = (scene.classList.contains('hidefires') ? [] : marks).map((k) => ({ ...k, z: k.at * spread + near0 })).filter((k) => k.z - c > 1.2 && k.z - c < SEEN + 14).sort((a, b) => b.z - a.z);
    const flag = (k: typeof m[number]) => {
      const d = k.z - c, s = f / d, x = at(k.z) + k.side * s, y = horizon + s, o = Math.min(1, (SEEN + 14 - d) / 6);
      g.globalAlpha = o;
      if (k.kind === 'fire') { const fl = 1 + Math.sin(time / 90 + k.at) * .1; if (!light) { const b = g.createRadialGradient(x, y - s * .15, 0, x, y - s * .15, s * 1.5 + 10); b.addColorStop(0, 'rgb(255 140 40 / .6)'); b.addColorStop(1, 'rgb(255 120 30 / 0)'); g.fillStyle = b; g.fillRect(x - s * 2 - 10, y - s * 2 - 10, s * 4 + 20, s * 3 + 20); }
        const e = Math.max(s * .34, 5) * fl; for (const [q, col] of [[1, '#F0561D'], [.68, '#FFB000'], [.36, '#FFF3C4']] as const) { g.fillStyle = col; g.beginPath(); g.moveTo(x - e * .5 * q, y); g.quadraticCurveTo(x - e * .55 * q, y - e * .6 * q, x, y - e * 1.5 * q); g.quadraticCurveTo(x + e * .55 * q, y - e * .6 * q, x + e * .5 * q, y); g.fill(); } }
      else { g.fillStyle = '#4FE8BE'; g.fillRect(x - Math.max(1.2, s * .035), y - s * (.95), Math.max(2.4, s * .07), s * (.95)); }
      if (d > 15) { g.globalAlpha = 1; return; }
      const size = Math.min(19, Math.max(12, s * .2)); g.font = `800 ${size}px Archivo, sans-serif`; g.textAlign = 'center'; const ty = Math.max(size, y - Math.max(s * (k.kind === 'fire' ? .62 : 1.03), 18)); g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = 'rgb(0 0 0 / .8)'; g.strokeText(k.name, x, ty); g.fillStyle = k.kind === 'you' ? '#4FE8BE' : '#FFF3CF'; g.fillText(k.name, x, ty); g.globalAlpha = 1;
    };
    let q = 0;
    for (const o of things) {
      const d = o.z - c; if (d > SEEN) continue; if (d < .75) break;
      while (!front && q < m.length && m[q]!.z > o.z) flag(m[q++]!);
      const s = f / d * o.k, x = at(o.z) + o.x * f / d; if (x < -s * 2.4 || x > W + s * 2.4) continue;
      if (light && Math.abs(x - light.x) > light.r + s * 2.4) continue;
      const t = Math.min(1, d / SEEN); g.fillStyle = css(mix(soft && light ? TONES[o.tone]! : near, back, light ? t ** .62 * .93 : t ** .8 * .8), Math.min(1, (SEEN - d) / 4));
      g.save(); g.translate(x, horizon + f / d); g.scale(s, s); g.fill(o.path); g.restore();
    }
    while (q < m.length) flag(m[q++]!);
  };
  function moon(): void {
    const x = W * .6, y = H > 200 ? Math.max(84, H * .22) : H * .2, r = Math.min(17, H * .06 + 4), m = g.createRadialGradient(x, y, r, x, y, r * 8); m.addColorStop(0, 'rgb(222 234 240 / .42)'); m.addColorStop(.35, 'rgb(190 210 222 / .14)'); m.addColorStop(1, 'rgb(190 210 222 / 0)');
    g.fillStyle = m; g.fillRect(x - r * 8, y - r * 8, r * 16, r * 16); g.fillStyle = '#EEF3F0'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = 'rgb(196 208 208 / .55)'; for (const [a, c, k] of [[-.3, -.2, .28], [.3, .25, .2], [.1, -.45, .13]] as const) { g.beginPath(); g.arc(x + a * r, y + c * r, k * r, 0, 7); g.fill(); }
    g.fillStyle = 'rgb(226 236 240 / .55)'; for (let i = 0; i < 16; i++) g.fillRect((i * 97 + 31) % W, (i * 53 + 9) % (horizon * .55), 1.4, 1.4);
  }
  /** Where each animal lives. Drawn by moonlight too, so you can guess where to look, but the animal itself is only ever drawn in the light. */
  function place(b: Beast, lit: boolean, front: boolean): void {
    const { x, y, w } = b, shade = (c: Rgb, k: number) => css([c[0] * k, c[1] * k, c[2] * k]), ink = (tone: string, k = 1) => (lit ? shade(TONES[tone]!, k) : shade(pal.near, front ? 1 : 1.5));
    const put = (kind: keyof typeof P, i: number, px: number, py: number, s: number, k = 1) => { g.fillStyle = ink(kind, k); g.save(); g.translate(px, py); g.scale(s, s); g.fill(P[kind][i % P[kind].length]!); g.restore(); };
    if (b.id === 'perch') { // the gum it sits in: from the ground up and out of the top of the picture
      if (front) return;
      const top = -20, foot = Math.max(b.ground ?? H + 40, y), tx = x + w * .3, tw = w * .11; g.fillStyle = ink('gum'); g.beginPath(); g.moveTo(tx - tw, top); g.quadraticCurveTo(tx - tw * 1.05, (top + foot) / 2, tx - tw * 1.7, foot); g.lineTo(tx + tw * 1.8, foot); g.quadraticCurveTo(tx + tw * 1.1, (top + foot) / 2, tx + tw, top); g.fill();
      g.beginPath(); g.moveTo(tx, y - w * .1); g.quadraticCurveTo(x - w * .1, y - w * .05, x - w * .85, y - w * .16); g.quadraticCurveTo(x - w * .1, y + w * .09, tx, y + w * .07); g.fill();
      g.beginPath(); g.moveTo(tx, y - w * 1.02); g.quadraticCurveTo(tx + w * .4, y - w * 1.15, tx + w * .7, y - w * 1.6); g.quadraticCurveTo(tx + w * .35, y - w * 1.02, tx, y - w * .86); g.fill(); return;
    }
    if (b.id === 'platypus') { // a pool in the creek
      if (!front) { g.fillStyle = lit ? '#7E9A97' : 'rgb(120 150 170 / .5)'; g.beginPath(); g.ellipse(x + w * .05, y + w * .02, w * .92, w * .15, 0, 0, 7); g.fill(); put('fern', 1, x + w * .72, y - w * .03, w * .3); put('grass', 0, x - w * .78, y, w * .42); }
      else { g.strokeStyle = lit ? 'rgb(232 240 226 / .8)' : 'rgb(190 212 224 / .5)'; g.lineWidth = Math.max(1, w * .012); for (const [a, c, k] of [[-.12, .035, .42], [.2, .075, .3], [-.45, .09, .16]] as const) { g.beginPath(); g.ellipse(x + a * w, y + c * w, k * w, w * .018, 0, 0, Math.PI); g.stroke(); } }
      return;
    }
    if (b.id === 'wombat') { // its burrow
      if (!front) { g.fillStyle = ink('mound'); g.beginPath(); g.ellipse(x + w * .52, y + w * .02, w * .5, w * .46, 0, Math.PI, 0); g.fill(); g.fillStyle = lit ? '#3A2A1E' : '#080D12'; g.beginPath(); g.ellipse(x + w * .5, y + w * .02, w * .27, w * .29, 0, Math.PI, 0); g.fill(); }
      else { put('grass', 1, x - w * .42, y + w * .05, w * .3); put('grass', 2, x + w * .1, y + w * .06, w * .24); }
      return;
    }
    if (b.id === 'echidna') { if (!front) { put('mound', 0, x + w * .5, y, w * .5); put('mound', 1, x - w * .62, y - w * .02, w * .32, 1.05); } else { put('grass', 0, x + w * .34, y + w * .05, w * .3); put('grass', 3, x - w * .3, y + w * .05, w * .2); } return; }
    if (b.id === 'parrot') { if (!front) { put('spin', 0, x + w * .5, y + w * .02, w * .66); put('spin', 1, x - w * .62, y, w * .5, 1.08); } else { put('spin', 2, x - w * .2, y + w * .09, w * .26, .85); put('spin', 1, x + w * .3, y + w * .1, w * .32, .85); } return; }
    if (b.id === 'bilby') { // its burrow, in spinifex country
      if (!front) { put('spin', 0, x - w * .62, y, w * .42); g.fillStyle = ink('mound'); g.beginPath(); g.ellipse(x + w * .5, y + w * .02, w * .36, w * .26, 0, Math.PI, 0); g.fill(); g.fillStyle = lit ? '#3A2A1E' : '#080D12'; g.beginPath(); g.ellipse(x + w * .52, y + w * .02, w * .17, w * .15, 0, Math.PI, 0); g.fill(); }
      else { put('spin', 1, x + w * .36, y + w * .07, w * .24, .85); put('grass', 3, x - w * .3, y + w * .06, w * .2); }
      return;
    }
    if (b.id === 'quoll') { if (!front) { put('rock', 1, x + w * .46, y, w * .4); put('fern', 1, x - w * .54, y, w * .3); } else { put('grass', 2, x + w * .34, y + w * .05, w * .22); put('fern', 3, x - w * .36, y + w * .06, w * .16, .85); } return; }
    if (b.id === 'tiger') { if (!front) { put('rock', 0, x + w * .5, y, w * .3); put('fern', 2, x - w * .56, y, w * .3); } else { put('fern', 0, x + w * .4, y + w * .06, w * .2, .85); put('grass', 1, x - w * .2, y + w * .05, w * .2); } return; }
    if (front) { put('grass', 0, x - w * .25, y + w * .06, w * .32); put('grass', 2, x + w * .3, y + w * .07, w * .36); } // kangaroo and emu: open grass
  }
  return { W, H, horizon: level, bob(by: number) { horizon = level + by; }, draw(c: number, time: number, light?: { x: number; y: number; r: number }, beasts: Beast[] = []) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); pass(c, time, null);
    if (!light) return;
    if (pal.soft) { // the lit bush is drawn apart, then feathered into the dark
      for (const b of beasts) { g.globalAlpha = b.home ?? 1; place(b, false, false); place(b, false, true); g.globalAlpha = 1; }
      const other = (sheet ??= Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height })), main = g; g = other.getContext('2d')!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); const wide = { ...light, r: light.r * 1.25 };
      g.save(); g.beginPath(); g.arc(wide.x, wide.y, wide.r, 0, 7); g.clip(); pass(c, time, wide);
      for (const b of beasts) { const k = PIC[`${b.id}-soft`]!; g.globalAlpha = b.home ?? 1; place(b, true, false); if (!b.away && k.img.complete && k.img.naturalWidth) g.drawImage(k.img, b.x - b.w / 2, b.y - b.w * k.tall, b.w, b.w * k.tall); place(b, true, true); g.globalAlpha = 1; }
      g.restore(); const fall = g.createRadialGradient(wide.x, wide.y, 0, wide.x, wide.y, wide.r); fall.addColorStop(0, 'rgb(255 240 206 / .22)'); fall.addColorStop(.55, 'rgb(255 226 170 / .1)'); fall.addColorStop(1, 'rgb(40 34 24 / .4)'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = fall; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'destination-in'; const edge = g.createRadialGradient(wide.x, wide.y, 0, wide.x, wide.y, wide.r); edge.addColorStop(0, '#000'); edge.addColorStop(.62, 'rgb(0 0 0 / .97)'); edge.addColorStop(.82, 'rgb(0 0 0 / .55)'); edge.addColorStop(1, 'rgb(0 0 0 / 0)'); g.fillStyle = edge; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
      g = main; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(other, 0, 0); return;
    }
    const halo = g.createRadialGradient(light.x, light.y, light.r * .9, light.x, light.y, light.r * 1.7); halo.addColorStop(0, 'rgb(255 183 60 / .34)'); halo.addColorStop(1, 'rgb(255 183 60 / 0)'); g.fillStyle = halo; g.fillRect(0, 0, W, H);
    g.save(); g.beginPath(); g.arc(light.x, light.y, light.r, 0, 7); g.clip(); pass(c, time, light);
    for (const b of beasts) { const k = PIC[b.id]!; if (k.img.complete && k.img.naturalWidth) g.drawImage(k.img, b.x - b.w / 2, b.y - b.w * k.tall, b.w, b.w * k.tall); }
    g.restore();
  } };
}


export interface Journey { search: boolean; ms: number; pal: Palette; light: number; onFound?: () => void }
/** The walk after a round. It never blocks anything: the score and buttons are already on screen. A tap skips it. */
export function journey(scene: HTMLElement, score: number, friends: Mark[], { search, ms, pal, light: size, onFound }: Journey): () => void {
  const t = TIERS[tierOf(score)]!, bear = t.id === 'bear', view = bushView(scene, friends, pal, search ? 1 : 1.25), { W, H, horizon } = view, soft = !!pal.soft, art = soft && bear ? 'perch' : t.id, tall = PIC[art]!.tall;
  const floor = horizon + H * (search ? .2 : .3), lamp = Math.min(W * .42, size, (floor - 2) / 1.55), size0 = soft && bear ? 158 : t.w, small = size0 / 288 * (soft ? 126 : 112), big = size0 / 288 * (soft ? (bear ? 1.75 : 1.5) : 1.55) * lamp;
  const endX = search ? W / 2 : W * .66;
  const off = search ? { x: soft ? W / 2 + (Math.random() < .5 ? -1 : 1) * W * (.22 + Math.random() * .07) : W * (.18 + Math.random() * .64), y: soft && bear ? 14 + small * tall : bear ? 34 + small * tall : horizon + H * (.09 + Math.random() * .1) } : { x: endX, y: bear ? -10 : floor + 4 };
  const near = { x: endX, y: soft && bear ? floor - lamp * .5 + big * tall / 2 : bear ? floor - lamp * .55 + big * tall / 2 : floor + 4 };
  let stage: 'walk' | 'search' | 'found' = 'walk', close = 0, wait = 0, began = 0, deep = 0; const born = performance.now(), time = calm ? 0 : ms;
  const beast = (): Beast => { const k = close * close * (3 - 2 * close), w = search ? small + (big - small) * k : big; return { id: art, ground: horizon + H * .14 + H * .5 * k, x: off.x + (near.x - off.x) * k, y: off.y + (near.y - off.y) * (bear && !soft ? close ** 3 : k), w, away: !here, home: homely }; };
  // Moonlit version: the light glides onto the animal, its eyes fade as the beam crosses them, and only then do you step closer.
  // One unbroken curve: from the path where you stop, up through the trees on the empty side, back down and round onto the animal.
  // Until the last bend it is held clear of the animal, so only the eyes shine.
  const LOOK = 2900, LAST = 6 / 7, beam = Math.min(46, H * .17), stopR = Math.min(W * .22, H * .3), stopY = horizon + H * .2, m = off.x < W / 2 ? 1 : -1, tilt = () => (Math.random() - .5) * .07; let swept = 0, here = false, homely = 0;
  const body = { x: off.x, y: off.y - small * tall / 2, w: small / 2 + beam * 1.25 + 14, h: small * tall / 2 + beam * 1.25 + 12 };
  const way = ([[0, 0], [.15, .8], [.38, .6], [.3, .24], [.04, .17], [.12, .6], [-.14, .92]] as const).map(([px, py], i) => (i ? { x: W / 2 + m * W * (px + tilt()), y: H * (py + tilt() * .6) } : { x: W / 2, y: stopY }));
  way.push({ x: body.x, y: body.y });
  const smooth = (v: number) => { const c = Math.max(0, Math.min(1, v)); return c * c * (3 - 2 * c); };
  // On the walk the torch swings gently with each stride. It is already moving the right way when you stop, so the look round carries on from it.
  const SWAY = W * .11, stride = (k: number) => { const s = smooth((k - .3) / .7), turn = 2 * Math.PI * (k - 1) * 1.15; return { x: W / 2 + m * SWAY * Math.sin(turn), y: horizon + H * .06 + (stopY - horizon - H * .06) * s + H * .035 * Math.sin(turn * 2), r: wideR + (stopR - wideR) * s }; };
  const wideR = Math.min(W * .25, H * .36);
  // Others watch you go by: pairs of eyes in the dark beside the torch, low in the grass or up in the trees. The deeper you walk, the more you pass.
  // Each moves with the bush but never too fast to notice, and all are behind you before you stop. Red is kept for the drop bear.
  const LIFT = [.55, -.75, .2, -1.35, .75, -.35, -1], GLINT = ['#F3DFA6', '#CFE8B8', '#F6EBD0', '#F0C98A'];
  const many = !search || !time || score < 3 ? 0 : Math.max(2, Math.min(7, 2 + Math.round(score / 11)));
  const passers = Array.from({ length: many }, (_, i) => {
    const gone = .34 + .62 * (i + Math.random() * .4) / Math.max(1, many - .6), pace = 2 * (1 - Math.min(.9, gone - .1)) * score * PACES / time; // paces each millisecond
    const pair = document.createElement('span'); pair.className = 'eyes pass'; pair.innerHTML = '<i></i><i></i>'; pair.style.opacity = '0'; pair.style.setProperty('--glint', GLINT[i % GLINT.length]!); scene.append(pair);
    return { pair, gone: Math.min(.96, gone) * time, lasts: Math.max(700, Math.min(1300, 7 / pace)), side: (i % 2 ? 1 : -1) * m, lift: LIFT[(i + Math.floor(Math.random() * 2)) % LIFT.length]!, blink: .35 + Math.random() * .3 };
  });
  const pass = (t: number, x: number, y: number, r: number) => {
    for (const p of passers) {
      const u = 1 - (p.gone - t) / p.lasts; if (u >= 1) { p.pair.remove(); continue; } if (u <= 0) continue;
      const near = 2.05 ** (u - 1), ex = W / 2 + p.side * (W / 2 + 12) * near, ey = Math.max(14, Math.min(H - 24, horizon + p.lift * H * .3 * near)), clear = (Math.hypot(ex - x, ey - y) - r * 1.02) / (r * .3);
      p.pair.style.left = `${ex}px`; p.pair.style.top = `${ey}px`; p.pair.style.setProperty('--s', `${2.5 + 5 * near * near}px`);
      p.pair.style.opacity = String(Math.abs(u - p.blink) < .035 ? 0 : Math.max(0, Math.min(1, clear, u * 5)));
    }
  };
  // The first bend starts at the speed and direction of the last stride.
  const lead = () => { const v = LOOK / 7 / time, a = stride(1), b = stride(.98), c = way[1]!; return { x: c.x - 2 * (a.x - b.x) / .02 * v, y: c.y - 2 * (a.y - b.y) / .02 * v }; };
  const look = (t: number) => {
    const at = Math.min(6.999, t * 7), i = Math.floor(at), f = at - i, q = (n: number) => (n < 0 ? lead() : way[Math.min(7, n)]!), a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2);
    const bend = (o: number, n: number, e: number, l: number) => .5 * (2 * n + (e - o) * f + (2 * o - 5 * n + 4 * e - l) * f * f + (3 * n - o - 3 * e + l) * f ** 3);
    let x = bend(a.x, b.x, c.x, d.x), y = bend(a.y, b.y, c.y, d.y); const dx = (x - body.x) / body.w, dy = (y - body.y) / body.h, inside = Math.hypot(dx, dy) || 1e-3, hold = 1 - smooth((t - LAST) * 14);
    if (inside < 1) { x += (dx / inside - dx) * body.w * hold; y += (dy / inside - dy) * body.h * hold; }
    return { x, y, r: beam + (stopR - beam) * (1 - smooth(t * 3.2)) };
  };
  let landed = 0, glow = 0; const eyeAt = { x: (art === 'perch' ? .33 : t.ex) - .5, y: 1 - (art === 'perch' ? .29 : t.ey) };
  const land = () => { landed = performance.now(); scene.classList.add('found'); if (search) scene.classList.add('hidefires'); onFound?.(); };
  const follow = (x: number, y: number, r: number) => {
    const b = beast(), k = close * close * (3 - 2 * close), midY = b.y - b.w * tall / 2;
    if (stage === 'found' && swept && !landed) {
      const t = (performance.now() - swept) / LOOK, l = look(Math.min(1, t)), snug = Math.min(lamp, Math.max(56, b.w * .68)); light.aim(l.x, l.y, beam + (snug - beam) * smooth((t - LAST) * 7));
      if (t >= 1 && Math.hypot(x - b.x, y - midY) < 12) { light.pace(.075); land(); }
    } else if (stage === 'found') {
      const snug = Math.min(lamp, Math.max(56, b.w * .68));
      light.aim(b.x + (endX - b.x) * k, midY + (floor - lamp * .55 - midY) * k, snug + (lamp - snug) * k);
      if (!landed && (calm || Math.hypot(x - b.x, y - midY) < 10)) land();
    }
    if (!here && Math.hypot(Math.max(0, Math.abs(x - b.x) - b.w / 2), Math.max(0, Math.abs(y - midY) - b.w * tall / 2)) > r * 1.25) here = true;
    const pair = scene.querySelector<HTMLElement>('.eyes.own'); if (!pair) return;
    const ex = b.x + eyeAt.x * b.w, ey = b.y - b.w * tall * eyeAt.y, u = Math.max(0, Math.min(1, ((Math.hypot(ex - x, ey - y) - r) / r + .28) / .56)), shine = here ? u * u * (3 - 2 * u) : 0;
    glow = stage === 'found' ? Math.min(glow, Math.max(shine, glow - .04)) : Math.min(shine, glow + .06); // never quicker than about 0.4 s
    pair.style.left = `${ex}px`; pair.style.top = `${ey}px`; pair.style.opacity = String(glow); if (landed && glow < .01) pair.remove();
  };
  const find = () => { if (stage === 'found') return; if (stage === 'walk') { stage = 'search'; deep = score * PACES; view.bob(0); } stage = 'found'; clearTimeout(wait); if (soft && search) { here = true; if (!swept) light.pace(.075, .008); return; } light.aim(endX, floor - lamp * .55, lamp); scene.classList.add('found'); if (search) scene.classList.add('hidefires'); scene.querySelectorAll('.eyes').forEach((e) => e.remove()); onFound?.(); };
  const arrive = () => {
    if (stage !== 'walk') return; if (!search) return find(); for (const p of passers) p.pair.remove();
    stage = 'search'; began = performance.now(); deep = score * PACES; view.bob(0);
    scene.insertAdjacentHTML('beforeend', eyes((off.x + ((art === 'perch' ? .33 : t.ex) - .5) * small) / W, (off.y - small * tall * (1 - (art === 'perch' ? .29 : t.ey))) / H, 7, `${bear ? 'red' : ''}${soft ? ' own' : ''}`));
    if (!soft) { light.aim(off.x < W / 2 ? W * .86 : W * .14, floor, 50, true); wait = window.setTimeout(find, calm ? 0 : 7000); return; }
    if (calm) { here = true; find(); return; }
    swept = performance.now(); wait = window.setTimeout(find, LOOK * LAST); light.pace(.17);
  };
  scene.addEventListener('pointerdown', () => { if (stage === 'walk') arrive(); else if (stage === 'search' && soft) { swept = 0; light.pace(.07); clearTimeout(wait); wait = window.setTimeout(find, 5000); } }); // steering it yourself buys more time
  const light = torch(scene, Math.min(W * .3, H * .42), (x, y, r) => {
    if (stage === 'walk') { const k = time ? Math.min(1, (performance.now() - born) / time) : 1, e = k * (2 - k); deep = e * score * PACES; view.bob(k < 1 ? Math.abs(Math.sin(e * score * 120 / SECONDS / 4 * Math.PI)) * 4 : 0); if (k === 1) arrive(); }
    else if (stage === 'search' && (!soft || light.held()) && performance.now() - began > 350 && Math.hypot(x - off.x, y - off.y + small * tall / 2) < 40) find();
    if (soft && search) {
      const k = time ? (performance.now() - born) / time : 1; homely = stage === 'walk' ? Math.max(0, Math.min(1, (k - .6) / .4)) : Math.min(1, homely + .08);
if (stage === 'walk' && time) { const l = stride(Math.min(1, k)); light.aim(l.x, l.y, l.r); pass(performance.now() - born, x, y, r); } else if (stage === 'search' && swept) { const l = look((performance.now() - swept) / LOOK); light.aim(l.x, l.y, l.r, true, false); }
      if (stage !== 'walk') follow(x, y, r); if (landed) close = calm ? 1 : Math.min(1, close + .022); }
    else if (stage === 'found') close = calm ? 1 : Math.min(1, close + (bear ? .045 : .035));
    if (soft && bear && stage === 'found') view.bob(H * .34 * close * close * (3 - 2 * close)); // look up into the tree
    view.draw(deep, performance.now(), { x, y, r }, stage === 'walk' && !homely ? [] : [beast()]);
  }, false);
  light.aim(W / 2, horizon + H * .06, Math.min(W * .3, H * .42)); if (soft && search) light.pace(.15, .02);
  return () => { light.stop(); clearTimeout(wait); };
}
