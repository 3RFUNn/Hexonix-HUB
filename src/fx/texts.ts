import { gsap } from 'gsap';
import { Container } from 'pixi.js';
import type { Layout, Point } from '../view/layout';
import { THEME } from '../view/theme';
import type { Actor } from './actors';
import { fitScale, inside, label } from './labels';
import { clamp } from './stage';

export interface Motion {
  readonly layout: Layout;
  readonly reduced: boolean;
}

const bannerSize = (layout: Layout): number =>
  clamp(Math.min(layout.width * 0.145, layout.hexSize * 2.8), 32, 88);

/** The lowest edge of the combo banner, so that points do not land on it. */
export const bannerBottom = (layout: Layout): number => layout.banner.y + bannerSize(layout) * 0.75;

/** "+5": rises a little and fades. */
export const smallScore = (
  layer: Container,
  at: Point,
  points: number,
  { layout, reduced }: Motion,
): Actor => {
  const size = clamp(layout.hexSize * 1.35, 28, 52);
  const text = label(`+${points}`, size, THEME.cream);
  const rise = size * (reduced ? 0.5 : 1.3);
  const holder = new Container();
  holder.addChild(text);
  const spot = inside(at, text.width, size + rise * 2, layout);
  holder.position.set(spot.x, spot.y);
  layer.addChild(holder);
  const timeline = gsap
    .timeline()
    .from(text.scale, { x: 0.4, y: 0.4, duration: 0.18, ease: 'back.out(2)' }, 0)
    .to(text, { y: -rise, duration: 0.8, ease: 'power2.out' }, 0)
    .to(text, { alpha: 0, duration: 0.3, ease: 'power1.in' }, 0.5);
  return {
    timeline,
    dispose: () => holder.destroy({ children: true }),
    relayout: ({ point, scale }) => {
      const moved = point(holder.position);
      holder.position.set(moved.x, moved.y);
      holder.scale.set(holder.scale.x * scale);
    },
  };
};

/** "+1,520" with an optional streak line beneath it. */
export const bigScore = (
  layer: Container,
  at: Point,
  points: number,
  streak: number,
  minY: number,
  { layout, reduced }: Motion,
): Actor => {
  const growth = 1 + clamp(Math.log10(points / 100) * 0.32, 0, 0.55);
  const size = clamp(layout.hexSize * 1.6, 34, 66) * growth;
  const holder = new Container();
  const body = new Container();
  const text = label(`+${points.toLocaleString('en-US')}`, size, THEME.cream);
  body.addChild(text);
  if (streak >= 2) {
    const line = label(`Streak ${streak}`, size * 0.56, THEME.gold, 0.24);
    line.y = size * 0.8;
    body.addChild(line);
  }
  holder.addChild(body);
  const rise = size * (reduced ? 0.25 : 0.7);
  const fit = fitScale(text.width, layout, 1.2);
  const height = size * (streak >= 2 ? 2.4 : 1.4) * fit;
  const spot = inside(
    { x: at.x, y: Math.max(at.y, minY + size * 0.6 + rise) },
    text.width * fit * 1.15,
    height,
    layout,
  );
  holder.position.set(spot.x, spot.y);
  holder.scale.set(fit);
  body.alpha = 0;
  layer.addChild(holder);
  const timeline = gsap
    .timeline({ delay: 0.16 })
    .set(body, { alpha: 1 }, 0)
    .from(body.scale, { x: 0.3, y: 0.3, duration: 0.32, ease: reduced ? 'power2.out' : 'back.out(2.6)' }, 0)
    .to(body, { y: -rise, duration: 1.15, ease: 'power2.out' }, 0)
    .to(body, { alpha: 0, duration: 0.3, ease: 'power1.in' }, 0.9);
  return {
    timeline,
    dispose: () => holder.destroy({ children: true }),
    relayout: (remap) => {
      const moved = inside(remap.point(holder.position), text.width * fit, height, remap.layout);
      holder.position.set(moved.x, moved.y);
      holder.scale.set(fitScale(text.width, remap.layout, 1.2));
    },
  };
};

/** "2 lines ×2": pops in at the top, tilted. */
export const comboBanner = (layer: Container, lines: number, { layout, reduced }: Motion): Actor => {
  const size = bannerSize(layout);
  const holder = new Container();
  const text = label(`${lines} lines ×${lines}`, size, THEME.gold, 0.26);
  holder.addChild(text);
  const place = (next: Layout): void => {
    const resize = bannerSize(next) / size;
    const fit = fitScale(text.width * resize, next, 1.22) * resize;
    const spot = inside(next.banner, text.width * fit * 1.18, text.height * fit * 1.18, next);
    holder.position.set(spot.x, spot.y);
    holder.scale.set(fit);
  };
  place(layout);
  text.rotation = -0.065;
  text.alpha = 0;
  layer.addChild(holder);
  const timeline = gsap
    .timeline({ delay: 0.08 })
    .to(text, { alpha: 1, duration: 0.08 }, 0)
    .from(text.scale, { x: 0.25, y: 0.25, duration: 0.45, ease: reduced ? 'power2.out' : 'back.out(2.8)' }, 0)
    .to(text, { alpha: 0, duration: 0.28, ease: 'power1.in' }, 1.15)
    .to(text, { y: -size * (reduced ? 0.1 : 0.45), duration: 0.28, ease: 'power1.in' }, 1.15);
  if (!reduced) timeline.from(text, { rotation: -0.2, duration: 0.45, ease: 'back.out(3)' }, 0);
  return {
    timeline,
    dispose: () => holder.destroy({ children: true }),
    relayout: (remap) => place(remap.layout),
  };
};
