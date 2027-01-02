// node scripts/play/flow.mjs <scenario>
import { drag, moves, OUT, open, startGame, state } from './game.mjs';

const out = `${OUT}/flow-`;
const which = process.argv[2];
const fails = [];
let checks = 0;
const ok = (name, cond, extra = '') => {
  checks++;
  if (!cond) fails.push(`${name} ${extra}`);
};
const btn = (page, name) => page.getByRole('button', { name }).filter({ visible: true }).first();
const scr = (page) => page.evaluate(() => window.combfallApp.ui.screen);
/** Waits for a screen, and until its buttons take clicks. */
const until = async (page, s, t = 9000) => {
  await page.waitForFunction((x) => window.combfallApp.ui.screen === x, s, { timeout: t });
  await page.waitForTimeout(420);
};
const runs = {
  async first() {
    const o = await open({ query: '?seed=3', seen: false });
    const { page } = o;
    await btn(page, /^play$/i).click();
    await until(page, 'help');
    ok('help before first game', true);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}help.png` });
    await page.keyboard.press('Escape');
    await until(page, 'countdown');
    ok('round after help', true);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}countdown.png` });
    await page.keyboard.press('Escape');
    await until(page, 'pause');
    ok('pause during countdown', (await state(page)).phase === 'ready');
    await page.waitForTimeout(3000);
    ok('no start while paused', (await state(page)).phase === 'ready' && (await scr(page)) === 'pause');
    await page.screenshot({ path: `${out}pause.png` });
    await page.keyboard.press('Escape');
    await until(page, 'game');
    ok('starts after resume', (await state(page)).phase === 'playing');
    ok('help remembered', await page.evaluate(() => Object.values(localStorage).length > 0));
    return o;
  },
  async pause() {
    const o = await open({ query: '?seed=3' });
    const { page } = o;
    await startGame(page);
    const m = (await moves(page))[40];
    await drag(page, m.slot, m.q, m.r, { release: false });
    await page.keyboard.press('p');
    await until(page, 'pause');
    let s = await state(page);
    ok(
      'drag cancelled by pause',
      s.dragging === null && s.board.every((t) => !t),
      JSON.stringify(s.dragging),
    );
    await page.mouse.up();
    await page.waitForTimeout(900);
    const s2 = await state(page);
    ok('clock stops', s2.left === s.left, `${s.left} ${s2.left}`);
    await btn(page, /how to play/i)
      .click()
      .catch(() => fails.push('no help button in pause'));
    if ((await scr(page)) === 'help') {
      await page.keyboard.press('Escape');
      ok('help returns to pause', (await scr(page)) === 'pause', await scr(page));
    }
    await page.evaluate(() => window.combfallBack());
    await until(page, 'game');
    await page.waitForTimeout(300);
    ok('clock runs again', (await state(page)).left < s.left);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    ok('hidden tab pauses', (await scr(page)) === 'pause');
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: false, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await until(page, 'pause');
    await btn(page, /restart/i).click();
    await until(page, 'game');
    s = await state(page);
    ok('restart is fresh', s.score === 0 && s.left > 299000 - 1000, `${s.score} ${s.left}`);
    await page.keyboard.press('Escape');
    await until(page, 'pause');
    await btn(page, /home/i).click();
    await until(page, 'title');
    ok('home hides the board', await page.evaluate(() => !window.combfallApp.world.visible));
    ok('back on title leaves', (await page.evaluate(() => window.combfallBack())) === false);
    return o;
  },
  async time() {
    const o = await open({ query: '?seed=3&time=12' });
    const { page } = o;
    await startGame(page);
    const m = (await moves(page))[60];
    await drag(page, m.slot, m.q, m.r);
    await page.waitForFunction(() => window.combfallApp.game.timeLeftMs < 3600, null, { timeout: 15000 });
    await page.screenshot({ path: `${out}urgent.png` });
    const m2 = (await moves(page))[20];
    await drag(page, m2.slot, m2.q, m2.r, { release: false });
    await page.waitForFunction(() => window.combfallApp.game.phase === 'over', null, { timeout: 9000 });
    await page.mouse.up();
    let s = await state(page);
    ok('held piece goes back', s.dragging === null && s.score === 5, `${s.score}`);
    await until(page, 'over');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}over-time.png` });
    s = await state(page);
    ok('reason', s.summary.reason === 'time');
    ok('best saved', s.best === 5 && (await page.evaluate(() => JSON.stringify(localStorage))).includes('5'));
    await btn(page, /play again/i).click();
    await until(page, 'game');
    ok('plays again', (await state(page)).score === 0);
    await page.reload();
    await page.waitForFunction(() => window.combfallApp?.best === 5, null, { timeout: 8000 });
    ok('best after reload', true);
    return o;
  },
  async stuck() {
    const o = await open({ query: '?seed=5' });
    const { page } = o;
    await startGame(page);
    let n = 0;
    const t0 = Date.now();
    let s = await state(page);
    while (s.phase === 'playing' && Date.now() - t0 < 42000) {
      let all = await moves(page);
      if (!all.length) {
        for (const slot of [0, 1, 2]) {
          const r = s.layout.trays[slot].rotate.center;
          for (let k = 0; k < 6 && !all.length; k++) {
            await page.mouse.click(r.x, r.y);
            all = await moves(page);
          }
          if (all.length) break;
        }
      }
      if (!all.length) {
        fails.push('playing with no move');
        break;
      }
      const m = all.sort((a, b) => a.clears - b.clears || b.cells.length - a.cells.length)[0]; // never clears: fills the board
      await drag(page, m.slot, m.q, m.r, { steps: 2 });
      n++;
      s = await state(page);
    }
    ok('ends with no moves', s.phase === 'over' && s.summary?.reason === 'no-moves', `${s.phase} after ${n}`);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${out}stuck.png` });
    await until(page, 'over');
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}over-stuck.png` });
    console.log('stuck after', n, 'moves', s.summary);
    return o;
  },
  async resize() {
    const o = await open({ query: '?seed=9' });
    const { page } = o;
    await startGame(page);
    for (const [w, h] of [
      [844, 390],
      [390, 844],
      [1280, 720],
      [320, 568],
      [768, 1024],
    ]) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(350);
      const all = await moves(page);
      const m = all.sort((a, b) => b.clears - a.clears)[0];
      await drag(page, m.slot, m.q, m.r, { release: false });
      await page.setViewportSize({ width: w - 10, height: h });
      await page.waitForTimeout(150);
      await page.mouse.up(); // resize mid-drag
      const mid = await state(page);
      ok(`resize mid-drag ${w}x${h} leaves no piece in hand`, mid.dragging === null);
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(250);
      const m2 = (await moves(page))[30];
      const b2 = await state(page);
      await drag(page, m2.slot, m2.q, m2.r);
      const after = await state(page);
      ok(`drop works at ${w}x${h}`, after.score > b2.score);
      await page.screenshot({ path: `${out}size-${w}x${h}.png` });
    }
    await page.waitForTimeout(4500);
    await page.screenshot({ path: `${out}size-after-prune.png` });
    return o;
  },
  /** Phones and scaled Windows screens have pixel ratios like 2.625, where sizes do not divide evenly. */
  async screens() {
    const errors = [];
    const screens = [
      [412, 892, 2.625],
      [393, 851, 2.75],
      [384, 823, 2.8125],
      [360, 780, 3],
      [480, 900, 1.25],
      [480, 900, 1.5],
      [480, 900, 1.75],
    ];
    let last;
    for (const [width, height, scale] of screens) {
      await last?.browser.close();
      last = await open({ query: '?seed=7', width, height, scale });
      const { page } = last;
      await startGame(page);
      const m = (await moves(page))[20];
      await drag(page, m.slot, m.q, m.r);
      const { drawn, blank } = await page.evaluate(() => {
        let drawn = 0;
        let blank = 0;
        const copy = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
        const look = (node) => {
          const picture = node.visible && node.texture?.source?.resource;
          if (picture instanceof HTMLCanvasElement) {
            copy.canvas.width = picture.width;
            copy.canvas.height = picture.height;
            copy.drawImage(picture, 0, 0);
            const { data } = copy.getImageData(0, 0, picture.width, picture.height);
            if (data.some((value) => value > 0)) drawn++;
            else blank++;
          }
          if (node.visible) node.children?.forEach(look);
        };
        look(window.combfallApp.pixi.stage);
        return { drawn, blank };
      });
      ok(
        `every picture is drawn at ${width}x${height}@${scale}`,
        drawn > 10 && blank === 0,
        `${blank} blank`,
      );
      await page.screenshot({ path: `${out}screen-${scale}.png` });
      errors.push(...last.errors);
    }
    return { ...last, errors };
  },
};
const o = await runs[which]();
ok('no page errors', o.errors.length === 0, o.errors.slice(0, 4).join(' | '));
console.log(which, fails.length ? 'FAIL' : 'PASS', `${checks - fails.length}/${checks}`, fails);
await o.browser.close();
