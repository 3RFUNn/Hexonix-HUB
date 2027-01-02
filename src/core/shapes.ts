import type { Cell, ShapeId } from './types';

const cells = (...pairs: [number, number][]): readonly Cell[] => pairs.map(([q, r]) => ({ q, r }));

/** The 12 shapes of the original game at rotation 0. No two are rotations of each other. */
export const SHAPES: Readonly<Record<ShapeId, readonly Cell[]>> = {
  dot: cells([0, 0]),
  pair: cells([0, 0], [1, 0]),
  triangle: cells([0, 0], [1, 0], [1, -1]),
  trident: cells([0, 0], [0, -1], [0, 1], [-1, 1]),
  beam: cells([0, 0], [1, 0], [2, 0], [-1, 0]),
  cup: cells([0, 0], [1, 0], [2, -1], [0, -1]),
  bar: cells([0, 0], [-1, 0], [1, 0]),
  diamond: cells([0, 0], [1, 0], [1, -1], [0, 1]),
  bend: cells([0, 0], [1, -1], [-1, 0]),
  fork: cells([0, 0], [1, -1], [-1, 1], [0, -1]),
  boomerang: cells([0, 0], [0, -1], [0, -2], [1, 0], [2, 0]),
  chevron: cells([0, 0], [1, -1], [2, -2], [0, -2], [0, -1]),
};

export const SHAPE_IDS = Object.keys(SHAPES) as ShapeId[];
