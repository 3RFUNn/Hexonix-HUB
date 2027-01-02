import type { UIHooks } from '../contracts';
import { button, el } from './dom';
import { type ArtCell, clusterArt } from './hexArt';
import { type ScreenView, screenRoot } from './screen';

/** The same arrow as on the rotate buttons. */
const ARROW = {
  shapes:
    '<path d="M334 154A56 56 0 1 1 310 93" fill="none" stroke="#fff3d0" stroke-width="19" stroke-linecap="round"/>' +
    '<path d="M343 113L323 62L287 118Z" fill="#fff3d0"/>',
  right: 90,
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
      { q: 0, r: 0, color: 1 },
      { q: 1, r: 0, color: 2 },
      { q: -1, r: 1 },
      { q: 0, r: 1 },
    ],
    text: 'Fill a whole line in any direction to clear it. Colours do not matter.',
  },
  {
    art: [
      { q: 0, r: 0, color: 2, label: '2×' },
      { q: 1, r: 0, color: 0, label: '3×' },
      { q: 2, r: 0, color: 1, label: '5×' },
    ],
    text: 'After a clear, the new piece in that tray counts 2× when its tiles are cleared, and up to 5× if you clear move after move. Several lines at once multiply too.',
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
