import { FONT_DISPLAY, FONT_TEXT, THEME, TILE_COLORS } from '../view/theme';

/** Hands the shared colours and fonts to the style sheet. */
export const applyTheme = (node: HTMLElement): void => {
  const set = (name: string, value: string): void => node.style.setProperty(name, value);
  for (const [name, value] of Object.entries(THEME)) {
    set(`--${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, value);
  }
  for (const [id, shades] of Object.entries(TILE_COLORS)) {
    for (const [shade, value] of Object.entries(shades)) set(`--tile${id}-${shade}`, value);
  }
  set('--font-display', `"${FONT_DISPLAY}", system-ui, sans-serif`);
  set('--font-text', `"${FONT_TEXT}", system-ui, sans-serif`);
};
