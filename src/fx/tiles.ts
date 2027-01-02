import { gsap } from 'gsap';
import { type Container, Sprite } from 'pixi.js';
import type { DetachedTile } from '../contracts';
import type { ClearedLine } from '../core/types';
import { TileNode, tileGlowTexture } from '../view/tiles';
import type { Actor } from './actors';
import type { Remap } from './stage';

const STEP = 0.03;
const LINE_STAGGER = 0.07;
const HOLD = 0.2;

/** When each cell lights up: a wave running along every line, the first line to reach it wins. */
export const waveDelays = (lines: readonly ClearedLine[]): Map<number, number> => {
  const delays = new Map<number, number>();
  lines.forEach((line, k) => {
    line.cells.forEach((cell, i) => {
      const delay = k * LINE_STAGGER + i * STEP;
      delays.set(cell, Math.min(delay, delays.get(cell) ?? delay));
    });
  });
  return delays;
};

/** One tile turns white-gold, swells and gives way to `burst`. */
export const popTile = (
  layer: Container,
  { node, color }: DetachedTile,
  delay: number,
  size: number,
  reduced: boolean,
  burst: (x: number, y: number, color: DetachedTile['color']) => void,
): Actor => {
  const flash = new Sprite({ texture: tileGlowTexture(size), anchor: 0.5, tint: '#fff1c2', alpha: 0 });
  node.addChild(flash);
  layer.addChild(node);
  const swell = reduced ? 1.06 : 1.2;
  const timeline = gsap
    .timeline({ delay })
    .to(flash, { alpha: 0.96, duration: 0.07, ease: 'power1.out' }, 0)
    .to(node.scale, { x: swell, y: swell, duration: HOLD * 0.75, ease: 'back.out(3)' }, 0)
    .to(node.scale, { x: 0.7, y: 0.7, duration: HOLD * 0.25, ease: 'power2.in' }, HOLD * 0.75)
    .call(() => burst(node.x, node.y, color), [], HOLD);
  return {
    timeline,
    dispose: () => node.destroy({ children: true }),
    relayout: ({ point, layout }: Remap) => {
      const moved = point(node.position);
      node.position.set(moved.x, moved.y);
      // The old size's pictures are about to be freed.
      if (node instanceof TileNode) node.resize(layout.hexSize);
      flash.texture = tileGlowTexture(layout.hexSize);
    },
  };
};
