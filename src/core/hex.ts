import type { Cell, CellIndex } from './types';

export const BOARD_RADIUS = 4;
export const SQRT3 = Math.sqrt(3);

const key = (q: number, r: number): string => `${q},${r}`;

/** The 61 board cells, top row first, left to right. */
export const CELLS: readonly Cell[] = (() => {
  const cells: Cell[] = [];
  for (let r = -BOARD_RADIUS; r <= BOARD_RADIUS; r++) {
    for (let q = -BOARD_RADIUS; q <= BOARD_RADIUS; q++) {
      if (Math.abs(q + r) <= BOARD_RADIUS) cells.push({ q, r });
    }
  }
  return cells;
})();

const indexByKey = new Map(CELLS.map((cell, index) => [key(cell.q, cell.r), index]));

/** Index of a cell, or -1 when it is off the board. */
export const cellIndex = (q: number, r: number): CellIndex => indexByKey.get(key(q, r)) ?? -1;

/** The 27 lines: 9 in each of the 3 directions, each listed from one edge to the other. */
export const LINES: readonly (readonly CellIndex[])[] = (() => {
  const lines: CellIndex[][] = [];
  const axes: ((cell: Cell) => number)[] = [(c) => c.r, (c) => c.q, (c) => c.q + c.r];
  for (const axis of axes) {
    for (let value = -BOARD_RADIUS; value <= BOARD_RADIUS; value++) {
      lines.push(CELLS.flatMap((cell, index) => (axis(cell) === value ? [index] : [])));
    }
  }
  return lines;
})();

/** Turns a cell 60 degrees clockwise (as seen on screen) around (0,0). */
export const rotateClockwise = ({ q, r }: Cell): Cell => ({ q: -r || 0, r: q + r });

/** Centre of a cell on screen, relative to the centre of cell (0,0). `size` is the corner radius. */
export const cellToPoint = ({ q, r }: Cell, size: number): { x: number; y: number } => ({
  x: SQRT3 * (q + r / 2) * size,
  y: 1.5 * r * size,
});

/** The cell under a point, measured from the centre of cell (0,0). It may lie off the board. */
export const pointToCell = (x: number, y: number, size: number): Cell => {
  const fr = (2 / 3) * (y / size);
  const fq = x / (SQRT3 * size) - fr / 2;
  const fs = -fq - fr;
  let q = Math.round(fq);
  let r = Math.round(fr);
  const s = Math.round(fs);
  const dq = Math.abs(q - fq);
  const dr = Math.abs(r - fr);
  const ds = Math.abs(s - fs);
  if (dq > dr && dq > ds) q = -r - s;
  else if (dr > ds) r = -q - s;
  return { q: q || 0, r: r || 0 };
};

/** The six neighbours of (0,0), clockwise from the right. */
export const NEIGHBOURS: readonly Cell[] = [
  { q: 1, r: 0 },
  { q: 0, r: 1 },
  { q: -1, r: 1 },
  { q: -1, r: 0 },
  { q: 0, r: -1 },
  { q: 1, r: -1 },
];
