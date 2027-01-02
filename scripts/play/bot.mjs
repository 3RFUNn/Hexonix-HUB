// node scripts/play/bot.mjs <w> <h> <seed> <seconds> <name>  plays greedily with real mouse drags and checks screen against rules
import { drag, moves, OUT, open, startGame, state } from './game.mjs';

const [w = 390, h = 844, seed = 7, limit = 40, name = 'bot'] = process.argv.slice(2);
const out = `${OUT}/${name}-`;
const { browser, page, errors } = await open({ width: +w, height: +h, query: `?seed=${seed}` });
await startGame(page);
const t0 = Date.now();
let n = 0,
  wrong = [],
  clears = 0,
  shots = 0,
  _combos = 0;
while ((Date.now() - t0) / 1000 < +limit) {
  const before = await state(page);
  if (before.phase !== 'playing') break;
  let all = await moves(page);
  if (!all.length) {
    // needs a rotation
    for (const slot of [0, 1, 2]) {
      const r = before.layout.trays[slot].rotate.center;
      for (let k = 0; k < 5 && !all.length; k++) {
        await page.mouse.click(r.x, r.y);
        all = await moves(page);
      }
      if (all.length) break;
    }
    if (!all.length) {
      wrong.push('no move found although playing');
      break;
    }
  }
  const nb = (c) => {
    const filled = before.board;
    return c.cells.reduce((s, i) => s + (filled[i - 1] ? 1 : 0) + (filled[i + 1] ? 1 : 0), 0);
  };
  const m = all.sort((a, b) => b.clears - a.clears || b.cells.length - a.cells.length || nb(b) - nb(a))[0];
  const now = await state(page);
  await drag(page, m.slot, m.q, m.r, { release: false, steps: 3 });
  if (n === 6) await page.screenshot({ path: `${out}drag.png` });
  await page.mouse.up();
  await page.waitForTimeout(30);
  const after = await state(page);
  n++;
  const added = m.cells.every((i) => (m.clears ? true : after.board[i]));
  const placed = after.score > now.score;
  if (!placed)
    wrong.push(`move ${n} slot ${m.slot} (${m.q},${m.r}) ${now.trays[m.slot].current.shape}: not placed`);
  else if (!added) wrong.push(`move ${n}: landed in other cells`);
  if (m.clears) {
    clears++;
    const _lines = after.score - now.score;
    if (shots < 3) {
      shots++;
      for (const ms of [120, 180, 250, 300]) {
        await page.waitForTimeout(ms);
        await page.screenshot({ path: `${out}clear${shots}-${ms}.png` });
      }
    }
  }
  if (after.phase === 'over') break;
}
await page.waitForTimeout(700);
const end = await state(page);
const shown = await page.evaluate(() => ({
  hud: document.querySelector('.hud')?.textContent.replace(/\s+/g, ' ').slice(0, 120),
}));
console.log(
  `${w}x${h}`,
  {
    moves: n,
    clears,
    score: end.score,
    streak: end.streak,
    phase: end.phase,
    screen: end.screen,
    reason: end.summary?.reason,
    left: Math.round(end.left / 1000),
  },
  shown.hud,
);
if (end.phase === 'over') {
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `${out}over.png` });
  console.log((await state(page)).screen, end.summary);
}
console.log('WRONG', wrong);
console.log('ERRORS', errors.slice(0, 5));
await browser.close();
