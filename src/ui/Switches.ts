import type { Settings } from '../app/storage';
import { button, el } from './dom';
import { icon } from './icons';

const NAMES: readonly [keyof Settings, string][] = [
  ['sound', 'Sound'],
  ['music', 'Music'],
  ['vibration', 'Vibration'],
];

/** The round on/off buttons, shown on the title and pause screens. */
export class Switches {
  readonly root = el('div', 'switches');
  private readonly buttons = new Map<keyof Settings, HTMLButtonElement>();

  constructor(onToggle: (name: keyof Settings, on: boolean) => void) {
    const canVibrate = typeof navigator.vibrate === 'function';
    for (const [name, label] of NAMES) {
      if (name === 'vibration' && !canVibrate) continue;
      const node = button(
        'switch',
        () => onToggle(name, node.getAttribute('aria-pressed') !== 'true'),
        icon(name),
      );
      node.setAttribute('aria-label', label);
      node.setAttribute('aria-pressed', 'true');
      node.title = label;
      this.buttons.set(name, node);
      this.root.append(node);
    }
  }

  set(settings: Settings): void {
    for (const [name, node] of this.buttons) node.setAttribute('aria-pressed', String(settings[name]));
  }
}
