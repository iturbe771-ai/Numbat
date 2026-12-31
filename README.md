# Numbat and The 120

A daily mental arithmetic game: as many right answers as you can in 120 seconds. Then a torchlit walk through the bush: the higher the score, the deeper you go and the rarer the animal.

**Play Numbat:** https://iturbe771-ai.github.io/Numbat/
**Play The 120:** https://iturbe771-ai.github.io/Daily120/

The website is the single file `index.html` in this folder, served by GitHub Pages from the main branch.

This folder is the source of both games. The 120 is the plain navy and mint version. They share the questions engine, rules, scoring, saving, friends, countries and counting. Only `src/games/numbat` and `src/games/the120` differ: name, look, icon, and the screen after a daily round. Each has its own daily sums, history and score counts.

The Daily120 repository holds only The 120's finished page. Do not edit it by hand.

## For developers

Needs Node 22.18 or later.

```
npm install
npm run dev           # http://localhost:5120/numbat and /the120, rebuilt on each refresh
npm run check         # types and engine tests for both games, build
npm run test:screens  # plays both built pages in a browser, about 20 minutes
```

`test:screens` needs a browser: `npx playwright install chromium`, or `CHROME=/path/to/chrome`. `GAME=the120 node tests/screens.mjs` plays one game. `ONLY=walk` runs one test.

## Updating the websites

1. `npm run check` and `npm run test:screens`
2. `npm run release`, which writes Numbat's page here and The 120's into the Daily120 folder beside this one (or the folder named in `THE120`)
3. Commit and push both to main. The sites update within about 10 minutes.

To undo a bad update, revert the commit and push. Scores stay on each player's device.

Read next: PRODUCT.md, ARCHITECTURE.md, STATUS.md, TESTING.md.
