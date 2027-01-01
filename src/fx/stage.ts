import type { Layout, Point } from '../view/layout';

/** How a position on the old screen maps onto the new one. */
export interface Remap {
  readonly point: (from: Point) => Point;
  readonly scale: number;
  readonly layout: Layout;
  readonly previous: Layout;
}

export const remapping = (previous: Layout, layout: Layout): Remap => {
  const scale = layout.hexSize / previous.hexSize;
  return {
    scale,
    layout,
    previous,
    point: ({ x, y }) => ({
      x: layout.board.x + (x - previous.board.x) * scale,
      y: layout.board.y + (y - previous.board.y) * scale,
    }),
  };
};

export const clamp = (value: number, low: number, high: number): number =>
  Math.min(Math.max(value, low), Math.max(low, high));
