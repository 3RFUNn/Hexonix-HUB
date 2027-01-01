import { gsap } from 'gsap';
import { Container, Sprite } from 'pixi.js';
import type { Multiplier } from '../core/types';
import type { Layout, Point } from '../view/layout';
import type { Actor } from './actors';
import { BIG_DROP_SIZE, bigDropTexture, pictures } from './atlas';
import { type Brush, splash, trail } from './bursts';
import { label } from './labels';
import { clamp, type Remap } from './stage';

const FLIGHT = 0.45;

/** In the new layout a tray target is that tray's new centre, not a scaled board position. */
const newTarget = (to: Point, { previous, layout }: Remap): Point => {
  const distance = (i: number): number => {
    const center = previous.trays[i]?.center ?? to;
    return Math.hypot(center.x - to.x, center.y - to.y);
  };
  const nearest = [0, 1, 2].reduce((best, i) => (distance(i) < distance(best) ? i : best));
  return layout.trays[nearest]?.center ?? to;
};

/** The glowing drop that carries "3×" to its tray. */
export const multiplierDrop = (
  layer: Container,
  brush: () => Brush,
  layout: Layout,
  from: Point,
  to: Point,
  multiplier: Multiplier,
): Actor => {
  const diameter = clamp(layout.hexSize * 2.9, 56, 130);
  const holder = new Container();
  const halo = new Sprite({ texture: pictures().glow, anchor: 0.5, tint: '#ffb028' });
  halo.setSize(diameter * 2.1);
  halo.blendMode = 'add';
  const body = new Sprite({ texture: bigDropTexture(), anchor: 0.5 });
  body.scale.set(diameter / BIG_DROP_SIZE);
  const text = label(`${multiplier}×`, diameter * 0.58, '#ffffff');
  text.y = diameter * 0.03;
  holder.addChild(halo, body, text);
  holder.position.set(from.x, from.y);
  layer.addChild(holder);

  let start = from;
  let end = to;
  let bend: Point;
  let width = layout.width;
  const aim = (): void => {
    const side = end.x >= start.x ? -1 : 1;
    bend = {
      x: clamp((start.x + end.x) / 2 + side * diameter * 1.6, diameter, width - diameter),
      y: Math.max(diameter, Math.min(start.y, end.y) - diameter * 0.8),
    };
  };
  aim();

  let dropped = from;
  const progress = { t: 0 };
  const move = (): void => {
    const t = progress.t;
    const along = (a: number, b: number, c: number): number =>
      (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;
    const at = { x: along(start.x, bend.x, end.x), y: along(start.y, bend.y, end.y) };
    holder.position.set(at.x, at.y);
    const { size } = brush();
    // Spaced by distance, so the trail is even at any frame rate.
    const gap = size * 0.4;
    const travelled = Math.hypot(at.x - dropped.x, at.y - dropped.y);
    for (let d = gap; d <= travelled; d += gap) {
      const k = d / travelled;
      trail(brush(), { x: dropped.x + (at.x - dropped.x) * k, y: dropped.y + (at.y - dropped.y) * k });
    }
    if (travelled >= gap) dropped = at;
  };

  const timeline = gsap
    .timeline()
    .from(holder.scale, { x: 0.2, y: 0.2, duration: 0.16, ease: 'back.out(2)' }, 0)
    .to(progress, { t: 1, duration: FLIGHT, ease: 'power1.inOut', onUpdate: move }, 0)
    .call(() => splash(brush(), end), [], FLIGHT)
    .to(holder.scale, { x: 1.35, y: 0.6, duration: 0.07 }, FLIGHT)
    .to(holder.scale, { x: 0.5, y: 0.5, duration: 0.14, ease: 'power2.in' }, FLIGHT + 0.07)
    .to(holder, { alpha: 0, duration: 0.14 }, FLIGHT + 0.07);
  return {
    timeline,
    dispose: () => holder.destroy({ children: true }),
    relayout: (remap) => {
      start = remap.point(start);
      dropped = remap.point(dropped);
      end = newTarget(end, remap);
      width = remap.layout.width;
      aim();
      move();
    },
  };
};
