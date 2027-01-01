import { el } from './dom';
import { type ScreenView, screenRoot } from './screen';

type Step = 3 | 2 | 1 | 0;

const STEPS: readonly { value: Step; ms: number }[] = [
  { value: 3, ms: 700 },
  { value: 2, ms: 700 },
  { value: 1, ms: 700 },
  { value: 0, ms: 450 },
];

export class CountdownScreen implements ScreenView {
  readonly root = screenRoot('countdown', 'Get ready');
  readonly main = null;
  private resolve: ((finished: boolean) => void) | null = null;
  private timer = 0;

  constructor() {
    this.root.setAttribute('aria-live', 'assertive');
  }

  /** `onFinished` runs before the promise settles, and only when nothing interrupted. */
  run(onStep: (step: Step) => void, onFinished: () => void): Promise<boolean> {
    this.cancel();
    return new Promise((resolve) => {
      this.resolve = resolve;
      const next = (index: number): void => {
        const step = STEPS[index];
        if (!step) {
          this.resolve = null;
          onFinished();
          resolve(true);
          return;
        }
        this.root.replaceChildren(
          el('p', step.value === 0 ? 'count go' : 'count', step.value === 0 ? 'Go' : String(step.value)),
        );
        onStep(step.value);
        // onStep may itself have closed the countdown.
        if (this.resolve === resolve) this.timer = window.setTimeout(next, step.ms, index + 1);
      };
      next(0);
    });
  }

  cancel(): void {
    window.clearTimeout(this.timer);
    const resolve = this.resolve;
    this.resolve = null;
    resolve?.(false);
  }
}
