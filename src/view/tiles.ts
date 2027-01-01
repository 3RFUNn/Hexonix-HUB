import { CanvasSource, Container, Sprite, Texture } from 'pixi.js';
import type { ColorId, Multiplier, Tile } from '../core/types';
import { FONT_DISPLAY, TILE_COLORS } from './theme';

/** Tiles are drawn once per colour and size on a canvas, then shown as sprites: sharp and cheap. */

const PAD = 1.3;
const textures = new Map<string, Texture>();

const pixelRatio = (): number => Math.min(3, Math.max(1, globalThis.devicePixelRatio || 1));

/** Traces a pointy-top hexagon with rounded corners. `size` is the distance to a sharp corner. */
export const traceHex = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  round = size * 0.2,
): void => {
  const corner = (i: number): [number, number] => {
    const angle = (Math.PI / 3) * i - Math.PI / 2;
    return [cx + size * Math.cos(angle), cy + size * Math.sin(angle)];
  };
  const [ax, ay] = corner(0);
  const [bx, by] = corner(5);
  ctx.beginPath();
  ctx.moveTo((ax + bx) / 2, (ay + by) / 2);
  for (let i = 0; i < 6; i++) {
    const [x, y] = corner(i);
    const [nx, ny] = corner(i + 1);
    ctx.arcTo(x, y, (x + nx) / 2, (y + ny) / 2, round);
    ctx.lineTo((x + nx) / 2, (y + ny) / 2);
  }
  ctx.closePath();
};

/** Draws on a canvas once and keeps the result. `half` is half the picture's side in CSS pixels. */
const bake = (key: string, half: number, draw: (ctx: CanvasRenderingContext2D) => void): Texture => {
  const ratio = pixelRatio();
  const id = `${key}@${ratio}`;
  const known = textures.get(id);
  if (known) return known;
  const canvas = document.createElement('canvas');
  const side = Math.ceil(half * 2 * ratio);
  canvas.width = side;
  canvas.height = side;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(ratio, 0, 0, ratio, side / 2, side / 2);
    draw(ctx);
  }
  const texture = new Texture({ source: new CanvasSource({ resource: canvas, resolution: ratio }) });
  textures.set(id, texture);
  return texture;
};

const sizeKey = (size: number): string => size.toFixed(2);

/** A glossy tile. `size` is the corner radius of the CELL; the tile leaves a thin gap around itself. */
export const tileTexture = (color: ColorId, size: number): Texture =>
  bake(`tile|${sizeKey(size)}|${color}`, size * PAD, (ctx) => {
    const { light, base, dark } = TILE_COLORS[color];
    const s = size * 0.93;
    const vertical = (from: string, to: string, half: number): CanvasGradient => {
      const gradient = ctx.createLinearGradient(0, -half, 0, half);
      gradient.addColorStop(0, from);
      gradient.addColorStop(1, to);
      return gradient;
    };
    traceHex(ctx, 0, s * 0.13, s);
    ctx.fillStyle = dark;
    ctx.fill();
    traceHex(ctx, 0, -s * 0.03, s * 0.985);
    ctx.fillStyle = vertical(light, base, s);
    ctx.fill();
    traceHex(ctx, 0, -s * 0.03, s * 0.74);
    ctx.fillStyle = vertical(base, light, s * 0.7);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-s * 0.3, -s * 0.5, s * 0.17, s * 0.08, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fill();
  });

/** The same outline in plain white, for flashes and glows. Tint it. */
export const tileGlowTexture = (size: number): Texture =>
  bake(`glow|${sizeKey(size)}`, size * PAD, (ctx) => {
    traceHex(ctx, 0, size * 0.03, size * 0.95);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  });

const labelTexture = (color: ColorId, multiplier: Multiplier, size: number): Texture =>
  bake(`label|${sizeKey(size)}|${color}|${multiplier}`, size, (ctx) => {
    const text = `${multiplier}×`;
    ctx.font = `${size * 0.84}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.2;
    ctx.strokeStyle = TILE_COLORS[color].dark;
    ctx.strokeText(text, 0, size * 0.05);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, 0, size * 0.05);
  });

/** One tile on screen, centred on its own origin, with its multiplier printed on it. Never rotate it. */
export class TileNode extends Container {
  private readonly face = new Sprite({ anchor: 0.5 });
  private readonly badge = new Sprite({ anchor: 0.5 });

  constructor(
    readonly tile: Tile,
    size: number,
  ) {
    super();
    this.addChild(this.face, this.badge);
    this.resize(size);
  }

  /** Redraws at a new cell size, so it stays sharp. */
  resize(size: number): void {
    this.face.texture = tileTexture(this.tile.color, size);
    this.badge.visible = this.tile.multiplier > 1;
    if (this.badge.visible) {
      this.badge.texture = labelTexture(this.tile.color, this.tile.multiplier, size);
    }
  }
}

/** Frees the pictures of sizes no longer in use. Call after every part has taken the new layout. */
export const pruneTileTextures = (sizesInUse: readonly number[]): void => {
  const keep = new Set(sizesInUse.map(sizeKey));
  const ratio = `@${pixelRatio()}`;
  for (const [id, texture] of textures) {
    const size = id.split('|')[1]?.split('@')[0] ?? '';
    if (keep.has(size) && id.endsWith(ratio)) continue;
    // Not destroy(): the renderer may still hold it for a frame, and then loads it again by itself.
    texture.source.unload();
    textures.delete(id);
  }
};

/** Canvas text needs the font to be ready first. */
export const loadFonts = async (): Promise<void> => {
  try {
    await Promise.all([
      document.fonts.load(`40px ${FONT_DISPLAY}`, '0123456789×'),
      document.fonts.load('500 16px "Vazirmatn Variable"', 'abc'),
    ]);
  } catch {
    // The system font is used instead.
  }
};
