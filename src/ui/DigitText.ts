import { el, setText } from './dom';

/** Text with every digit in a box of the same width, so a changing number does not jump. */
export class DigitText {
  readonly root = el('span', 'digits');
  private text = '';

  /** True when something on screen changed. */
  set(text: string): boolean {
    if (text === this.text) return false;
    this.text = text;
    const chars = [...text];
    while (this.root.children.length > chars.length) this.root.lastElementChild?.remove();
    while (this.root.children.length < chars.length) this.root.append(el('span', ''));
    chars.forEach((char, i) => {
      const box = this.root.children[i] as HTMLSpanElement;
      box.classList.toggle('digit', char >= '0' && char <= '9');
      setText(box, char);
    });
    this.root.setAttribute('aria-label', text);
    return true;
  }
}
