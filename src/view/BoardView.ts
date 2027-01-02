import { gsap } from 'gsap';
import { CanvasSource, Container, FillGradient, Graphics, Sprite, Texture } from 'pixi.js';
import type { DetachedTile, IBoardView } from '../contracts';
import { CELLS, cellToPoint, SQRT3 } from '../core/hex';
import type { CellIndex, ColorId, Tile } from '../core/types';
import type { Layout, Point } from './layout';
import { THEME } from './theme';
import { TileNode, tileTexture, traceHex } from './tiles';

// All in cell radii. The frame's outer edge touches BOARD_WIDTH / BOARD_HEIGHT.
const PLATE_HALF = 7.34;
const PLATE_ROUND = 1.2;
const FRAME_HALF = 7.78;
const RING_HALF = 7.56;
const RING_WIDTH = 0.3;
/** Glow around the lit band as [extra width, alpha], widest first. */
const GLOW: readonly (readonly [number, number])[] = [
  [0.46, 0.07],
  [0.3, 0.1],
  [0.14, 0.17],
];

const roundAt = (half: number): number => PLATE_ROUND + (half - PLATE_HALF);

/** A point on a rounded flat-topped hexagon, with its outward normal and the distance walked to it. */
interface Sample {
  x: number;
  y: number;
  nx: number;
  ny: number;
  d: number;
}

/** The outline clockwise from the middle of the top edge, back to where it began. */
const outline = (half: number, round: number): Sample[] => {
  const radius = (2 * half) / SQRT3;
  const inset = radius - (2 * round) / SQRT3;
  const samples: Sample[] = [{ x: 0, y: -half, nx: 0, ny: -1, d: 0 }];
  const push = (x: number, y: number, nx: number, ny: number): void => {
    const last = samples[samples.length - 1] as Sample;
    samples.push({ x, y, nx, ny, d: last.d + Math.hypot(x - last.x, y - last.y) });
  };
  for (let corner = 0; corner < 6; corner++) {
    const angle = (Math.PI / 3) * (corner - 1);
    for (let step = 0; step <= 8; step++) {
      const a = angle - Math.PI / 6 + (Math.PI / 3) * (step / 8);
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      push(inset * Math.cos(angle) + round * nx, inset * Math.sin(angle) + round * ny, nx, ny);
    }
  }
  push(0, -half, 0, -1);
  return samples;
};

/** The part of the outline from distance `from` to its end; the first sample is interpolated. */
const tail = (samples: readonly Sample[], from: number): Sample[] => {
  const index = samples.findIndex((s) => s.d > from);
  if (index < 1) return [];
  const a = samples[index - 1] as Sample;
  const b = samples[index] as Sample;
  const t = (from - a.d) / (b.d - a.d);
  const mix = (p: number, q: number): number => p + (q - p) * t;
  const first = { x: mix(a.x, b.x), y: mix(a.y, b.y), nx: mix(a.nx, b.nx), ny: mix(a.ny, b.ny), d: from };
  return [first, ...samples.slice(index)];
};

/** A filled ribbon along the samples, so translucent layers never overlap themselves. */
const band = (samples: readonly Sample[], outer: number, inner: number): number[] => {
  const points: number[] = [];
  for (const s of samples) points.push(s.x + s.nx * outer, s.y + s.ny * outer);
  for (let i = samples.length - 1; i >= 0; i--) {
    const s = samples[i] as Sample;
    points.push(s.x + s.nx * inner, s.y + s.ny * inner);
  }
  return points;
};

const pixelRatio = (): number => Math.min(3, Math.max(1, globalThis.devicePixelRatio || 1));

/** A picture drawn once on a canvas, with (0,0) in its middle. Sizes are in CSS pixels. */
const bake = (halfW: number, halfH: number, draw: (ctx: CanvasRenderingContext2D, ratio: number) => void) => {
  const ratio = Math.min(pixelRatio(), 4096 / (2 * Math.max(halfW, halfH)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(halfW * 2 * ratio);
  canvas.height = Math.ceil(halfH * 2 * ratio);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(ratio, 0, 0, ratio, canvas.width / 2, canvas.height / 2);
    draw(ctx, ratio);
  }
  return new Texture({ source: new CanvasSource({ resource: canvas, resolution: ratio }) });
};

const plateTexture = (size: number): Texture =>
  bake(9.8 * size, 9 * size, (ctx, ratio) => {
    const trace = (half: number): void => {
      ctx.beginPath();
      for (const s of outline(half * size, roundAt(half) * size)) ctx.lineTo(s.x, s.y);
      ctx.closePath();
    };
    trace(FRAME_HALF);
    ctx.shadowColor = 'rgba(0,12,14,0.6)';
    ctx.shadowBlur = size * 0.9 * ratio;
    ctx.shadowOffsetY = size * 0.35 * ratio;
    ctx.fillStyle = THEME.ringEmpty;
    ctx.fill();
    ctx.shadowColor = 'transparent';

    trace(PLATE_HALF);
    ctx.fillStyle = THEME.board;
    ctx.fill();
    const sheen = ctx.createLinearGradient(0, -PLATE_HALF * size, 0, PLATE_HALF * size);
    sheen.addColorStop(0, 'rgba(255,255,255,0.3)');
    sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(168,92,0,0.1)');
    ctx.fillStyle = sheen;
    ctx.fill();
    trace(PLATE_HALF - 0.07);
    ctx.lineWidth = size * 0.07;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.stroke();

    for (const cell of CELLS) {
      const { x, y } = cellToPoint(cell, size);
      // The cell colour sits a little low inside the shade: the rim left on top reads as a dent.
      ctx.save();
      traceHex(ctx, x, y, size * 0.93);
      ctx.fillStyle = THEME.cellShade;
      ctx.fill();
      ctx.clip();
      traceHex(ctx, x, y + size * 0.11, size * 0.93);
      ctx.fillStyle = THEME.cell;
      ctx.fill();
      ctx.restore();
    }
  });

const dotTexture = (radius: number): Texture =>
  bake(radius, radius, (ctx) => {
    const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    fade.addColorStop(0, 'rgba(255,255,255,1)');
    fade.addColorStop(0.3, 'rgba(255,255,255,0.65)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  });

const outlineTexture = (size: number): Texture =>
  bake(size * 1.3, size * 1.3, (ctx) => {
    ctx.lineJoin = 'round';
    traceHex(ctx, 0, 0, size * 0.87);
    ctx.lineWidth = size * 0.17;
    ctx.strokeStyle = 'rgba(168,92,0,0.3)';
    ctx.stroke();
    ctx.lineWidth = size * 0.1;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  });

const clearTexture = (size: number): Texture =>
  bake(size * 1.6, size * 1.6, (ctx, ratio) => {
    // Bright in the middle and at the rim, thin between, so a tile underneath keeps its colour.
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.9);
    core.addColorStop(0, 'rgba(255,250,215,0.75)');
    core.addColorStop(0.55, 'rgba(255,224,138,0.3)');
    core.addColorStop(1, 'rgba(255,190,50,0.45)');
    traceHex(ctx, 0, 0, size * 0.93);
    ctx.fillStyle = core;
    ctx.fill();
    ctx.shadowColor = THEME.glow;
    ctx.shadowBlur = size * 0.6 * ratio;
    ctx.lineWidth = size * 0.19;
    ctx.strokeStyle = THEME.ringStart;
    ctx.stroke();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = size * 0.07;
    ctx.strokeStyle = THEME.cream;
    ctx.stroke();
  });

/** The time frame around the plate. Redrawn only when the burning end has moved enough to see. */
class TimeRing {
  readonly root = new Container();
  private readonly glow = new Graphics();
  private readonly lit = new Graphics();
  private readonly spark = new Container();
  private readonly halo = new Sprite({ anchor: 0.5 });
  private readonly core = new Sprite({ anchor: 0.5 });
  private samples: Sample[] = [];
  private gradient: FillGradient | null = null;
  private size = 0;
  private fraction = 1;
  private urgent = false;
  private reduced = false;
  private drawn = '';
  private breathing: gsap.core.Tween[] = [];

  constructor() {
    this.spark.addChild(this.halo, this.core);
    this.root.addChild(this.glow, this.lit, this.spark);
  }

  resize(size: number): void {
    this.size = size;
    this.samples = outline(RING_HALF * size, roundAt(RING_HALF) * size);
    // Only its graphics memory: the renderer may still hold the old colours for a frame.
    this.gradient?.texture?.source.unload();
    this.gradient = new FillGradient({
      start: { x: 0, y: -FRAME_HALF * size },
      end: { x: 0, y: FRAME_HALF * size },
      textureSpace: 'global',
      colorStops: [
        { offset: 0, color: THEME.ringStart },
        { offset: 1, color: THEME.ringEnd },
      ],
    });
    const old = this.halo.texture;
    const dot = dotTexture(size);
    this.halo.texture = dot;
    this.core.texture = dot;
    if (old !== Texture.EMPTY) old.source.unload();
    this.halo.setSize(size * 1.9);
    this.core.setSize(size * 0.8);
    this.drawn = '';
    this.draw();
  }

  set(fraction: number, urgent: boolean): void {
    this.fraction = Math.min(1, Math.max(0, fraction));
    if (urgent !== this.urgent) {
      this.urgent = urgent;
      this.breathe();
    }
    this.draw();
  }

  setReducedMotion(on: boolean): void {
    this.reduced = on;
    this.breathe();
  }

  private breathe(): void {
    for (const tween of this.breathing) tween.kill();
    this.breathing = [];
    this.glow.alpha = 1;
    this.lit.alpha = 1;
    this.spark.scale.set(1);
    if (!this.urgent || this.reduced) return;
    const loop = { duration: 0.5, ease: 'sine.inOut', yoyo: true, repeat: -1 };
    this.breathing = [
      gsap.to(this.glow, { alpha: 0.2, ...loop }),
      gsap.to(this.lit, { alpha: 0.7, ...loop }),
      gsap.to(this.spark.scale, { x: 0.7, y: 0.7, ...loop }),
    ];
  }

  private draw(): void {
    const { size, samples } = this;
    const total = samples[samples.length - 1]?.d;
    if (!total) return;
    const burnt = total * (1 - this.fraction);
    // Steps of about two thirds of a pixel.
    const key = `${Math.round(burnt * 1.5)}|${this.urgent}`;
    if (key === this.drawn) return;
    this.drawn = key;
    this.glow.clear();
    this.lit.clear();
    const rest = this.fraction > 0 ? tail(samples, burnt) : [];
    const end = rest[0];
    this.spark.visible = end !== undefined && this.fraction < 1;
    if (!end) return;
    const half = (RING_WIDTH / 2) * size;
    const color = this.urgent ? THEME.ringUrgent : THEME.glow;
    for (const [extra, alpha] of GLOW) {
      const reach = half + (extra / 2) * size;
      this.glow.poly(band(rest, reach, -reach)).fill({ color, alpha: this.urgent ? alpha * 1.8 : alpha });
    }
    const body = this.urgent ? THEME.ringUrgent : (this.gradient ?? THEME.ringStart);
    this.lit.poly(band(rest, half, -half)).fill(body);
    // Rounds off the fixed end at the top.
    const top = samples[samples.length - 1] as Sample;
    this.lit.circle(top.x, top.y, half).fill(body);
    this.lit.poly(band(rest, half * 0.6, half * 0.05)).fill({ color: '#ffffff', alpha: 0.3 });
    this.spark.position.set(end.x, end.y);
    this.halo.tint = color;
    this.core.tint = THEME.cream;
  }
}

type Ghost = NonNullable<Parameters<IBoardView['setGhost']>[0]>;

interface GhostCell {
  readonly root: Container;
  readonly face: Sprite;
  readonly edge: Sprite;
}

export class BoardView implements IBoardView {
  readonly root = new Container({ eventMode: 'none' });
  private readonly plate = new Sprite({ anchor: 0.5 });
  private readonly ring = new TimeRing();
  private readonly tileLayer = new Container({ sortableChildren: true });
  private readonly ghostLayer = new Container();
  private readonly clearLayer = new Container();
  private readonly nodes = new Map<CellIndex, TileNode>();
  private readonly ghostCells: GhostCell[] = [];
  private readonly clearCells: Sprite[] = [];
  private edge = Texture.EMPTY;
  private flare = Texture.EMPTY;
  private ghost: Ghost | null = null;
  private pulse: gsap.core.Tween | null = null;
  private center: Point = { x: 0, y: 0 };
  private size = 0;

  constructor() {
    this.root.addChild(this.plate, this.ring.root, this.tileLayer, this.clearLayer, this.ghostLayer);
  }

  setLayout(layout: Layout): void {
    const resized = layout.hexSize !== this.size;
    this.size = layout.hexSize;
    this.center = layout.board;
    this.plate.position.set(this.center.x, this.center.y);
    this.ring.root.position.set(this.center.x, this.center.y);
    if (resized) this.redraw();
    for (const [cell, node] of this.nodes) {
      this.settle(node);
      node.resize(this.size);
      this.place(node, cell);
    }
    this.showGhost();
  }

  setTiles(tiles: readonly (Tile | null)[]): void {
    for (const cell of [...this.nodes.keys()]) this.remove(cell);
    tiles.forEach((tile, cell) => {
      if (tile) this.add(cell, tile);
    });
  }

  placeTiles(cells: readonly CellIndex[], tile: Tile): void {
    cells.forEach((cell, order) => {
      this.remove(cell);
      const node = this.add(cell, tile);
      gsap.fromTo(
        node.scale,
        { x: 1.18, y: 1.18 },
        { x: 1, y: 1, duration: 0.32, delay: order * 0.03, ease: 'back.out(3)' },
      );
    });
  }

  detachTiles(cells: readonly CellIndex[]): DetachedTile[] {
    const detached: DetachedTile[] = [];
    for (const cell of cells) {
      const node = this.nodes.get(cell);
      if (!node) continue;
      this.nodes.delete(cell);
      this.settle(node);
      node.removeFromParent();
      detached.push({ cell, color: node.tile.color, node });
    }
    return detached;
  }

  setGhost(ghost: Ghost | null): void {
    this.ghost = ghost;
    this.showGhost();
  }

  setTime(fraction: number, urgent: boolean): void {
    this.ring.set(fraction, urgent);
  }

  setReducedMotion(on: boolean): void {
    this.ring.setReducedMotion(on);
  }

  cellPosition(cell: CellIndex): Point {
    const offset = cellToPoint(CELLS[cell] ?? { q: 0, r: 0 }, this.size);
    return { x: this.center.x + offset.x, y: this.center.y + offset.y };
  }

  private add(cell: CellIndex, tile: Tile): TileNode {
    const node = new TileNode(tile, this.size);
    // Lower rows are drawn over the dark sides of the rows above.
    node.zIndex = cell;
    this.place(node, cell);
    this.nodes.set(cell, node);
    this.tileLayer.addChild(node);
    return node;
  }

  private place(node: TileNode, cell: CellIndex): void {
    const { x, y } = this.cellPosition(cell);
    node.position.set(x, y);
  }

  private settle(node: TileNode): void {
    gsap.killTweensOf(node.scale);
    node.scale.set(1);
  }

  private remove(cell: CellIndex): void {
    const node = this.nodes.get(cell);
    if (!node) return;
    this.nodes.delete(cell);
    this.settle(node);
    node.destroy({ children: true });
  }

  /** Everything whose picture depends on the cell size. */
  private redraw(): void {
    const old = [this.plate.texture, this.edge, this.flare];
    this.plate.texture = plateTexture(this.size);
    this.edge = outlineTexture(this.size);
    this.flare = clearTexture(this.size);
    for (const { face, edge } of this.ghostCells) {
      face.texture = Texture.EMPTY;
      edge.texture = this.edge;
    }
    for (const sprite of this.clearCells) sprite.texture = this.flare;
    for (const texture of old) if (texture !== Texture.EMPTY) texture.source.unload();
    this.ring.resize(this.size);
  }

  private showGhost(): void {
    if (this.size === 0) return;
    const cells = this.ghost?.cells ?? [];
    const clears = this.ghost?.clears ?? [];
    const color: ColorId = this.ghost?.color ?? 0;
    while (this.ghostCells.length < cells.length) this.ghostCells.push(this.makeGhostCell());
    this.ghostCells.forEach((item, i) => {
      const cell = cells[i];
      item.root.visible = cell !== undefined;
      if (cell === undefined) return;
      item.face.texture = tileTexture(color, this.size);
      const { x, y } = this.cellPosition(cell);
      item.root.position.set(x, y);
    });
    while (this.clearCells.length < clears.length) {
      const sprite = new Sprite({ texture: this.flare, anchor: 0.5 });
      this.clearCells.push(sprite);
      this.clearLayer.addChild(sprite);
    }
    this.clearCells.forEach((sprite, i) => {
      const cell = clears[i];
      sprite.visible = cell !== undefined;
      if (cell === undefined) return;
      const { x, y } = this.cellPosition(cell);
      sprite.position.set(x, y);
    });
    this.setPulse(clears.length > 0);
  }

  private makeGhostCell(): GhostCell {
    const root = new Container();
    const face = new Sprite({ anchor: 0.5, alpha: 0.6 });
    const edge = new Sprite({ texture: this.edge, anchor: 0.5 });
    root.addChild(face, edge);
    this.ghostLayer.addChild(root);
    return { root, face, edge };
  }

  private setPulse(on: boolean): void {
    if (on === (this.pulse !== null)) return;
    this.pulse?.kill();
    this.clearLayer.alpha = 1;
    this.pulse = on
      ? gsap.to(this.clearLayer, { alpha: 0.6, duration: 0.45, ease: 'sine.inOut', yoyo: true, repeat: -1 })
      : null;
  }
}
