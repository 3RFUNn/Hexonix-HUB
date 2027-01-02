/** SVG copies of the glossy canvas tiles, for the HTML screens. A cell's corner radius is 100 units. */
import { cellToPoint } from '../core/hex';
import type { Cell, ColorId } from '../core/types';
import { markup } from './dom';

const UNIT = 100;
const S = UNIT * 0.93;
const HALF_WIDTH = 82;
const TOP = 96;
const BOTTOM = 106;

/** Height of one tile picture divided by its width. */
export const TILE_ASPECT = (TOP + BOTTOM) / (HALF_WIDTH * 2);

const hexPath = (cy: number, size: number): string => {
  const round = size * 0.2;
  const cut = round / Math.sqrt(3);
  const corners = Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 3) * i - Math.PI / 2;
    return { x: size * Math.cos(angle), y: cy + size * Math.sin(angle) };
  });
  const parts = corners.map((corner, i) => {
    const near = (step: number): string => {
      const other = corners[(i + step + 6) % 6] ?? corner;
      const k = cut / size;
      return `${(corner.x + (other.x - corner.x) * k).toFixed(1)} ${(corner.y + (other.y - corner.y) * k).toFixed(1)}`;
    };
    return `${i === 0 ? 'M' : 'L'}${near(-1)}Q${corner.x.toFixed(1)} ${corner.y.toFixed(1)} ${near(1)}`;
  });
  return `${parts.join('')}Z`;
};

const DARK = hexPath(S * 0.13, S);
const BODY = hexPath(-S * 0.03, S * 0.985);
const FACE = hexPath(-S * 0.03, S * 0.74);
const EMPTY = hexPath(0, S);

const tileShapes = (color: ColorId): string =>
  `<path d="${DARK}" style="fill:var(--tile${color}-dark)"/>` +
  `<path d="${BODY}" fill="url(#cf-body${color})"/>` +
  `<path d="${FACE}" fill="url(#cf-face${color})"/>` +
  `<ellipse cx="${-S * 0.3}" cy="${-S * 0.5}" rx="${S * 0.17}" ry="${S * 0.08}" fill="#fff" opacity=".75" transform="rotate(-29 ${-S * 0.3} ${-S * 0.5})"/>`;

const gradient = (id: string, from: string, to: string): string =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0" style="stop-color:var(${from})"/><stop offset="1" style="stop-color:var(${to})"/></linearGradient>`;

/** The gradients every tile refers to. Add once to the page. */
export const tileDefs = (): HTMLSpanElement => {
  const colors: readonly ColorId[] = [0, 1, 2, 3];
  const defs = colors.map(
    (c) =>
      gradient(`cf-body${c}`, `--tile${c}-light`, `--tile${c}-base`) +
      gradient(`cf-face${c}`, `--tile${c}-base`, `--tile${c}-light`),
  );
  const node = markup('defs', `<svg width="0" height="0"><defs>${defs.join('')}</defs></svg>`);
  node.setAttribute('aria-hidden', 'true');
  return node;
};

export const tileArt = (color: ColorId): HTMLSpanElement => {
  const node = markup(
    'tile-art',
    `<svg viewBox="${-HALF_WIDTH} ${-TOP} ${HALF_WIDTH * 2} ${TOP + BOTTOM}">${tileShapes(color)}</svg>`,
  );
  node.setAttribute('aria-hidden', 'true');
  return node;
};

export interface ArtCell extends Cell {
  /** No colour draws an empty comb cell. */
  readonly color?: ColorId;
  readonly label?: string;
}

/** A small group of cells, as a piece or a patch of comb. */
export const clusterArt = (
  className: string,
  cells: readonly ArtCell[],
  /** Further shapes, and the room they need to the right of the cells. */
  extra = { shapes: '', right: 0 },
): HTMLSpanElement => {
  const points = cells.map((cell) => ({ ...cell, ...cellToPoint(cell, UNIT) }));
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const left = Math.min(...xs) - HALF_WIDTH - 6;
  const top = Math.min(...ys) - TOP - 6;
  const width = Math.max(...xs) + HALF_WIDTH + 6 + extra.right - left;
  const height = Math.max(...ys) + BOTTOM + 6 - top;
  const body = points.map(({ x, y, color, label }) => {
    const shapes = color === undefined ? `<path d="${EMPTY}" style="fill:var(--cell)"/>` : tileShapes(color);
    const text =
      label === undefined
        ? ''
        : `<text y="28" text-anchor="middle" class="art-label" style="stroke:var(--tile${color ?? 0}-dark)">${label}</text>`;
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${shapes}${text}</g>`;
  });
  const node = markup(
    className,
    `<svg viewBox="${left.toFixed(1)} ${top.toFixed(1)} ${width.toFixed(1)} ${height.toFixed(1)}">${body.join('')}${extra.shapes}</svg>`,
  );
  node.setAttribute('aria-hidden', 'true');
  return node;
};
