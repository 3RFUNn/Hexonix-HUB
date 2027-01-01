import type { ColorId } from '../core/types';

/** One tile colour: lit top, body, dark side and outline of the number printed on it. */
export interface TilePalette {
  readonly light: string;
  readonly base: string;
  readonly dark: string;
}

/** Honey, poppy, leaf, iris. */
export const TILE_COLORS: Readonly<Record<ColorId, TilePalette>> = {
  0: { light: '#ffc043', base: '#f29a0c', dark: '#a85c00' },
  1: { light: '#ff7a62', base: '#e2452f', dark: '#8f1f14' },
  2: { light: '#7fd08a', base: '#36a05c', dark: '#17603a' },
  3: { light: '#8fa2ff', base: '#5165e0', dark: '#2a3596' },
};

export const THEME = {
  skyCenter: '#17595a',
  skyMid: '#0e3d40',
  skyEdge: '#07262a',
  page: '#07262a',
  board: '#f7e6bd',
  cell: '#ecd39b',
  cellShade: '#d9b873',
  glow: '#ffb028',
  ringStart: '#ffc043',
  ringEnd: '#ff9d1f',
  ringEmpty: '#0a2f32',
  ringUrgent: '#ff5a3c',
  cream: '#fff3d0',
  gold: '#ffe08a',
  amber: '#ffd98a',
  mist: '#cfe3d2',
  ink: '#4a2500',
} as const;

/** Lalezar for the title, numbers and buttons; Vazirmatn for sentences. */
export const FONT_DISPLAY = 'Lalezar';
export const FONT_TEXT = 'Vazirmatn Variable';
