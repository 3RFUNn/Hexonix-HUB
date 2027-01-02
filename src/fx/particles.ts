import { gsap } from 'gsap';
import { Container, Particle, ParticleContainer } from 'pixi.js';
import { type Picture, pictures, SHAPE_SIZE } from './atlas';
import type { Remap } from './stage';

export interface Spawn {
  readonly picture: Picture;
  readonly x: number;
  readonly y: number;
  /** Diameter in CSS pixels. */
  readonly size: number;
  /** Seconds on screen. */
  readonly life: number;
  readonly vx?: number;
  readonly vy?: number;
  readonly gravity?: number;
  readonly drag?: number;
  readonly delay?: number;
  readonly spin?: number;
  readonly alpha?: number;
  readonly tint?: string;
  /** Stretches the droplet along its flight. */
  readonly streak?: boolean;
  /** Turns per second of a tumbling piece of confetti. */
  readonly flutter?: number;
}

class Mote {
  readonly particle: Particle;
  alive = false;
  age = 0;
  life = 1;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  gravity = 0;
  drag = 0;
  spin = 0;
  angle = 0;
  scale = 1;
  alpha = 1;
  streak = false;
  flutter = 0;

  constructor() {
    this.particle = new Particle({ texture: pictures().glow, anchorX: 0.5, anchorY: 0.5, alpha: 0 });
  }

  start(spawn: Spawn): void {
    this.alive = true;
    this.age = -(spawn.delay ?? 0);
    this.life = spawn.life;
    this.x = spawn.x;
    this.y = spawn.y;
    this.vx = spawn.vx ?? 0;
    this.vy = spawn.vy ?? 0;
    this.gravity = spawn.gravity ?? 0;
    this.drag = spawn.drag ?? 0;
    this.spin = spawn.spin ?? 0;
    this.angle = spawn.spin ? Math.random() * Math.PI * 2 : 0;
    this.scale = spawn.size / SHAPE_SIZE;
    this.alpha = spawn.alpha ?? 1;
    this.streak = spawn.streak ?? false;
    this.flutter = spawn.flutter ?? 0;
    this.particle.texture = pictures()[spawn.picture];
    this.particle.tint = spawn.tint ?? '#ffffff';
    this.draw();
  }

  stop(): void {
    this.alive = false;
    this.particle.alpha = 0;
    this.particle.scaleX = 0;
    this.particle.scaleY = 0;
  }

  step(dt: number): void {
    this.age += dt;
    if (this.age < 0) return;
    if (this.age >= this.life) {
      this.stop();
      return;
    }
    const keep = Math.exp(-this.drag * dt);
    this.vx *= keep;
    this.vy = this.vy * keep + this.gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.angle += this.spin * dt;
    this.draw();
  }

  private draw(): void {
    const p = this.particle;
    if (this.age < 0) {
      p.alpha = 0;
      return;
    }
    const t = this.age / this.life;
    const fade = t < 0.65 ? 1 : (1 - t) / 0.35;
    const size = this.scale * (0.55 + 0.45 * fade) * Math.min(1, 0.5 + this.age * 12);
    p.x = this.x;
    p.y = this.y;
    p.alpha = this.alpha * fade;
    if (this.streak) {
      const stretch = 1 + Math.min(0.6, Math.hypot(this.vx, this.vy) / 900);
      p.rotation = Math.atan2(this.vy, this.vx);
      p.scaleX = size * stretch;
      p.scaleY = size / Math.sqrt(stretch);
      return;
    }
    p.rotation = this.angle;
    p.scaleX = this.flutter ? size * Math.cos(this.age * this.flutter * Math.PI * 2) : size;
    p.scaleY = size;
  }
}

/** A fixed pool: when it is full, the oldest particle is reused. */
class Pool {
  readonly view: ParticleContainer<Particle>;
  private readonly motes: Mote[];
  private cursor = 0;

  constructor(capacity: number) {
    this.motes = Array.from({ length: capacity }, () => new Mote());
    this.view = new ParticleContainer<Particle>({
      texture: pictures().glow,
      dynamicProperties: { position: true, rotation: true, vertex: true, uvs: true, color: true },
    });
    this.view.addParticle(...this.motes.map((mote) => mote.particle));
    this.clear();
  }

  spawn(spawn: Spawn): void {
    const mote = this.motes[this.cursor];
    this.cursor = (this.cursor + 1) % this.motes.length;
    mote?.start(spawn);
  }

  step(dt: number): number {
    let alive = 0;
    for (const mote of this.motes) {
      if (!mote.alive) continue;
      mote.step(dt);
      alive++;
    }
    return alive;
  }

  clear(): void {
    for (const mote of this.motes) mote.stop();
    this.cursor = 0;
  }

  relayout({ point, scale }: Remap): void {
    for (const mote of this.motes) {
      if (!mote.alive) continue;
      const moved = point(mote);
      mote.x = moved.x;
      mote.y = moved.y;
      mote.vx *= scale;
      mote.vy *= scale;
      mote.gravity *= scale;
      mote.scale *= scale;
    }
  }
}

export class Particles {
  readonly view = new Container();
  private readonly solid = new Pool(360);
  private readonly light = new Pool(160);
  private running = false;
  private last = 0;

  constructor() {
    this.light.view.blendMode = 'add';
    this.view.addChild(this.solid.view, this.light.view);
  }

  emit(spawn: Spawn): void {
    this.solid.spawn(spawn);
    this.wake();
  }

  /** Additive light: glows and sparkles. */
  shine(spawn: Spawn): void {
    this.light.spawn(spawn);
    this.wake();
  }

  clear(): void {
    this.solid.clear();
    this.light.clear();
    this.sleep();
  }

  relayout(remap: Remap): void {
    this.solid.relayout(remap);
    this.light.relayout(remap);
  }

  private wake(): void {
    if (this.running) return;
    this.running = true;
    this.last = gsap.globalTimeline.time();
    gsap.ticker.add(this.update);
  }

  private sleep(): void {
    this.running = false;
    gsap.ticker.remove(this.update);
  }

  // Follows GSAP's own clock, so particles stay in step with the tweens.
  private readonly update = (): void => {
    const now = gsap.globalTimeline.time();
    const dt = Math.min(0.05, Math.max(0, now - this.last));
    this.last = now;
    if (this.solid.step(dt) + this.light.step(dt) === 0) this.sleep();
  };
}
