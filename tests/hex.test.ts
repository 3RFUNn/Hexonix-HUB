import { describe, expect, it } from 'vitest';
import { CELLS, cellIndex, cellToPoint, LINES, pointToCell, rotateClockwise } from '../src/core/hex';

describe('board geometry', () => {
  it('has 61 cells, each found by its coordinates', () => {
    expect(CELLS).toHaveLength(61);
    CELLS.forEach((cell, index) => {
      expect(cellIndex(cell.q, cell.r)).toBe(index);
    });
    expect(cellIndex(5, 0)).toBe(-1);
    expect(cellIndex(4, 1)).toBe(-1);
  });

  it('has 27 lines of 5 to 9 cells, three through every cell', () => {
    expect(LINES).toHaveLength(27);
    expect(LINES.map((line) => line.length).sort()).toEqual([
      5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 7, 7, 7, 7, 7, 7, 8, 8, 8, 8, 8, 8, 9, 9, 9,
    ]);
    CELLS.forEach((_, index) => {
      expect(LINES.filter((line) => line.includes(index))).toHaveLength(3);
    });
  });

  it('comes back after six turns', () => {
    for (const cell of CELLS) {
      let turned = cell;
      for (let i = 0; i < 6; i++) turned = rotateClockwise(turned);
      expect(turned).toEqual(cell);
    }
  });

  it('finds the cell under its own centre and near it', () => {
    for (const cell of CELLS) {
      const { x, y } = cellToPoint(cell, 30);
      expect(pointToCell(x, y, 30)).toEqual(cell);
      expect(pointToCell(x + 10, y - 10, 30)).toEqual(cell);
    }
  });
});
