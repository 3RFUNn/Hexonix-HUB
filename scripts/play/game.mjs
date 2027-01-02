// Helpers for playing the real game in a browser with real input. Needs the development server and Playwright.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const load = async () => {
  try {
    return await import('playwright');
  } catch {
    return createRequire(`${process.env.NODE_PATH ?? '/opt/node22/lib/node_modules'}/`)('playwright');
  }
};
const { chromium } = await load();

/** Where pictures go: out/play, or the folder in PLAY_OUT. */
export const OUT = process.env.PLAY_OUT ?? 'out/play';
mkdirSync(OUT, { recursive: true });
export const BASE = process.env.GAME_URL ?? 'http://127.0.0.1:5170/';
export const open = async ({
  width = 390,
  height = 844,
  query = '',
  seen = true,
  touch = false,
  scale = 1,
} = {}) => {
  const browser = await chromium.launch({
    args: [
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: touch,
    deviceScaleFactor: scale,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.stack ?? e.message}`));
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !m.text().includes('GL Driver'))
      errors.push(`${m.type()}: ${m.text()}`);
  });
  if (seen) await context.addInitScript(() => localStorage.setItem('combfall.helpSeen', 'true'));
  await page.goto(BASE + query);
  await page.waitForFunction(() => document.querySelector('#ui button') && document.querySelector('canvas'));
  await page.waitForTimeout(400);
  return { browser, context, page, errors };
};
/** Reads the running game (development server only). */
export const state = (page) =>
  page.evaluate(() => {
    const app = window.combfallApp;
    const g = app.game;
    const L = app.layout;
    return {
      screen: app.ui.screen,
      phase: g.phase,
      score: g.score,
      streak: g.streak,
      left: g.timeLeftMs,
      board: g.board.map((t) => t && { ...t }),
      trays: JSON.parse(JSON.stringify(g.trays)),
      summary: g.summary,
      layout: JSON.parse(JSON.stringify(L)),
      best: app.best,
      dragging: app.trays.dragging,
    };
  });
/** Every legal move right now: slot, anchor, cells, clears. */
export const moves = (page) =>
  page.evaluate(() => {
    const g = window.combfallApp.game;
    const out = [];
    for (const slot of [0, 1, 2])
      for (let r = -4; r <= 4; r++)
        for (let q = -4; q <= 4; q++) {
          const cells = g.targetCells(slot, { q, r });
          if (cells)
            out.push({ slot, q, r, cells: [...cells], clears: g.previewClear(slot, { q, r }).length });
        }
    return out;
  });
export const startGame = async (page) => {
  await page.getByRole('button', { name: /^play$/i }).click();
  await page.waitForFunction(() => window.combfallApp.game.phase === 'playing', null, { timeout: 8000 });
  await page.waitForTimeout(150);
};
/** Real mouse drag: puts the piece's anchor cell over board cell (q, r). */
export const drag = async (page, slot, q, r, { release = true, steps = 6 } = {}) => {
  const s = await state(page);
  const L = s.layout;
  const t = L.trays[slot];
  await page.mouse.move(t.center.x, t.center.y);
  await page.mouse.down();
  const S = L.hexSize;
  const pt = (c) => ({ x: Math.sqrt(3) * (c.q + c.r / 2) * S, y: 1.5 * c.r * S });
  const ps = s.trays[slot].current.cells.map(pt);
  const mid = (k) => (Math.min(...ps.map((p) => p[k])) + Math.max(...ps.map((p) => p[k]))) / 2;
  const goal = {
    x: L.board.x + pt({ q, r }).x + mid('x'),
    y: L.board.y + pt({ q, r }).y + mid('y') + S * 0.3,
  };
  await page.mouse.move(goal.x, goal.y, { steps });
  await page.waitForTimeout(140);
  if (release) await page.mouse.up();
  return goal;
};
