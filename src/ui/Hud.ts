import type { Layout, Rect } from '../view/layout';
import { CountUp } from './CountUp';
import { DigitText } from './DigitText';
import { button, el, setText } from './dom';
import { formatScore, formatTime } from './format';
import { icon } from './icons';

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

const place = (node: HTMLElement, { x, y, width, height }: Rect): void => {
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
  node.style.width = `${width}px`;
  node.style.height = `${height}px`;
};

/** Score, time, streak and the pause button, in the boxes the layout gives. */
export class Hud {
  readonly root = el('div', 'hud');
  readonly pause: HTMLButtonElement;
  private readonly score = new DigitText();
  private readonly time = new DigitText();
  private readonly scoreBox = el('div', 'hud-score', this.score.root);
  private readonly timeBox = el('div', 'hud-time', this.time.root);
  private readonly streak = el('div', 'hud-streak');
  private readonly count: CountUp;

  constructor(onPause: () => void) {
    this.pause = button('hud-pause', onPause, icon('pause'));
    this.pause.setAttribute('aria-label', 'Pause');
    this.scoreBox.setAttribute('role', 'group');
    this.scoreBox.setAttribute('aria-label', 'Score');
    this.timeBox.setAttribute('role', 'timer');
    this.timeBox.setAttribute('aria-label', 'Time left');
    this.score.root.setAttribute('role', 'img');
    this.time.root.setAttribute('role', 'img');
    this.streak.hidden = true;
    this.root.append(this.scoreBox, this.timeBox, this.streak, this.pause);
    this.count = new CountUp((value) => {
      if (this.score.set(formatScore(value))) this.fit(this.scoreBox, this.score.root);
    }, 400);
    this.count.set(0, false);
    void document.fonts.ready.then(() => this.refit());
  }

  setLayout(layout: Layout): void {
    const { hud, orientation } = layout;
    this.root.dataset.orientation = orientation;
    place(this.scoreBox, hud.score);
    place(this.timeBox, hud.time);
    place(this.streak, hud.streak);
    place(this.pause, hud.pause);
    const line = hud.score.height;
    const scoreSize = orientation === 'portrait' ? clamp(line * 0.82, 30, 64) : clamp(line * 0.82, 28, 84);
    this.root.style.setProperty('--score-size', `${scoreSize}px`);
    this.root.style.setProperty('--time-size', `${scoreSize * 0.76}px`);
    this.root.style.setProperty('--streak-size', `${clamp(scoreSize * 0.46, 18, 30)}px`);
    this.refit();
  }

  setScore(score: number, animate: boolean): void {
    this.count.set(score, animate);
  }

  setTime(msLeft: number, urgent: boolean): void {
    if (this.time.set(formatTime(msLeft))) this.fit(this.timeBox, this.time.root);
    this.timeBox.classList.toggle('is-urgent', urgent);
  }

  setStreak(streak: number): void {
    this.streak.hidden = streak < 2;
    if (streak >= 2) setText(this.streak, `Streak ${streak}`);
  }

  private refit(): void {
    this.fit(this.scoreBox, this.score.root);
    this.fit(this.timeBox, this.time.root);
  }

  /** Shrinks a number that is wider than its box. */
  private fit(box: HTMLElement, text: HTMLElement): void {
    const room = box.clientWidth;
    const needed = text.offsetWidth;
    text.style.transform = room > 0 && needed > room ? `scale(${room / needed})` : '';
  }
}
