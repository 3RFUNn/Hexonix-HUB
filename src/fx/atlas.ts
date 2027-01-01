import { CanvasSource, Rectangle, Texture } from 'pixi.js';
import type { ColorId } from '../core/types';
import { THEME, TILE_COLORS, type TilePalette } from '../view/theme';
import { traceHex } from '../view/tiles';

/** Every particle picture lives in one canvas, so a whole burst is a single draw call. */
const CELL = 64;
const COLUMNS = 4;
const RATIO = 2;
/** Visible diameter of a droplet or confetti hexagon inside its cell. */
export const SHAPE_SIZE = 52;

const GOLD: TilePalette = { light: '#ffeaa6', base: '#ffb628', dark: '#c47400' };
const CREAM: TilePalette = { light: '#ffffff', base: '#fff3d0', dark: '#ffcf6a' };

type Draw = (ctx: CanvasRenderingContext2D) => void;

const radial = (ctx: CanvasRenderingContext2D, radius: number, stops: [number, string][]): void => {
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
};

const shine = (ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, alpha: number): void => {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, rx * 0.62, -0.7, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  ctx.fill();
};

const drop =
  ({ light, base, dark }: TilePalette): Draw =>
  (ctx) => {
    const r = SHAPE_SIZE / 2;
    const body = ctx.createRadialGradient(-r * 0.25, -r * 0.35, r * 0.1, 0, 0, r);
    body.addColorStop(0, light);
    body.addColorStop(0.62, base);
    body.addColorStop(1, dark);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.74, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.lineWidth = r * 0.14;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.stroke();
    shine(ctx, -r * 0.34, -r * 0.4, r * 0.3, 0.92);
  };

const confetti =
  ({ light, base, dark }: TilePalette): Draw =>
  (ctx) => {
    const r = SHAPE_SIZE / 2;
    traceHex(ctx, 0, 3, r - 2);
    ctx.fillStyle = dark;
    ctx.fill();
    const face = ctx.createLinearGradient(0, -r, 0, r);
    face.addColorStop(0, light);
    face.addColorStop(1, base);
    traceHex(ctx, 0, -1, r - 2);
    ctx.fillStyle = face;
    ctx.fill();
    shine(ctx, -r * 0.3, -r * 0.42, r * 0.2, 0.75);
  };

const glow: Draw = (ctx) => {
  radial(ctx, CELL / 2, [
    [0, 'rgba(255,255,255,1)'],
    [0.3, 'rgba(255,255,255,0.55)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
};

const star: Draw = (ctx) => {
  radial(ctx, CELL * 0.3, [
    [0, 'rgba(255,245,200,0.8)'],
    [1, 'rgba(255,220,120,0)'],
  ]);
  const long = CELL * 0.47;
  const waist = CELL * 0.05;
  ctx.beginPath();
  ctx.moveTo(0, -long);
  ctx.quadraticCurveTo(waist, -waist, long, 0);
  ctx.quadraticCurveTo(waist, waist, 0, long);
  ctx.quadraticCurveTo(-waist, waist, -long, 0);
  ctx.quadraticCurveTo(-waist, -waist, 0, -long);
  ctx.fillStyle = '#fffbe8';
  ctx.fill();
};

const PICTURES = {
  drop0: drop(TILE_COLORS[0]),
  drop1: drop(TILE_COLORS[1]),
  drop2: drop(TILE_COLORS[2]),
  drop3: drop(TILE_COLORS[3]),
  gold: drop(GOLD),
  cream: drop(CREAM),
  hex0: confetti(TILE_COLORS[0]),
  hex1: confetti(TILE_COLORS[1]),
  hex2: confetti(TILE_COLORS[2]),
  hex3: confetti(TILE_COLORS[3]),
  hexGold: confetti(GOLD),
  glow,
  star,
} satisfies Record<string, Draw>;

export type Picture = keyof typeof PICTURES;

export const dropOf = (color: ColorId): Picture => `drop${color}`;
export const hexOf = (color: ColorId): Picture => `hex${color}`;

const canvasTexture = (width: number, height: number, ratio: number, draw: Draw): Texture => {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * ratio);
  canvas.height = Math.ceil(height * ratio);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(ratio, ratio);
    draw(ctx);
  }
  return new Texture({ source: new CanvasSource({ resource: canvas, resolution: ratio }) });
};

let atlas: Record<Picture, Texture> | null = null;

export const pictures = (): Record<Picture, Texture> => {
  if (atlas) return atlas;
  const names = Object.keys(PICTURES) as Picture[];
  const rows = Math.ceil(names.length / COLUMNS);
  const spot = (i: number): [number, number] => [(i % COLUMNS) * CELL, Math.floor(i / COLUMNS) * CELL];
  const sheet = canvasTexture(COLUMNS * CELL, rows * CELL, RATIO, (ctx) => {
    names.forEach((name, i) => {
      const [x, y] = spot(i);
      ctx.save();
      ctx.translate(x + CELL / 2, y + CELL / 2);
      PICTURES[name](ctx);
      ctx.restore();
    });
  });
  const entries = names.map((name, i): [Picture, Texture] => {
    const [x, y] = spot(i);
    return [name, new Texture({ source: sheet.source, frame: new Rectangle(x, y, CELL, CELL) })];
  });
  atlas = Object.fromEntries(entries) as Record<Picture, Texture>;
  return atlas;
};

const lazy = (make: () => Texture): (() => Texture) => {
  let texture: Texture | null = null;
  return () => {
    texture ??= make();
    return texture;
  };
};

export const RING_SIZE = 256;
export const ringTexture = lazy(() =>
  canvasTexture(RING_SIZE, RING_SIZE, 1, (ctx) => {
    const c = RING_SIZE / 2;
    for (const [width, alpha] of [
      [18, 0.12],
      [9, 0.3],
      [3, 1],
    ] as const) {
      ctx.beginPath();
      ctx.arc(c, c, c - 12, 0, Math.PI * 2);
      ctx.lineWidth = width;
      ctx.strokeStyle = `rgba(255,243,208,${alpha})`;
      ctx.stroke();
    }
  }),
);

/** The large droplet that carries a multiplier, sharp at its full size. */
export const BIG_DROP_SIZE = 128;
export const bigDropTexture = lazy(() =>
  canvasTexture(BIG_DROP_SIZE, BIG_DROP_SIZE, RATIO, (ctx) => {
    ctx.translate(BIG_DROP_SIZE / 2, BIG_DROP_SIZE / 2);
    const r = BIG_DROP_SIZE / 2 - 4;
    const body = ctx.createRadialGradient(-r * 0.2, -r * 0.3, r * 0.1, 0, 0, r);
    body.addColorStop(0, GOLD.light);
    body.addColorStop(0.6, GOLD.base);
    body.addColorStop(1, GOLD.dark);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = THEME.ink;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r - 7, 0, Math.PI * 2);
    ctx.lineWidth = 5;
    ctx.strokeStyle = THEME.cream;
    ctx.stroke();
    shine(ctx, -r * 0.42, -r * 0.48, r * 0.24, 0.9);
  }),
);

/** Width of the glowing border inside the vignette picture; the middle stays clear and may stretch. */
export const VIGNETTE_BORDER = 96;

export const vignetteTexture = lazy(() =>
  canvasTexture(256, 256, 1, (ctx) => {
    const picture = ctx.createImageData(256, 256);
    const depth = (v: number): number => Math.max(0, VIGNETTE_BORDER - Math.min(v, 255 - v));
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const t = Math.min(1, Math.hypot(depth(x), depth(y)) / VIGNETTE_BORDER);
        picture.data.set([255, 84, 48, Math.round(235 * t ** 2.6)], (y * 256 + x) * 4);
      }
    }
    ctx.putImageData(picture, 0, 0);
  }),
);
