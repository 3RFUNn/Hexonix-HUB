import { describe, expect, it } from 'vitest';
import { cellToPoint, SQRT3 } from '../src/core/hex';
import { rotatedCells } from '../src/core/pieces';
import { SHAPE_IDS } from '../src/core/shapes';
import type { Rotation } from '../src/core/types';
import { BOARD_HEIGHT, BOARD_WIDTH, computeLayout, type Insets, type Rect } from '../src/view/layout';

const ROTATIONS: readonly Rotation[] = [0, 1, 2, 3, 4, 5];
const NONE: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
const PORTRAIT_NOTCH: Insets = { top: 47, right: 0, bottom: 34, left: 0 };
const LANDSCAPE_NOTCH: Insets = { top: 0, right: 47, bottom: 21, left: 47 };

const PORTRAIT: [number, number][] = [
  [320, 568],
  [360, 640],
  [360, 780],
  [375, 667],
  [375, 812],
  [390, 844],
  [393, 873],
  [412, 915],
  [430, 932],
  [600, 960],
  [768, 1024],
  [820, 1180],
  [1024, 1366],
  [1440, 2560],
];
const LANDSCAPE: [number, number][] = [
  [568, 320],
  [640, 360],
  [667, 375],
  [812, 375],
  [844, 390],
  [915, 412],
  [932, 430],
  [1024, 768],
  [1180, 820],
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
];
const SQUARE: [number, number][] = [
  [600, 600],
  [800, 780],
  [900, 840],
];

const CASES = [
  ...[...PORTRAIT, ...SQUARE].flatMap(([w, h]) => [
    { w, h, safe: NONE, notch: 'no notch' },
    { w, h, safe: PORTRAIT_NOTCH, notch: 'notch' },
  ]),
  ...LANDSCAPE.flatMap(([w, h]) => [
    { w, h, safe: NONE, notch: 'no notch' },
    { w, h, safe: LANDSCAPE_NOTCH, notch: 'notch' },
  ]),
];

const EPSILON = 0.5;
const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x - EPSILON &&
  inner.y >= outer.y - EPSILON &&
  inner.x + inner.width <= outer.x + outer.width + EPSILON &&
  inner.y + inner.height <= outer.y + outer.height + EPSILON;
const overlap = (a: Rect, b: Rect): boolean =>
  a.x + a.width > b.x + EPSILON &&
  b.x + b.width > a.x + EPSILON &&
  a.y + a.height > b.y + EPSILON &&
  b.y + b.height > a.y + EPSILON;

const parts = (w: number, h: number, safe: Insets): Record<string, Rect> => {
  const layout = computeLayout(w, h, safe);
  const width = BOARD_WIDTH * layout.hexSize;
  const height = BOARD_HEIGHT * layout.hexSize;
  const result: Record<string, Rect> = {
    board: { x: layout.board.x - width / 2, y: layout.board.y - height / 2, width, height },
    score: layout.hud.score,
    time: layout.hud.time,
    pause: layout.hud.pause,
    streak: layout.hud.streak,
  };
  layout.trays.forEach((tray, i) => {
    const { center, radius } = tray.rotate;
    result[`tray${i}`] = tray.box;
    result[`rotate${i}`] = {
      x: center.x - radius,
      y: center.y - radius,
      width: radius * 2,
      height: radius * 2,
    };
  });
  return result;
};

describe.each(CASES)('layout at $w x $h, $notch', ({ w, h, safe }) => {
  const area: Rect = {
    x: safe.left,
    y: safe.top,
    width: w - safe.left - safe.right,
    height: h - safe.top - safe.bottom,
  };

  it('keeps every part inside the safe area', () => {
    const outside = Object.entries(parts(w, h, safe))
      .filter(([, rect]) => !inside(rect, area))
      .map(([name, rect]) => `${name} ${JSON.stringify(rect)}`);
    expect(outside).toEqual([]);
  });

  it('keeps the parts apart', () => {
    const list = Object.entries(parts(w, h, safe));
    const clashes = list.flatMap(([name, rect], i) =>
      list
        .slice(i + 1)
        .filter(([, other]) => overlap(rect, other))
        .map(([otherName]) => `${name} + ${otherName}`),
    );
    expect(clashes).toEqual([]);
  });

  it('keeps the combo text below the streak in portrait', () => {
    const { banner, hud, orientation } = computeLayout(w, h, safe);
    if (orientation === 'landscape') return;
    expect(banner.y - banner.size * 0.6).toBeGreaterThanOrEqual(hud.streak.y + hud.streak.height - EPSILON);
  });

  it('has rotate buttons big enough to touch', () => {
    for (const tray of computeLayout(w, h, safe).trays) {
      expect(tray.rotate.radius).toBeGreaterThanOrEqual(22);
    }
  });

  it('fits all 12 shapes in all 6 rotations into their trays', () => {
    const { traySize, trays } = computeLayout(w, h, safe);
    const found: string[] = [];
    for (const shape of SHAPE_IDS) {
      for (const rotation of ROTATIONS) {
        const points = rotatedCells(shape, rotation).map((cell) => cellToPoint(cell, traySize));
        const xs = points.map((p) => p.x);
        const ys = points.map((p) => p.y);
        const width = Math.max(...xs) - Math.min(...xs) + SQRT3 * traySize;
        const height = Math.max(...ys) - Math.min(...ys) + 2 * traySize;
        for (const { center, box } of trays) {
          const piece = { x: center.x - width / 2, y: center.y - height / 2, width, height };
          if (!inside(piece, box)) found.push(`${shape}@${rotation}`);
        }
      }
    }
    expect(found).toEqual([]);
  });
});
