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
  /** The table everything lies on. Also in page.css, index.html, colors.xml and main.go. */
  page: '#1d4b47',
  /** The comb pattern on the table. */
  comb: '#1a4440',
  /** Cut into the table: the trays. */
  recess: '#163936',
  /** Hard shadows and the sides of buttons. */
  shade: '#102c2a',
  /** Buttons that are not the main one. */
  raised: '#2f6b64',
  board: '#f4e4bc',
  boardEdge: '#cdb079',
  cell: '#e5cf9a',
  cellShade: '#c8aa6c',
  ring: '#f0a91f',
  ringEmpty: '#102c2a',
  ringUrgent: '#e2502f',
  cream: '#fdf1d3',
  gold: '#ffcf5c',
  mist: '#bcd3c6',
  ink: '#2e1a0c',
} as const;

/** Lilita One for the title, numbers and buttons; Andika for sentences. */
export const FONT_DISPLAY = 'Lilita One';
export const FONT_TEXT = 'Andika';
