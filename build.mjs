// Turns the source into one file, dist/index.html. "--serve" also opens it at http://localhost:5120
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';

export async function make() {
  const out = await build({ entryPoints: ['src/app/main.ts'], bundle: true, write: false, format: 'iife', target: 'es2022', charset: 'utf8' });
  const css = `${await readFile('src/app/style.css', 'utf8')}\n${await readFile('src/app/bush.css', 'utf8')}`;
  const page = (await readFile('src/app/index.html', 'utf8'))
    .replace('/*STYLE*/', () => '\n' + css).replace('/*SCRIPT*/', () => '\n' + out.outputFiles[0].text.replaceAll('</script', '<\\/script'));
  await mkdir('dist', { recursive: true });
  await writeFile('dist/index.html', page);
  return page;
}
const page = await make();
console.log(`dist/index.html ${(page.length / 1024).toFixed(0)} KB`);
if (process.argv.includes('--serve')) {
  createServer(async (_, res) => { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(await make()); }).listen(5120);
  console.log('http://localhost:5120');
}
