import { Container, Graphics } from 'pixi.js';
import { BOARD_RADIUS, cellToPoint } from '../core/hex';
import type { Layout } from './layout';
import { THEME } from './theme';

/** How far the comb grows past the board, in cells. */
const REACH = 26;

/** A repeatable scatter in 0..1. */
const scatter = (q: number, r: number): number => {
  const v = Math.sin(q * 127.1 + r * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** The table: one flat colour, with the board's own comb growing on towards the edges of the screen. */
export class Background {
  readonly root = new Container({ eventMode: 'none' });
  private readonly comb = new Graphics();

  constructor() {
    this.root.addChild(this.comb);
  }

  setLayout({ width, height, board, hexSize }: Layout): void {
    this.comb.clear();
    for (let r = -REACH; r <= REACH; r++) {
      for (let q = -REACH; q <= REACH; q++) {
        const distance = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
        // Bare around the board, then denser the further out it is.
        const grown = (distance - BOARD_RADIUS - 3) / 9;
        if (scatter(q, r) > grown) continue;
        const { x, y } = cellToPoint({ q, r }, hexSize);
        const at = { x: board.x + x, y: board.y + y };
        if (at.x < -hexSize || at.x > width + hexSize || at.y < -hexSize || at.y > height + hexSize) continue;
        this.comb.roundPoly(at.x, at.y, hexSize * 0.93, 6, hexSize * 0.2);
      }
    }
    this.comb.fill(THEME.comb);
  }
}
