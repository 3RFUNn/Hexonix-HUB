import { describe, expect, it } from 'vitest';
import { CELLS, cellToPoint, rotateClockwise, SQRT3 } from '../src/core/hex';
import { SHAPE_IDS, SHAPES } from '../src/core/shapes';
import type { Cell } from '../src/core/types';
import { findAnchor, isDrag, liftAt, pieceCenter, turnPoint } from '../src/view/dragMath';

const SIZE = 30;

const rotations = (cells: readonly Cell[]): (readonly Cell[])[] => {
  const all = [cells];
  for (let i = 1; i < 6; i++) all.push((all[i - 1] ?? cells).map(rotateClockwise));
  return all;
};

describe('pieceCenter', () => {
  it('is the middle of the bounding box for every shape and rotation', () => {
    for (const id of SHAPE_IDS) {
      for (const cells of rotations(SHAPES[id])) {
        const centre = pieceCenter(cells, SIZE);
        const xs = cells.map((c) => cellToPoint(c, SIZE).x - centre.x);
        const ys = cells.map((c) => cellToPoint(c, SIZE).y - centre.y);
        expect(Math.min(...xs) + Math.max(...xs)).toBeCloseTo(0);
        expect(Math.min(...ys) + Math.max(...ys)).toBeCloseTo(0);
      }
    }
  });

  it('is the anchor itself for a dot and half way for a pair', () => {
    expect(pieceCenter(SHAPES.dot, SIZE)).toEqual({ x: 0, y: 0 });
    expect(pieceCenter(SHAPES.pair, SIZE).x).toBeCloseTo((SQRT3 * SIZE) / 2);
  });
});

describe('findAnchor', () => {
  const always = (): boolean => true;

  it('finds the cell under the point', () => {
    for (const cell of CELLS) {
      const p = cellToPoint(cell, SIZE);
      expect(findAnchor(p.x + 4, p.y - 3, SIZE, always)).toEqual(cell);
    }
  });

  it('picks the nearest legal cell when the closest is taken', () => {
    const found = findAnchor(8, 0, SIZE, (c) => !(c.q === 0 && c.r === 0));
    expect(found).toEqual({ q: 1, r: 0 });
  });

  it('keeps to the distance limit', () => {
    const only = (c: Cell): boolean => c.q === 0 && c.r === 0;
    const limit = 0.85 * SQRT3 * SIZE;
    expect(findAnchor(limit - 0.5, 0, SIZE, only)).toEqual({ q: 0, r: 0 });
    expect(findAnchor(limit + 0.5, 0, SIZE, only)).toBeNull();
  });

  it('returns null off the board and when nothing is legal', () => {
    expect(findAnchor(0, 12 * SIZE, SIZE, always)).toBeNull();
    expect(findAnchor(-600, 0, SIZE, always)).toBeNull();
    expect(findAnchor(0, 0, SIZE, () => false)).toBeNull();
  });
});

describe('turnPoint', () => {
  it('matches a clockwise cell rotation', () => {
    for (const cell of CELLS) {
      const turned = turnPoint(cellToPoint(cell, SIZE), Math.PI / 3);
      const expected = cellToPoint(rotateClockwise(cell), SIZE);
      expect(turned.x).toBeCloseTo(expected.x);
      expect(turned.y).toBeCloseTo(expected.y);
    }
  });
});

describe('isDrag', () => {
  const from = { x: 100, y: 100 };

  it('takes a finger that slips during a tap for a tap', () => {
    expect(isDrag(from, { x: 112, y: 104 }, false)).toBe(false);
    expect(isDrag(from, { x: 100, y: 116 }, false)).toBe(true);
  });

  it('needs less travel from a mouse, which does not slip', () => {
    expect(isDrag(from, { x: 105, y: 100 }, true)).toBe(false);
    expect(isDrag(from, { x: 108, y: 100 }, true)).toBe(true);
  });
});

describe('liftAt', () => {
  it('keeps the full lift when there is room under the board', () => {
    expect(liftAt(830, 60, 840, 500)).toBe(60);
  });

  it('lets the finger reach the bottom row, without ever moving the piece backwards', () => {
    expect(liftAt(382, 60, 382, 350)).toBeCloseTo(32);
    expect(liftAt(100, 60, 382, 350)).toBe(60);
    let last = -Infinity;
    for (let y = 250; y <= 382; y++) {
      const pieceY = y - liftAt(y, 60, 382, 350);
      expect(pieceY).toBeGreaterThan(last);
      last = pieceY;
    }
  });
});
