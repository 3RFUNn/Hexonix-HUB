import { CELLS, cellIndex, rotateClockwise } from './hex';
import { SHAPE_IDS, SHAPES } from './shapes';
import type { Cell, CellIndex, ColorId, Piece, Rotation, ShapeId, Tile } from './types';

const ROTATIONS: readonly Rotation[] = [0, 1, 2, 3, 4, 5];
const COLORS: readonly ColorId[] = [0, 1, 2, 3];

const turn = (cells: readonly Cell[], times: number): readonly Cell[] => {
  let turned = cells;
  for (let i = 0; i < times; i++) turned = turned.map(rotateClockwise);
  return Object.freeze(turned.map(({ q, r }) => Object.freeze({ q, r })));
};

const table = new Map(
  SHAPE_IDS.map((shape) => [shape, ROTATIONS.map((rotation) => turn(SHAPES[shape], rotation))]),
);

/** The cells of a shape after `rotation` clockwise turns. Shared and frozen. */
export const rotatedCells = (shape: ShapeId, rotation: Rotation): readonly Cell[] =>
  table.get(shape)?.[rotation] ?? [];

const pick = <T>(items: readonly T[], rng: () => number): T => items[Math.floor(rng() * items.length)] as T;

export const randomPiece = (uid: number, rng: () => number): Piece => {
  const shape = pick(SHAPE_IDS, rng);
  const color = pick(COLORS, rng);
  const rotation = pick(ROTATIONS, rng);
  return Object.freeze({
    uid,
    shape,
    rotation,
    color,
    multiplier: 1,
    cells: rotatedCells(shape, rotation),
  });
};

/** The cells covered with the piece's (0,0) on `anchor`, or null if any is off the board or taken. */
export const coveredCells = (
  board: readonly (Tile | null)[],
  cells: readonly Cell[],
  anchor: Cell,
): readonly CellIndex[] | null => {
  const covered: CellIndex[] = [];
  for (const { q, r } of cells) {
    const index = cellIndex(anchor.q + q, anchor.r + r);
    if (index < 0 || board[index]) return null;
    covered.push(index);
  }
  return covered;
};

/** Whether the shape, in any rotation, still has room somewhere. */
export const fitsAnywhere = (board: readonly (Tile | null)[], shape: ShapeId): boolean =>
  ROTATIONS.some((rotation) => {
    const cells = rotatedCells(shape, rotation);
    return CELLS.some((anchor) => coveredCells(board, cells, anchor) !== null);
  });
