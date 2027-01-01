import type { UIHooks } from '../contracts';
import type { ColorId, GameSummary } from '../core/types';
import { CountUp } from './CountUp';
import { DigitText } from './DigitText';
import { button, el, setText } from './dom';
import { formatScore } from './format';
import { tileArt } from './hexArt';
import { type ScreenView, screenRoot } from './screen';

/** A finger still dragging when the game ends must not press anything. */
const ARM_MS = 500;

interface Stat {
  readonly root: HTMLElement;
  readonly value: HTMLElement;
}

const stat = (color: ColorId, label: string): Stat => {
  const value = el('b', '');
  const root = el('div', 'stat', el('dt', '', label), el('dd', '', tileArt(color), value));
  return { root, value };
};

export class OverScreen implements ScreenView {
  readonly root = screenRoot('over', 'Game over');
  readonly main: HTMLButtonElement;
  private readonly title = el('h2', 'heading');
  private readonly badge = el('p', 'badge');
  private readonly score = new DigitText();
  private readonly count: CountUp;
  private readonly lines = stat(0, 'Lines');
  private readonly combo = stat(1, 'Best combo');
  private readonly streak = stat(3, 'Longest streak');
  private armedAt = 0;

  constructor(hooks: UIHooks) {
    const guarded = (action: () => void) => (): void => {
      if (performance.now() >= this.armedAt) action();
    };
    this.main = button(
      'primary',
      guarded(() => hooks.restart()),
      'Play again',
    );
    this.count = new CountUp((value) => this.score.set(formatScore(value)), 900);
    this.root.append(
      el(
        'div',
        'over-result',
        this.title,
        el('p', 'label', 'Final score'),
        el('p', 'final', this.score.root),
        this.badge,
      ),
      el(
        'div',
        'over-more',
        el('dl', 'stats', this.lines.root, this.combo.root, this.streak.root),
        this.main,
        button(
          'quiet',
          guarded(() => hooks.home()),
          'Home',
        ),
      ),
    );
  }

  fill(summary: GameSummary, best: number, isNewBest: boolean): void {
    this.armedAt = performance.now() + ARM_MS;
    setText(this.title, summary.reason === 'time' ? 'Lights out!' : 'No room left!');
    setText(this.badge, isNewBest ? 'New best!' : `Best ${formatScore(best)}`);
    this.badge.classList.toggle('is-new', isNewBest);
    this.count.set(0, false);
    this.count.set(summary.score, true);
    // Sized for the final number, so it does not change size while counting.
    this.root.style.setProperty('--chars', String(Math.max(5, formatScore(summary.score).length)));
    setText(this.lines.value, formatScore(summary.lines));
    setText(this.combo.value, `×${summary.bestCombo}`);
    setText(this.streak.value, formatScore(summary.longestStreak));
  }
}
