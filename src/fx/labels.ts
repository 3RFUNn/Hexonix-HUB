import { Text } from 'pixi.js';
import type { Layout, Point } from '../view/layout';
import { FONT_DISPLAY, THEME } from '../view/theme';
import { clamp } from './stage';

const EDGE = 8;

/** Display lettering with an ink outline, centred on its origin. */
export const label = (text: string, size: number, fill: string, outline = 0.22): Text =>
  new Text({
    text,
    anchor: 0.5,
    style: {
      fontFamily: FONT_DISPLAY,
      fontSize: size,
      fill,
      stroke: { color: THEME.ink, width: size * outline, join: 'round' },
      dropShadow: { color: '#1c0d00', alpha: 0.35, distance: size * 0.08, angle: Math.PI / 2 },
      padding: Math.ceil(size * 0.3),
    },
  });

/** The scale at which something `width` wide, growing up to `overshoot` times, stays on screen. */
export const fitScale = (width: number, layout: Layout, overshoot = 1): number =>
  Math.min(1, (layout.width - EDGE * 2) / (width * overshoot));

/** The nearest point where a box of this size is fully on screen. */
export const inside = (at: Point, width: number, height: number, layout: Layout): Point => ({
  x: clamp(at.x, width / 2 + EDGE, layout.width - width / 2 - EDGE),
  y: clamp(at.y, height / 2 + EDGE, layout.height - height / 2 - EDGE),
});
