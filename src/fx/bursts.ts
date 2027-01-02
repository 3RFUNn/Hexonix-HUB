import type { ColorId } from '../core/types';
import type { Point } from '../view/layout';
import { dropOf, hexOf, type Picture } from './atlas';
import type { Particles } from './particles';

/** The particle recipes. `size` is the board's cell radius; `amount` thins them for reduced motion. */
export interface Brush {
  readonly particles: Particles;
  readonly size: number;
  readonly amount: number;
  /** Scales how far things fly. */
  readonly reach: number;
}

const between = (low: number, high: number): number => low + Math.random() * (high - low);

const times = (count: number, { amount }: Brush, each: (i: number, n: number) => void): void => {
  const n = Math.max(1, Math.round(count * amount));
  for (let i = 0; i < n; i++) each(i, n);
};

/** A direction spread evenly round the circle, with a little wobble. */
const around = (i: number, n: number): { x: number; y: number } => {
  const angle = ((i + Math.random() * 0.8) / n) * Math.PI * 2;
  return { x: Math.cos(angle), y: Math.sin(angle) };
};

export const puff = (brush: Brush, at: Point, color: ColorId): void => {
  const { particles, size, reach } = brush;
  particles.shine({ picture: 'glow', ...at, size: size * 1.8, life: 0.3, alpha: 0.32, tint: '#ffe6a8' });
  times(7, brush, (i, n) => {
    const way = around(i, n);
    const speed = size * between(2, 4.5) * reach;
    particles.emit({
      picture: i % 3 === 0 ? 'cream' : dropOf(color),
      x: at.x + way.x * size * 0.7,
      y: at.y + way.y * size * 0.7,
      vx: way.x * speed,
      vy: way.y * speed - size,
      gravity: size * 7,
      drag: 3,
      size: size * between(0.28, 0.5),
      life: between(0.35, 0.55),
    });
  });
};

export const burst = (brush: Brush, at: Point, color: ColorId): void => {
  const { particles, size, reach } = brush;
  particles.shine({ picture: 'glow', ...at, size: size * 2.8, life: 0.28, alpha: 0.65, tint: '#ffd36a' });
  times(11, brush, (i, n) => {
    const way = around(i, n);
    const speed = size * between(3.5, 10) * reach;
    const picture: Picture = i % 3 === 0 ? 'gold' : i === 7 ? 'cream' : dropOf(color);
    particles.emit({
      picture,
      x: at.x + way.x * size * 0.25,
      y: at.y + way.y * size * 0.25,
      vx: way.x * speed,
      vy: way.y * speed - size * 5 * reach,
      gravity: size * 26 * reach,
      drag: 1.6,
      size: size * (i < 3 ? between(0.5, 0.72) : between(0.22, 0.42)),
      life: between(0.45, 0.68),
      streak: true,
    });
  });
  times(3, brush, (i, n) => {
    const way = around(i, n);
    const speed = size * between(2, 5) * reach;
    particles.shine({
      picture: 'star',
      x: at.x + way.x * size * 0.4,
      y: at.y + way.y * size * 0.4,
      vx: way.x * speed,
      vy: way.y * speed,
      drag: 3,
      spin: between(-4, 4),
      size: size * between(0.5, 1),
      delay: between(0, 0.1),
      life: between(0.3, 0.5),
    });
  });
};

export const trail = (brush: Brush, at: Point): void => {
  const { particles, size } = brush;
  particles.shine({ picture: 'glow', ...at, size: size * 1.2, life: 0.22, alpha: 0.5, tint: '#ffc043' });
  if (Math.random() > brush.amount) return;
  particles.emit({
    picture: 'gold',
    x: at.x + between(-0.4, 0.4) * size,
    y: at.y + between(-0.4, 0.4) * size,
    gravity: size * 5,
    size: size * between(0.18, 0.4),
    life: between(0.18, 0.32),
  });
};

export const splash = (brush: Brush, at: Point): void => {
  const { particles, size, reach } = brush;
  particles.shine({ picture: 'glow', ...at, size: size * 3.4, life: 0.3, alpha: 0.7, tint: '#ffd36a' });
  times(18, brush, (i, n) => {
    const way = around(i, n);
    const speed = size * between(3, 8) * reach;
    particles.emit({
      picture: i % 4 === 0 ? 'cream' : 'gold',
      ...at,
      vx: way.x * speed,
      vy: way.y * speed * 0.7 - size * 4 * reach,
      gravity: size * 24 * reach,
      drag: 2,
      size: size * between(0.16, 0.42),
      life: between(0.3, 0.5),
      streak: true,
    });
  });
};

/** About three seconds of drops and confetti falling over the whole width. */
export const shower = (brush: Brush, width: number, height: number): void => {
  const { particles, size, reach } = brush;
  times(190, brush, (i, n) => {
    const confetti = i % 5 < 3;
    const color = (i % 4) as ColorId;
    const delay = (i / n) * 1.8 + between(0, 0.1);
    const fall = (height / 1.9) * between(0.6, 1) * (0.5 + reach / 2);
    particles.emit({
      picture: confetti ? (i % 10 === 0 ? 'hexGold' : hexOf(color)) : i % 2 ? 'gold' : dropOf(color),
      x: between(0, width),
      y: -size,
      vx: between(-1.5, 1.5) * size * reach,
      vy: fall,
      gravity: fall * 0.35,
      size: size * (confetti ? between(0.55, 0.95) : between(0.25, 0.46)),
      spin: confetti ? between(-2.5, 2.5) : 0,
      flutter: confetti ? between(0.4, 1.1) * reach : 0,
      delay,
      life: between(1.4, 1.9),
    });
    if (i % 7 === 0) {
      particles.shine({
        picture: 'star',
        x: between(0, width),
        y: between(0, height * 0.6),
        size: size * between(0.35, 0.7),
        spin: between(-2, 2),
        delay,
        life: 0.5,
      });
    }
  });
};
