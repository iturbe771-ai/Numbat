// Turns the source into one file per game: dist/numbat.html and dist/the120.html.
// "--serve" shows them at http://localhost:5120/numbat and /the120. "--release" also puts them where the websites are served from.
import { build } from 'esbuild';
import { access, copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';

/** Where each website lives. The 120's repository, Daily120, must sit beside this one or be named in THE120. */
const SITES = { numbat: '.', the120: process.env.THE120 ?? '../Daily120' };

export async function make(game) {
  const at = `src/games/${game}`, read = (file) => readFile(file, 'utf8');
  const out = await build({ entryPoints: ['src/app/main.ts'], bundle: true, write: false, format: 'iife', target: 'es2022', charset: 'utf8', conditions: [game] });
  const css = `${await read('src/app/style.css')}\n${await read(`${at}/look.css`)}`;
  const head = await read(`${at}/head.html`);
  return (await read('src/app/index.html')).replace('<!--HEAD-->\n', () => head)
    .replace('/*STYLE*/', () => '\n' + css).replace('/*SCRIPT*/', () => '\n' + out.outputFiles[0].text.replaceAll('</script', '<\\/script'));
}
await mkdir('dist', { recursive: true });
if (process.argv.includes('--release')) for (const site of Object.values(SITES)) await access(`${site}/index.html`); // both or neither
for (const [game, site] of Object.entries(SITES)) {
  const page = await make(game);
  await writeFile(`dist/${game}.html`, page);
  console.log(`dist/${game}.html ${(page.length / 1024).toFixed(0)} KB`);
  if (process.argv.includes('--release')) {
    await writeFile(`${site}/index.html`, page);
    await copyFile(`src/games/${game}/icon.png`, `${site}/apple-touch-icon.png`);
    await copyFile(`src/games/${game}/preview.jpg`, `${site}/preview.jpg`);
  }
}
if (process.argv.includes('--serve')) {
  createServer(async (req, res) => { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(await make(req.url.includes('the120') ? 'the120' : 'numbat')); }).listen(5120);
  console.log('http://localhost:5120/numbat and /the120');
}
