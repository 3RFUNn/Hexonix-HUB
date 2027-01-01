import { gsap } from 'gsap';
import { Circle, Container, type FederatedPointerEvent, Graphics, Rectangle, Sprite, Texture } from 'pixi.js';
import type { ITrayView, TrayHooks } from '../contracts';
import { cellToPoint, rotateClockwise } from '../core/hex';
import type { Cell, Piece, SlotIndex, TraySlot } from '../core/types';
import { findAnchor, liftAt, pieceCenter, turnPoint } from './dragMath';
import type { Layout, Point } from './layout';
import { THEME } from './theme';
import { TileNode, tileGlowTexture } from './tiles';

const SLOTS: readonly SlotIndex[] = [0, 1, 2];
const SIXTH = Math.PI / 3;
const FAINT = 0.35;
const DIMMED = 0.55;
const GROW_SECONDS = 0.12;
const RETURN_SECONDS = 0.22;
const TURN_SECONDS = 0.16;
/** Finger travel before a press counts as a drag, so a tap never places a piece. */
const SLOP = 6;

/** One target at a time: GSAP spares a tween not yet started when handed more targets than it has. */
const killTweens = (...targets: object[]): void => {
  for (const target of targets) gsap.killTweensOf(target);
};

/** The tiles of one piece, centred on the piece's bounding box. Tiles move to rotate, never turn. */
class PieceNode extends Container {
  private cells: readonly Cell[];
  private turns: number;
  private readonly tiles: TileNode[] = [];
  private readonly shadows: Sprite[] = [];
  /** What is left of a running rotation: an angle to unwind and an offset to close. */
  private readonly motion = { angle: 0, x: 0, y: 0 };

  constructor(
    piece: Piece,
    private readonly size: number,
    floating = false,
  ) {
    super();
    this.cells = piece.cells;
    this.turns = piece.rotation;
    if (floating) {
      for (const _ of piece.cells) {
        const shadow = new Sprite({ texture: tileGlowTexture(size), anchor: 0.5 });
        shadow.tint = 0x000000;
        shadow.alpha = 0.22;
        this.shadows.push(shadow);
        this.addChild(shadow);
      }
    }
    for (const _ of piece.cells) {
      const tile = new TileNode({ color: piece.color, multiplier: piece.multiplier }, size);
      this.tiles.push(tile);
      this.addChild(tile);
    }
    this.sortableChildren = true;
    this.arrange();
  }

  /** Half the height of the resting shape, tiles included. */
  get halfHeight(): number {
    const ys = this.cells.map((cell) => cellToPoint(cell, this.size).y);
    return (Math.max(...ys) - Math.min(...ys)) / 2 + this.size;
  }

  rotateTo(piece: Piece): void {
    const steps = (piece.rotation - this.turns + 6) % 6;
    this.turns = piece.rotation;
    for (let i = 0; i < steps; i++) {
      const before = pieceCenter(this.cells, this.size);
      this.cells = this.cells.map(rotateClockwise);
      const after = pieceCenter(this.cells, this.size);
      const turned = turnPoint(before, SIXTH);
      this.motion.angle += SIXTH;
      const drift = turnPoint({ x: turned.x - after.x, y: turned.y - after.y }, -this.motion.angle);
      this.motion.x -= drift.x;
      this.motion.y -= drift.y;
    }
    // A whole turn looks the same as none: never spin more than once.
    this.motion.angle %= Math.PI * 2;
    gsap.killTweensOf(this.motion);
    this.arrange();
    gsap.to(this.motion, {
      angle: 0,
      x: 0,
      y: 0,
      duration: TURN_SECONDS,
      ease: 'power2.out',
      onUpdate: () => this.arrange(),
    });
  }

  /** A short gold shine over every tile. */
  flash(): void {
    for (const tile of this.tiles) {
      const shine = new Sprite({ texture: tileGlowTexture(this.size), anchor: 0.5 });
      shine.tint = THEME.gold;
      shine.blendMode = 'add';
      tile.addChild(shine);
      gsap.to(shine, {
        alpha: 0,
        duration: 0.5,
        delay: 0.08,
        ease: 'power1.in',
        onComplete: () => shine.destroy(),
      });
    }
  }

  private arrange(): void {
    const centre = pieceCenter(this.cells, this.size);
    this.cells.forEach((cell, index) => {
      const point = cellToPoint(cell, this.size);
      const turned = turnPoint({ x: point.x - centre.x, y: point.y - centre.y }, -this.motion.angle);
      const x = turned.x + this.motion.x;
      const y = turned.y + this.motion.y;
      const tile = this.tiles[index];
      tile?.position.set(x, y);
      if (tile) tile.zIndex = y;
      const shadow = this.shadows[index];
      shadow?.position.set(x, y + this.size * 0.42);
      if (shadow) shadow.zIndex = -1e6;
    });
  }

  override destroy(): void {
    killTweens(this, this.scale, this.motion);
    for (const tile of this.tiles) killTweens(...tile.children);
    super.destroy({ children: true });
  }
}

/** Hexagonal button with a clockwise arrow. */
class RotateButton extends Container {
  private readonly body = new Container();
  private readonly plate = new Graphics();
  private readonly shine = new Graphics();
  private readonly arrow = new Graphics();

  constructor() {
    super();
    this.shine.alpha = 0;
    this.body.addChild(this.plate, this.shine, this.arrow);
    this.addChild(this.body);
    this.eventMode = 'static';
    this.cursor = 'pointer';
  }

  resize(radius: number): void {
    const corner = radius * 0.18;
    this.plate
      .clear()
      .roundPoly(0, 0, radius, 6, corner)
      .fill({ color: THEME.cream, alpha: 0.09 })
      .stroke({ color: THEME.cream, alpha: 0.42, width: Math.max(1.5, radius * 0.075) });
    this.shine.clear().roundPoly(0, 0, radius, 6, corner).fill({ color: THEME.gold, alpha: 0.4 });
    const ring = radius * 0.39;
    const width = Math.max(2.5, radius * 0.13);
    const start = Math.PI * 0.08;
    const end = Math.PI * 1.68;
    const tip = turnPoint({ x: ring, y: 0 }, end);
    const along = (a: number, across: number): Point => {
      const p = turnPoint({ x: across, y: a }, end);
      return { x: tip.x + p.x, y: tip.y + p.y };
    };
    const head = radius * 0.27;
    const front = along(head, 0);
    const outer = along(-head * 0.15, head * 0.85);
    const inner = along(-head * 0.15, -head * 0.85);
    this.arrow
      .clear()
      .arc(0, 0, ring, start, end)
      .stroke({ color: THEME.cream, width, cap: 'round' })
      .poly([front.x, front.y, outer.x, outer.y, inner.x, inner.y])
      .fill(THEME.cream);
    this.hitArea = new Circle(0, 0, Math.max(22, radius * 1.1));
  }

  press(): void {
    this.settle();
    gsap.to(this.body.scale, { x: 0.86, y: 0.86, duration: 0.07, yoyo: true, repeat: 1 });
    gsap.fromTo(this.shine, { alpha: 1 }, { alpha: 0, duration: 0.3 });
    gsap.to(this.arrow, { rotation: SIXTH, duration: 0.12, yoyo: true, repeat: 1, ease: 'power2.out' });
  }

  settle(): void {
    killTweens(this.body.scale, this.shine, this.arrow);
    this.body.scale.set(1);
    this.shine.alpha = 0;
    this.arrow.rotation = 0;
  }

  override destroy(): void {
    this.settle();
    super.destroy({ children: true });
  }
}

interface Tray {
  readonly glow: Sprite;
  readonly zone: Container;
  readonly holder: Container;
  readonly button: RotateButton;
  content: TraySlot | null;
  /** The current piece at rest. */
  rest: PieceNode | null;
  /** The next piece, shown faintly while the current one is held. */
  preview: PieceNode | null;
  /** The piece on its way back. */
  flight: PieceNode | null;
}

interface Drag {
  readonly slot: SlotIndex;
  readonly pointerId: number;
  readonly mouse: boolean;
  readonly node: PieceNode;
  readonly press: Point;
  readonly from: Point & { readonly scale: number };
  readonly grow: { t: number };
  pointer: Point;
  piece: Piece;
  moved: boolean;
  anchor: Cell | null;
}

const glowTexture = (): Texture => {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,243,208,0.17)');
    gradient.addColorStop(0.55, 'rgba(255,243,208,0.08)');
    gradient.addColorStop(1, 'rgba(255,243,208,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }
  return Texture.from(canvas);
};

export class TrayView implements ITrayView {
  readonly root = new Container();
  readonly dragLayer = new Container();
  private readonly glow = glowTexture();
  private readonly trays: readonly Tray[];
  private readonly listeners = new AbortController();
  private layout: Layout | null = null;
  private drag: Drag | null = null;
  private enabled = true;

  constructor(private readonly hooks: TrayHooks) {
    this.trays = SLOTS.map((slot) => this.createTray(slot));
    this.dragLayer.eventMode = 'none';
    this.root.eventMode = 'static';
    this.root.on('globalpointermove', (event) => this.move(event));
    this.listen();
  }

  get dragging(): SlotIndex | null {
    return this.drag?.slot ?? null;
  }

  setLayout(layout: Layout): void {
    this.cancelDrag();
    this.layout = layout;
    for (const slot of SLOTS) {
      const tray = this.tray(slot);
      const { box, center, rotate } = layout.trays[slot];
      this.land(slot);
      tray.glow.position.set(center.x, center.y);
      tray.glow.setSize(box.width * 1.08, Math.min(box.height * 1.25, box.width * 1.15));
      tray.zone.hitArea = new Rectangle(box.x, box.y, box.width, box.height);
      tray.holder.position.set(center.x, center.y);
      tray.button.position.set(rotate.center.x, rotate.center.y);
      tray.button.resize(rotate.radius);
      this.build(slot);
    }
  }

  setSlots(slots: readonly [TraySlot, TraySlot, TraySlot], deal: boolean): void {
    this.cancelDrag();
    for (const slot of SLOTS) {
      this.land(slot);
      this.tray(slot).content = slots[slot];
      this.build(slot);
      const rest = this.tray(slot).rest;
      if (deal && rest) {
        gsap.from(rest.scale, { x: 0, y: 0, duration: 0.3, delay: 0.05 + slot * 0.11, ease: 'back.out(2)' });
      }
    }
  }

  refill(slot: SlotIndex, content: TraySlot): void {
    if (this.drag?.slot === slot) this.cancelDrag();
    this.land(slot);
    this.tray(slot).content = content;
    this.build(slot);
    const rest = this.tray(slot).rest;
    if (!rest) return;
    gsap.fromTo(rest, { alpha: FAINT }, { alpha: 1, duration: 0.16 });
    gsap.from(rest.scale, { x: 0.65, y: 0.65, duration: 0.28, ease: 'back.out(2.6)' });
    if (content.current.multiplier > 1) rest.flash();
  }

  rotated(slot: SlotIndex, piece: Piece): void {
    const tray = this.tray(slot);
    if (!tray.content) return;
    tray.content = { current: piece, next: tray.content.next };
    tray.rest?.rotateTo(piece);
    tray.flight?.rotateTo(piece);
    const drag = this.drag;
    if (drag?.slot !== slot) return;
    drag.piece = piece;
    drag.node.rotateTo(piece);
    this.follow(drag);
    this.aim(drag, true);
  }

  cancelDrag(): void {
    const drag = this.drag;
    if (!drag) return;
    this.drag = null;
    gsap.killTweensOf(drag.grow);
    const { slot, node } = drag;
    const tray = this.tray(slot);
    if (tray.preview) tray.preview.visible = false;
    const layout = this.layout;
    if (layout) {
      const home = layout.trays[slot].center;
      const scale = layout.traySize / layout.hexSize;
      tray.flight = node;
      const timing = { duration: RETURN_SECONDS, ease: 'power2.inOut' };
      gsap.to(node.scale, { x: scale, y: scale, ...timing });
      gsap.to(node, { x: home.x, y: home.y, ...timing, onComplete: () => this.land(slot) });
    }
    this.hooks.hover(slot, null);
    this.hooks.returned(slot);
  }

  setEnabled(enabled: boolean): void {
    if (!enabled) this.cancelDrag();
    this.enabled = enabled;
    gsap.killTweensOf(this.root);
    gsap.to(this.root, { alpha: enabled ? 1 : DIMMED, duration: 0.15 });
  }

  trayPosition(slot: SlotIndex): Point {
    const center = this.layout?.trays[slot].center;
    return { x: center?.x ?? 0, y: center?.y ?? 0 };
  }

  destroy(): void {
    this.listeners.abort();
    if (this.drag) {
      gsap.killTweensOf(this.drag.grow);
      this.drag.node.destroy();
      this.drag = null;
    }
    for (const tray of this.trays) {
      tray.rest?.destroy();
      tray.preview?.destroy();
      tray.flight?.destroy();
      tray.button.destroy();
    }
    gsap.killTweensOf(this.root);
    this.root.destroy({ children: true });
    this.dragLayer.destroy({ children: true });
    this.glow.destroy(true);
  }

  private tray(slot: SlotIndex): Tray {
    const tray = this.trays[slot];
    if (!tray) throw new Error(`No tray ${slot}`);
    return tray;
  }

  private createTray(slot: SlotIndex): Tray {
    const glow = new Sprite({ texture: this.glow, anchor: 0.5 });
    const zone = new Container();
    const holder = new Container();
    const button = new RotateButton();
    zone.eventMode = 'static';
    zone.cursor = 'grab';
    holder.eventMode = 'none';
    zone.on('pointerdown', (event) => this.pickUp(slot, event));
    button.on('pointerdown', (event) => {
      // Any finger may rotate, but only while no piece is held.
      if (event.button !== 0 || this.drag || !this.usable()) return;
      button.press();
      this.hooks.rotate(slot);
    });
    this.root.addChild(glow, zone, holder, button);
    return { glow, zone, holder, button, content: null, rest: null, preview: null, flight: null };
  }

  private usable(): boolean {
    return this.enabled && this.hooks.canInteract();
  }

  /** Draws the tray's pieces afresh at the current size. */
  private build(slot: SlotIndex): void {
    const tray = this.tray(slot);
    tray.rest?.destroy();
    tray.preview?.destroy();
    tray.rest = null;
    tray.preview = null;
    if (!this.layout || !tray.content) return;
    const size = this.layout.traySize;
    tray.preview = new PieceNode(tray.content.next, size);
    tray.preview.alpha = FAINT;
    tray.preview.visible = false;
    tray.rest = new PieceNode(tray.content.current, size);
    tray.holder.addChild(tray.preview, tray.rest);
  }

  /** Ends a return flight: the piece is at rest in its tray again. */
  private land(slot: SlotIndex): void {
    const tray = this.tray(slot);
    if (!tray.flight) return;
    tray.flight.destroy();
    tray.flight = null;
    if (tray.rest) tray.rest.visible = true;
  }

  private pickUp(slot: SlotIndex, event: FederatedPointerEvent): void {
    const tray = this.tray(slot);
    const layout = this.layout;
    const mouse = event.pointerType === 'mouse';
    if (this.drag || event.button !== 0 || (!mouse && !event.isPrimary)) return;
    if (!layout || !tray.content || !this.usable()) return;

    const piece = tray.content.current;
    const small = layout.traySize / layout.hexSize;
    let node = tray.flight;
    tray.flight = null;
    if (node) killTweens(node, node.scale);
    const home = layout.trays[slot].center;
    const from = node ? { x: node.x, y: node.y, scale: node.scale.x } : { ...home, scale: small };
    node ??= new PieceNode(piece, layout.hexSize, true);
    this.dragLayer.addChild(node);
    if (tray.rest) {
      killTweens(tray.rest, tray.rest.scale);
      tray.rest.alpha = 1;
      tray.rest.scale.set(1);
      tray.rest.visible = false;
    }
    if (tray.preview) tray.preview.visible = true;

    const pointer = { x: event.global.x, y: event.global.y };
    const drag: Drag = {
      slot,
      pointerId: event.pointerId,
      mouse,
      node,
      press: pointer,
      from,
      grow: { t: 0 },
      pointer,
      piece,
      moved: false,
      anchor: null,
    };
    this.drag = drag;
    this.follow(drag);
    gsap.to(drag.grow, {
      t: 1,
      duration: GROW_SECONDS,
      ease: 'power2.out',
      onUpdate: () => this.follow(drag),
    });
    this.hooks.pickedUp(slot);
  }

  /** Where the held piece belongs for the pointer's position, once it has grown. */
  private target({ pointer, mouse, node }: Drag, layout: Layout): Point {
    const { hexSize, height, board } = layout;
    if (mouse) return { x: pointer.x, y: pointer.y - hexSize * 0.35 };
    const lift = Math.max(hexSize * 2.6, node.halfHeight + hexSize * 0.4);
    const lowestRow = board.y + hexSize * 6;
    return { x: pointer.x, y: pointer.y - liftAt(pointer.y, lift, height - 8, lowestRow) };
  }

  private follow(drag: Drag): void {
    const layout = this.layout;
    if (!layout) return;
    const { from, grow, node } = drag;
    const to = this.target(drag, layout);
    const t = grow.t;
    node.position.set(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
    node.scale.set(from.scale + (1 - from.scale) * t);
  }

  /** Tells the app where the piece would land. `reshaped` repeats it because the ghost changed form. */
  private aim(drag: Drag, reshaped = false): void {
    const layout = this.layout;
    if (!layout || !drag.moved) return;
    const { hexSize, board } = layout;
    const to = this.target(drag, layout);
    const centre = pieceCenter(drag.piece.cells, hexSize);
    const anchor = findAnchor(
      to.x - centre.x - board.x,
      to.y - centre.y - board.y,
      hexSize,
      (cell) => this.hooks.targetCells(drag.slot, cell) !== null,
    );
    const same = anchor?.q === drag.anchor?.q && anchor?.r === drag.anchor?.r;
    if (same && !(reshaped && anchor)) return;
    drag.anchor = anchor;
    this.hooks.hover(drag.slot, anchor);
  }

  private move(event: FederatedPointerEvent): void {
    const drag = this.drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    // The button was let go somewhere that never told us.
    if (drag.mouse && (event.buttons & 1) === 0) {
      this.cancelDrag();
      return;
    }
    drag.pointer = { x: event.global.x, y: event.global.y };
    drag.moved ||= Math.hypot(drag.pointer.x - drag.press.x, drag.pointer.y - drag.press.y) > SLOP;
    this.follow(drag);
    this.aim(drag);
  }

  private release(): void {
    const drag = this.drag;
    if (!drag) return;
    const { slot, anchor, node, grow } = drag;
    if (!anchor || !this.usable() || !this.hooks.targetCells(slot, anchor)) {
      this.cancelDrag();
      return;
    }
    this.drag = null;
    gsap.killTweensOf(grow);
    node.destroy();
    this.hooks.hover(slot, null);
    this.hooks.drop(slot, anchor);
  }

  private rotateHeld(): void {
    if (this.drag?.mouse && this.usable()) this.hooks.rotate(this.drag.slot);
  }

  private listen(): void {
    const options = { capture: true, signal: this.listeners.signal };
    const ours = (event: PointerEvent): boolean => event.pointerId === this.drag?.pointerId;
    window.addEventListener(
      'pointerup',
      (event) => {
        if (ours(event) && event.button === 0) this.release();
      },
      options,
    );
    window.addEventListener(
      'pointercancel',
      (event) => {
        if (ours(event)) this.cancelDrag();
      },
      options,
    );
    // With the right button also down, letting go of the left one raises no pointerup.
    window.addEventListener(
      'mouseup',
      (event) => {
        if (this.drag?.mouse && event.button === 0) this.release();
      },
      options,
    );
    // Likewise a second button raises no pointerdown.
    window.addEventListener(
      'mousedown',
      (event) => {
        if (event.button === 2) this.rotateHeld();
      },
      options,
    );
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.code === 'KeyR' && !event.repeat && !event.ctrlKey && !event.metaKey) this.rotateHeld();
      },
      options,
    );
    window.addEventListener(
      'contextmenu',
      (event) => {
        if (this.drag || event.target instanceof HTMLCanvasElement) event.preventDefault();
      },
      options,
    );
    window.addEventListener('blur', () => this.cancelDrag(), { signal: this.listeners.signal });
  }
}
