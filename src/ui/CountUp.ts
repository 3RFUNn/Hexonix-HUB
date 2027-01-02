/** Rolls a number towards its target. The last frame always shows the target exactly. */
export class CountUp {
  private shown = 0;
  private frame = 0;

  constructor(
    private readonly render: (value: number) => void,
    private readonly durationMs: number,
  ) {}

  set(target: number, animate: boolean): void {
    cancelAnimationFrame(this.frame);
    const from = this.shown;
    if (!animate || from === target) {
      this.show(target);
      return;
    }
    const start = performance.now();
    const step = (now: number): void => {
      const t = Math.min(1, Math.max(0, (now - start) / this.durationMs));
      this.show(t === 1 ? target : Math.round(from + (target - from) * (1 - (1 - t) ** 3)));
      if (t < 1) this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  private show(value: number): void {
    this.shown = value;
    this.render(value);
  }
}
