import { describe, expect, it } from 'vitest';
import { CELLS, cellIndex, rotateClockwise } from '../src/core/hex';
import { fitsAnywhere, randomPiece, rotatedCells } from '../src/core/pieces';
import { createRng } from '../src/core/rng';
import { SHAPE_IDS, SHAPES } from '../src/core/shapes';
import type { Rotation, Tile } from '../src/core/types';

const ROTATIONS: readonly Rotation[] = [0, 1, 2, 3, 4, 5];
const FILLED: Tile = { color: 0, multiplier: 1 };

describe('createRng', () => {
  it('repeats for the same seed and differs for another', () => {
    const draw = (seed: number): number[] => {
      const rng = createRng(seed);
      return Array.from({ length: 20 }, rng);
    };
    expect(draw(7)).toEqual(draw(7));
    expect(draw(7)).not.toEqual(draw(8));
    for (const value of draw(7)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe('rotatedCells', () => {
  it('turns every shape clockwise once per step', () => {
    for (const shape of SHAPE_IDS) {
      let expected = SHAPES[shape];
      for (const rotation of ROTATIONS) {
        expect(rotatedCells(shape, rotation)).toEqual(expected);
        expect(expected).toContainEqual({ q: 0, r: 0 });
        expected = expected.map(rotateClockwise);
      }
    }
  });
});

describe('randomPiece', () => {
  it('makes plain pieces of every shape, colour and rotation', () => {
    const rng = createRng(1);
    const pieces = Array.from({ length: 2000 }, (_, uid) => randomPiece(uid, rng));
    expect(new Set(pieces.map((piece) => piece.shape)).size).toBe(12);
    expect(new Set(pieces.map((piece) => piece.color)).size).toBe(4);
    expect(new Set(pieces.map((piece) => piece.rotation)).size).toBe(6);
    for (const piece of pieces) {
      expect(piece.multiplier).toBe(1);
      expect(piece.cells).toEqual(rotatedCells(piece.shape, piece.rotation));
    }
    expect(pieces.map((piece) => piece.uid)).toEqual(pieces.map((_, uid) => uid));
  });
});

describe('fitsAnywhere', () => {
  it('fits every shape on an empty board and none on a full one', () => {
    const empty = CELLS.map(() => null);
    const full = CELLS.map(() => FILLED);
    for (const shape of SHAPE_IDS) {
      expect(fitsAnywhere(empty, shape)).toBe(true);
      expect(fitsAnywhere(full, shape)).toBe(false);
    }
  });

  it('counts any rotation', () => {
    // Only two cells are free, one below the other: a pair fits after turning.
    const free = [cellIndex(0, 0), cellIndex(0, 1)];
    const board = CELLS.map((_, index) => (free.includes(index) ? null : FILLED));
    expect(fitsAnywhere(board, 'pair')).toBe(true);
    expect(fitsAnywhere(board, 'bar')).toBe(false);
  });
});
