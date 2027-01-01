import { CanvasSource, Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { Layout } from './layout';
import { THEME } from './theme';

/** Big comb outlines as [x, y, radius]: x and y as parts of the screen, radius of its mean side. */
const COMBS: readonly (readonly [number, number, number])[] = [
  [0.02, 0.07, 0.2],
  [0.97, 0.21, 0.27],
  [0.01, 0.73, 0.31],
  [0.95, 0.85, 0.23],
  [0.48, 0.99, 0.15],
  [0.72, 0.02, 0.09],
];
const MOTES = 20;
const MOTE_COLORS: readonly string[] = [THEME.gold, THEME.amber, THEME.ringStart];

/** A repeatable scatter in 0..1. */
const scatter = (n: number): number => {
  const v = Math.sin(n * 91.7 + 13.1) * 43758.5453;
  return v - Math.floor(v);
};

const canvasTexture = (
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): Texture => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx);
  return new Texture({ source: new CanvasSource({ resource: canvas }) });
};

const skyTexture = (width: number, height: number): Texture =>
  canvasTexture(width, height, (ctx) => {
    const x = width / 2;
    const y = height * 0.44;
    const sky = ctx.createRadialGradient(x, y, 0, x, y, Math.hypot(x, height - y));
    sky.addColorStop(0, THEME.skyCenter);
    sky.addColorStop(0.55, THEME.skyMid);
    sky.addColorStop(1, THEME.skyEdge);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    // A grain of noise hides the steps of a dark gradient.
    const picture = ctx.getImageData(0, 0, width, height);
    const data = picture.data;
    let seed = 1;
    for (let i = 0; i < data.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const grain = (seed / 2147483647) * 2 - 1;
      for (let c = 0; c < 3; c++) data[i + c] = (data[i + c] ?? 0) + grain;
    }
    ctx.putImageData(picture, 0, 0);
  });

const moteTexture = (): Texture =>
  canvasTexture(48, 48, (ctx) => {
    const fade = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
    fade.addColorStop(0, 'rgba(255,255,255,1)');
    fade.addColorStop(0.28, 'rgba(255,255,255,0.8)');
    fade.addColorStop(0.45, 'rgba(255,255,255,0.18)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 48, 48);
  });

/** The night hive behind everything: teal sky, faint combs and a few drifting motes of light. */
export class Background {
  readonly root = new Container({ eventMode: 'none' });
  private readonly sky = new Sprite();
  private readonly combs = new Graphics();
  private readonly motes = new Container();
  private width = 0;
  private height = 0;

  constructor() {
    const texture = moteTexture();
    for (let i = 0; i < MOTES; i++) {
      const mote = new Sprite({ texture, anchor: 0.5 });
      mote.tint = MOTE_COLORS[i % MOTE_COLORS.length] ?? THEME.gold;
      mote.setSize(7 + scatter(i) ** 2 * 14);
      this.motes.addChild(mote);
    }
    this.root.addChild(this.sky, this.combs, this.motes);
    this.root.onRender = () => this.drift(performance.now() / 1000);
  }

  setLayout({ width, height }: Layout): void {
    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    const old = this.sky.texture;
    this.sky.texture = skyTexture(Math.ceil(width), Math.ceil(height));
    this.sky.setSize(width, height);
    if (old !== Texture.EMPTY) old.source.unload();
    this.drawCombs();
    this.drift(performance.now() / 1000);
  }

  setReducedMotion(on: boolean): void {
    this.motes.visible = !on;
  }

  private drawCombs(): void {
    const side = Math.min(Math.sqrt(this.width * this.height), Math.min(this.width, this.height) * 1.25);
    this.combs.clear();
    // Wide screens take the same scatter on its side, so the combs stay apart.
    const wide = this.width > this.height;
    for (const [u, v, r] of COMBS) {
      const radius = r * side;
      this.combs
        .roundPoly((wide ? v : u) * this.width, (wide ? u : v) * this.height, radius, 6, radius * 0.16)
        .fill({ color: THEME.amber, alpha: 0.018 })
        .stroke({ width: Math.max(2, side * 0.007), color: THEME.amber, alpha: 0.09 });
    }
  }

  private drift(seconds: number): void {
    if (!this.motes.visible || this.height === 0) return;
    const span = this.height + 40;
    this.motes.children.forEach((mote, i) => {
      const speed = 5 + scatter(i + 40) * 9;
      const travelled = (scatter(i + 20) * span + seconds * speed) % span;
      const sway = Math.sin(seconds * (0.2 + scatter(i + 60) * 0.3) + i) * 18;
      mote.position.set(scatter(i + 80) * this.width + sway, this.height + 20 - travelled);
      mote.alpha = 0.16 + 0.22 * (0.5 + 0.5 * Math.sin(seconds * (0.5 + scatter(i + 100)) + i * 2));
    });
  }
}
