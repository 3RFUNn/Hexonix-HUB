import type { UIHooks } from '../contracts';
import type { ColorId } from '../core/types';
import { button, el, setText } from './dom';
import { formatScore } from './format';
import { type ArtCell, clusterArt, tileArt } from './hexArt';
import type { Switches } from './Switches';
import { type ScreenView, screenRoot } from './screen';

const WORDS: readonly (readonly [string, ColorId][])[] = [
  [
    ['C', 0],
    ['O', 1],
    ['M', 0],
    ['B', 2],
  ],
  [
    ['F', 0],
    ['A', 3],
    ['L', 1],
    ['L', 2],
  ],
];

const PIECES: readonly (readonly ArtCell[])[] = [
  [
    { q: 0, r: 0, color: 0 },
    { q: 1, r: 0, color: 0 },
    { q: 1, r: 1, color: 0 },
  ],
  [
    { q: 0, r: 0, color: 3 },
    { q: 1, r: 0, color: 3 },
    { q: 0, r: 1, color: 3 },
    { q: -1, r: 2, color: 3 },
  ],
  [
    { q: 0, r: 0, color: 1 },
    { q: 0, r: 1, color: 1 },
    { q: -1, r: 2, color: 1 },
  ],
];

const logo = (): HTMLElement => {
  const heading = el('h1', 'logo');
  heading.setAttribute('aria-label', 'Combfall');
  let index = 0;
  for (const word of WORDS) {
    const row = el('span', 'logo-word');
    row.setAttribute('aria-hidden', 'true');
    for (const [letter, color] of word) {
      const tile = el('span', 'logo-tile', tileArt(color), el('b', '', letter));
      tile.style.setProperty('--i', String(index++));
      row.append(tile);
    }
    heading.append(row);
  }
  return heading;
};

export class TitleScreen implements ScreenView {
  readonly root = screenRoot('title', 'Combfall');
  readonly main: HTMLButtonElement;
  private readonly best = el('p', 'best');

  constructor(hooks: UIHooks, switches: Switches) {
    this.main = button('primary', () => hooks.play(), 'Play');
    const pieces = el('div', 'pieces', ...PIECES.map((cells) => clusterArt('piece', cells)));
    this.best.hidden = true;
    this.root.append(
      el('div', 'title-art', logo(), el('p', 'tagline', 'Fill the comb before the light runs out'), pieces),
      el(
        'div',
        'title-menu',
        this.main,
        this.best,
        button('quiet', () => hooks.openHelp(), 'How to play'),
        switches.root,
      ),
    );
  }

  setBest(best: number): void {
    this.best.hidden = best <= 0;
    setText(this.best, `Best ${formatScore(best)}`);
  }
}
