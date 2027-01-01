import type { Remap } from './stage';

/** One running effect: its timeline and what has to go when it ends or is cut short. */
export interface Actor {
  readonly timeline: gsap.core.Timeline;
  dispose(): void;
  relayout?(remap: Remap): void;
}

export class Actors {
  private readonly running = new Set<Actor>();

  add(actor: Actor): Actor {
    this.running.add(actor);
    actor.timeline.eventCallback('onComplete', () => this.remove(actor));
    return actor;
  }

  remove(actor: Actor): void {
    if (!this.running.delete(actor)) return;
    actor.timeline.kill();
    actor.dispose();
  }

  clear(): void {
    for (const actor of [...this.running]) this.remove(actor);
  }

  relayout(remap: Remap): void {
    for (const actor of this.running) actor.relayout?.(remap);
  }
}
