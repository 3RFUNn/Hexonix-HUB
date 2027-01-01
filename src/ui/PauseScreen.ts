import type { UIHooks } from '../contracts';
import { button, el } from './dom';
import type { Switches } from './Switches';
import { type ScreenView, screenRoot } from './screen';

export class PauseScreen implements ScreenView {
  readonly root = screenRoot('pause', 'Paused');
  readonly main: HTMLButtonElement;

  constructor(hooks: UIHooks, switches: Switches) {
    this.main = button('primary', () => hooks.resume(), 'Resume');
    this.root.append(
      el('h2', 'heading', 'Paused'),
      this.main,
      el(
        'div',
        'pause-more',
        button('secondary', () => hooks.restart(), 'Restart'),
        button('secondary', () => hooks.openHelp(), 'How to play'),
        button('secondary', () => hooks.home(), 'Home'),
      ),
      switches.root,
    );
  }
}
