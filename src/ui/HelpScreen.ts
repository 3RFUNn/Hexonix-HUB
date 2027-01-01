import type { UIHooks } from '../contracts';
import { button, el } from './dom';
import { type ArtCell, clusterArt } from './hexArt';
import { type ScreenView, screenRoot } from './screen';

const ARROW = {
  shapes:
    '<g fill="none" stroke="#fff3d0" stroke-width="22" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M262-60a75 75 0 1 1-20 100"/><path d="M228 2l14 40 40-14"/></g>',
  right: 130,
};

const STEPS: readonly { art: readonly ArtCell[]; extra?: typeof ARROW; text: string }[] = [
  {
    art: [
      { q: 0, r: 0, color: 0 },
      { q: 1, r: 0, color: 0 },
      { q: 0, r: 1, color: 0 },
    ],
    extra: ARROW,
    text: 'Drag pieces onto the comb. Tap the arrow to turn them.',
  },
  {
    art: [
      { q: 0, r: -1 },
      { q: 1, r: -1 },
      { q: -1, r: 0, color: 3 },
      { q: 0, r: 0, color: 3 },
      { q: 1, r: 0, color: 3 },
      { q: -1, r: 1 },
      { q: 0, r: 1 },
    ],
    text: 'Fill a whole line in any direction to clear it.',
  },
  {
    art: [
      { q: 0, r: 0, color: 2, label: '2×' },
      { q: 1, r: 0, color: 0, label: '3×' },
      { q: 2, r: 0, color: 1, label: '5×' },
    ],
    text: 'Clear again on your next move for more points and 2× to 5× tiles. Clear several lines at once to multiply them.',
  },
];

export class HelpScreen implements ScreenView {
  readonly root = screenRoot('help', 'How to play');
  readonly main: HTMLButtonElement;
  private readonly scroll: HTMLElement;

  constructor(hooks: UIHooks) {
    this.main = button('primary', () => hooks.closeHelp(), 'Got it');
    const steps = STEPS.map(({ art, extra, text }) =>
      el('li', 'step', clusterArt('step-art', art, extra), el('p', '', text)),
    );
    this.scroll = el(
      'div',
      'help-scroll',
      el('ol', 'steps', ...steps),
      el('p', 'help-time', 'You have 5 minutes.'),
    );
    this.root.append(el('h2', 'heading', 'How to play'), this.scroll, this.main);
  }

  rewind(): void {
    this.scroll.scrollTop = 0;
  }
}
