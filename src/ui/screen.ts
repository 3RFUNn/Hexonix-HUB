import { el } from './dom';

export interface ScreenView {
  readonly root: HTMLElement;
  /** Gets the focus when the screen opens. */
  readonly main: HTMLButtonElement | null;
}

export const screenRoot = (name: string, label: string): HTMLElement => {
  const root = el('section', `screen screen-${name}`);
  root.setAttribute('aria-label', label);
  root.inert = true;
  return root;
};
