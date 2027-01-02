import { gsap } from 'gsap';
import { Container, Sprite } from 'pixi.js';
import type { DetachedTile, IEffects } from '../contracts';
import type { ClearResult, ColorId, Multiplier } from '../core/types';
import { computeLayout, type Layout, type Point } from '../view/layout';
import { type Actor, Actors } from './actors';
import { RING_SIZE, ringTexture } from './atlas';
import { type Brush, burst, puff, shower } from './bursts';
import { multiplierDrop } from './flight';
import { Particles } from './particles';
import { edgePulse, ghostNumber, shake } from './screen';
import { remapping } from './stage';
import { bannerBottom, bigScore, comboBanner, type Motion, smallScore } from './texts';
import { popTile, waveDelays } from './tiles';

const middle = (points: readonly Point[]): Point => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
});

export class Effects implements IEffects {
  readonly root = new Container();
  /** Behind everything else here: the countdown number. */
  private readonly backdrop = new Container();
  /** Everything that shakes with a combo. The root itself never moves. */
  private readonly stage = new Container();
  private readonly tiles = new Container();
  private readonly rings = new Container();
  private readonly flights = new Container();
  private readonly texts = new Container();
  private readonly banners = new Container();
  private readonly edges = new Container();
  private readonly actors = new Actors();
  private particles: Particles | null = null;
  private layout: Layout = computeLayout(390, 844, { top: 0, right: 0, bottom: 0, left: 0 });
  private reduced = false;
  private banner: Actor | null = null;
  private pulse: Actor | null = null;
  private countdown: Actor | null = null;

  constructor() {
    this.root.eventMode = 'none';
    this.stage.addChild(this.tiles, this.rings);
    this.root.addChild(this.backdrop, this.stage, this.flights, this.edges, this.texts, this.banners);
  }

  setLayout(layout: Layout): void {
    const remap = remapping(this.layout, layout);
    this.layout = layout;
    this.actors.relayout(remap);
    this.particles?.relayout(remap);
  }

  setReducedMotion(on: boolean): void {
    this.reduced = on;
  }

  placed(at: readonly Point[], color: ColorId, points: number): void {
    if (at.length === 0) return;
    const brush = this.brush();
    for (const point of at) puff(brush, point, color);
    if (points > 0) this.actors.add(smallScore(this.texts, middle(at), points, this.motion()));
  }

  cleared(result: ClearResult, tiles: readonly DetachedTile[], streak: number): void {
    if (tiles.length === 0) return;
    const delays = waveDelays(result.lines);
    const { hexSize } = this.layout;
    const centre = middle(tiles.map((tile) => tile.node.position));
    for (const line of result.lines) {
      this.ring(
        middle(tiles.filter((tile) => line.cells.includes(tile.cell)).map((tile) => tile.node.position)),
        (delays.get(line.cells[0] ?? -1) ?? 0) + 0.2,
      );
    }
    for (const tile of tiles) {
      this.actors.add(
        popTile(this.tiles, tile, delays.get(tile.cell) ?? 0, hexSize, this.reduced, (x, y, color) =>
          burst(this.brush(), { x, y }, color),
        ),
      );
    }
    const combo = result.combo >= 2;
    const minY = combo ? bannerBottom(this.layout) : 0;
    this.actors.add(bigScore(this.texts, centre, result.points, streak, minY, this.motion()));
    if (!combo) return;
    if (this.banner) this.actors.remove(this.banner);
    this.banner = this.actors.add(comboBanner(this.banners, result.combo, this.motion()));
    if (!this.reduced) this.actors.add(shake(this.stage, hexSize * Math.min(0.34, 0.1 * result.combo)));
  }

  multiplierTo(from: Point, to: Point, multiplier: Multiplier): void {
    this.actors.add(multiplierDrop(this.flights, () => this.brush(), this.layout, from, to, multiplier));
  }

  countdownPulse(secondsLeft: number): void {
    // The previous second's pulse is replaced, never stacked.
    if (this.pulse) this.actors.remove(this.pulse);
    if (this.countdown) this.actors.remove(this.countdown);
    this.pulse = this.actors.add(edgePulse(this.edges, secondsLeft, this.motion()));
    this.countdown =
      secondsLeft >= 1 && secondsLeft <= 5
        ? this.actors.add(ghostNumber(this.backdrop, secondsLeft, this.motion()))
        : null;
  }

  celebrate(): void {
    shower(this.brush(), this.layout.width, this.layout.height);
  }

  reset(): void {
    this.actors.clear();
    this.particles?.clear();
    this.banner = null;
    this.pulse = null;
    this.countdown = null;
  }

  private motion(): Motion {
    return { layout: this.layout, reduced: this.reduced };
  }

  private brush(): Brush {
    // Made on first use: the pictures need a document, and the constructor should not.
    if (!this.particles) {
      this.particles = new Particles();
      this.stage.addChild(this.particles.view);
    }
    return {
      particles: this.particles,
      size: this.layout.hexSize,
      amount: this.reduced ? 1 / 3 : 1,
      reach: this.reduced ? 0.5 : 1,
    };
  }

  private ring(at: Point, delay: number): void {
    const sprite = new Sprite({ texture: ringTexture(), anchor: 0.5, alpha: 0 });
    sprite.blendMode = 'add';
    sprite.position.set(at.x, at.y);
    const unit = this.layout.hexSize / RING_SIZE;
    sprite.scale.set(unit * 2);
    this.rings.addChild(sprite);
    const grow = unit * (this.reduced ? 5 : 11);
    const timeline = gsap
      .timeline({ delay })
      .set(sprite, { alpha: 0.75 }, 0)
      .to(sprite.scale, { x: grow, y: grow, duration: 0.5, ease: 'power2.out' }, 0)
      .to(sprite, { alpha: 0, duration: 0.5, ease: 'power1.out' }, 0);
    this.actors.add({
      timeline,
      dispose: () => sprite.destroy(),
      relayout: ({ point }) => {
        const moved = point(sprite.position);
        sprite.position.set(moved.x, moved.y);
      },
    });
  }
}
