import { CELLS, cellToPoint, SQRT3 } from '../core/hex';
import type { Cell } from '../core/types';
import type { Point } from './layout';

/** How far, in cell widths, the piece's anchor may be from the cell it snaps to. */
const SNAP_REACH = 0.85;

/** Centre of the piece's bounding box, relative to the centre of its anchor cell. */
export const pieceCenter = (cells: readonly Cell[], size: number): Point => {
  const points = cells.map((cell) => cellToPoint(cell, size));
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
};

/** The legal cell nearest to the anchor point (x, y), measured from the centre of cell (0,0). */
export const findAnchor = (
  x: number,
  y: number,
  size: number,
  legal: (anchor: Cell) => boolean,
): Cell | null => {
  let best: Cell | null = null;
  let bestDistance = SNAP_REACH * SQRT3 * size;
  for (const cell of CELLS) {
    const centre = cellToPoint(cell, size);
    const distance = Math.hypot(centre.x - x, centre.y - y);
    if (distance <= bestDistance && legal(cell)) {
      best = cell;
      bestDistance = distance;
    }
  }
  return best;
};

/** Travel before a press counts as a drag, so a tap never places a piece. Fingers slip more than a mouse. */
const TOUCH_SLOP = 14;
const MOUSE_SLOP = 6;

export const isDrag = (press: Point, now: Point, mouse: boolean): boolean =>
  Math.hypot(now.x - press.x, now.y - press.y) > (mouse ? MOUSE_SLOP : TOUCH_SLOP);

/** Turns a screen point around (0,0); positive angles are clockwise on screen. */
export const turnPoint = ({ x, y }: Point, angle: number): Point => {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
};

/**
 * How far above the finger the piece floats. On wide screens the board reaches so low that a finger
 * cannot get `lift` below the bottom row, so the gap closes smoothly near the bottom edge.
 */
export const liftAt = (fingerY: number, lift: number, floorY: number, lowestY: number): number => {
  const short = lift - (floorY - lowestY);
  if (short <= 0) return lift;
  const zone = short * 2;
  const closed = Math.min(1, Math.max(0, (fingerY - (floorY - zone)) / zone));
  return lift - short * closed;
};
