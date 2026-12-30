# Numbat (working title)

A daily mental arithmetic game: as many right answers as you can in 120 seconds. Then a torchlit walk through the bush: the higher the score, the deeper you go and the rarer the animal.

**Play it:** https://iturbe771-ai.github.io/Numbat/

The website is the single file `index.html` in this folder, served by GitHub Pages from the main branch.

It began as a copy of the Daily120 test game. The two are being tested side by side, so they have separate questions, history and score counts.

## For developers

Needs Node 22.18 or later.

```
npm install
npm run dev           # http://localhost:5120, rebuilt on each refresh
npm run check         # types, engine tests, build
npm run test:screens  # plays the built page in a browser, about 12 minutes
```

`test:screens` needs a browser: `npx playwright install chromium`, or `CHROME=/path/to/chrome`. `ONLY=walk` runs one test.

## Updating the website

1. `npm run check` and `npm run test:screens`
2. `npm run release`, which copies the built page to `index.html`
3. Commit and push to main. The site updates within about 10 minutes.

To undo a bad update, revert the commit and push. Scores stay on each player's device.

Read next: PRODUCT.md, ARCHITECTURE.md, STATUS.md, TESTING.md.
