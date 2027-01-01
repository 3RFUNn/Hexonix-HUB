import { gsap } from 'gsap';
import { type Container, NineSliceSprite, Text } from 'pixi.js';
import type { Layout } from '../view/layout';
import { FONT_DISPLAY, THEME } from '../view/theme';
import type { Actor } from './actors';
import { VIGNETTE_BORDER, vignetteTexture } from './atlas';
import type { Motion } from './texts';

/** The warm red edge pulse of the last seconds. */
export const edgePulse = (layer: Container, secondsLeft: number, { layout, reduced }: Motion): Actor => {
  const border = VIGNETTE_BORDER;
  const vignette = new NineSliceSprite({
    texture: vignetteTexture(),
    leftWidth: border,
    rightWidth: border,
    topHeight: border,
    bottomHeight: border,
    alpha: 0,
  });
  const cover = (next: Layout): void => {
    // The glow is a share of the shorter side, the same on all four edges.
    const scale = (Math.min(next.width, next.height) * 0.22) / border;
    vignette.scale.set(scale);
    vignette.width = next.width / scale;
    vignette.height = next.height / scale;
  };
  cover(layout);
  layer.addChild(vignette);
  const peak = secondsLeft <= 5 ? 0.68 : 0.48;
  const timeline = gsap.timeline();
  if (reduced) {
    // Held for just over a second, so that one call per second reads as a steady tint.
    vignette.alpha = 0.35;
    timeline.to(vignette, { alpha: 0.35, duration: 1.05 });
  } else {
    timeline
      .to(vignette, { alpha: peak, duration: 0.18, ease: 'power2.out' })
      .to(vignette, { alpha: 0, duration: 0.75, ease: 'power1.in' });
  }
  return {
    timeline,
    dispose: () => vignette.destroy(),
    relayout: (remap) => cover(remap.layout),
  };
};

/** The large faint number over the board in the last five seconds. */
export const ghostNumber = (layer: Container, secondsLeft: number, { layout, reduced }: Motion): Actor => {
  const size = layout.hexSize * 9;
  const text = new Text({
    text: String(secondsLeft),
    anchor: 0.5,
    alpha: 0,
    style: {
      fontFamily: FONT_DISPLAY,
      fontSize: size,
      fill: THEME.ringUrgent,
      stroke: { color: THEME.ink, width: size * 0.03, join: 'round' },
      padding: Math.ceil(size * 0.2),
    },
  });
  text.position.set(layout.board.x, layout.board.y);
  layer.addChild(text);
  const timeline = gsap
    .timeline()
    .to(text, { alpha: 0.34, duration: 0.14 }, 0)
    .to(text, { alpha: 0, duration: 0.45, ease: 'power1.in' }, 0.5);
  if (!reduced) timeline.from(text.scale, { x: 1.35, y: 1.35, duration: 0.5, ease: 'power3.out' }, 0);
  return {
    timeline,
    dispose: () => text.destroy(),
    relayout: ({ layout: next, scale }) => {
      text.position.set(next.board.x, next.board.y);
      text.scale.set(text.scale.x * scale);
    },
  };
};

/** A light, quickly dying shake of one container. */
export const shake = (target: Container, strength: number): Actor => {
  const progress = { t: 0 };
  const timeline = gsap.timeline({ delay: 0.2 }).to(progress, {
    t: 1,
    duration: 0.36,
    ease: 'none',
    onUpdate: () => {
      const left = (1 - progress.t) ** 2 * strength;
      target.position.set(Math.sin(progress.t * 38) * left, Math.cos(progress.t * 31) * left * 0.7);
    },
  });
  return { timeline, dispose: () => target.position.set(0, 0) };
};
