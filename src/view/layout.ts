import { SQRT3 } from '../core/hex';

export interface Point {
  readonly x: number;
  readonly y: number;
}
export interface Rect extends Point {
  readonly width: number;
  readonly height: number;
}
export interface Insets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}
export interface TrayLayout {
  /** Where the piece is centred. */
  readonly center: Point;
  /** Touching anywhere in here picks the piece up. Never overlaps the rotate button. */
  readonly box: Rect;
  readonly rotate: { readonly center: Point; readonly radius: number };
}
export interface Layout {
  readonly width: number;
  readonly height: number;
  readonly orientation: 'portrait' | 'landscape';
  /** Corner radius of one board cell in CSS pixels. */
  readonly hexSize: number;
  readonly board: Point;
  /** Corner radius of one cell of a piece resting in its tray. */
  readonly traySize: number;
  readonly trays: readonly [TrayLayout, TrayLayout, TrayLayout];
  readonly hud: { readonly score: Rect; readonly time: Rect; readonly pause: Rect; readonly streak: Rect };
  /** Centre and letter size of the big combo text, clear of the HUD. */
  readonly banner: Point & { readonly size: number };
}

/** Board plus frame, in cell radii. */
export const BOARD_WIDTH = 9 * SQRT3 + 1.9;
export const BOARD_HEIGHT = 14 + 1.9;
const TRAY_RATIO = 0.66;
const MAX_HEX = 72;
/** The longest piece is 4 cells wide; the boomerang on its side spans 5 rows. */
const PIECE_WIDTH = 4 * SQRT3 + 0.5;
const PIECE_HEIGHT = 4 * 1.5 + 2;

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

const bannerSize = (width: number, hexSize: number): number =>
  clamp(Math.min(width * 0.145, hexSize * 2.8), 32, 88);

export const computeLayout = (width: number, height: number, safe: Insets): Layout => {
  const left = safe.left;
  const top = safe.top;
  const w = Math.max(200, width - safe.left - safe.right);
  const h = Math.max(200, height - safe.top - safe.bottom);
  return w > h * 1.05 ? landscape(width, height, left, top, w, h) : portrait(width, height, left, top, w, h);
};

const portrait = (width: number, height: number, left: number, top: number, w: number, h: number): Layout => {
  const hudHeight = clamp(h * 0.09, 52, 92);
  const radius = clamp(Math.min(w, h * 0.6) * 0.062, 22, 36);
  const rotateBand = radius * 2 + 18;
  const fixed = hudHeight + rotateBand + 20;
  const hexSize = Math.min(
    (w - 10) / BOARD_WIDTH,
    (h - fixed) / (BOARD_HEIGHT + PIECE_HEIGHT * TRAY_RATIO + 1.6),
    MAX_HEX,
  );
  // Tall screens have room to spare: use some of it for larger pieces.
  const free = h - fixed - hexSize * (BOARD_HEIGHT + 1.6);
  const traySize = Math.min(
    hexSize * 0.8,
    (w / 3 - 4) / PIECE_WIDTH,
    Math.max(hexSize * 0.6, (free * 0.6) / PIECE_HEIGHT),
  );
  const boardHeight = BOARD_HEIGHT * hexSize;
  const trayHeight = PIECE_HEIGHT * traySize;
  const spare = Math.max(0, h - hudHeight - boardHeight - trayHeight - rotateBand);
  const bannerBand = Math.max(spare * 0.36, hexSize * 0.5);
  const boardY = top + hudHeight + bannerBand + boardHeight / 2;
  const trayTop = boardY + boardHeight / 2 + spare * 0.24;
  const columns = Math.min(w, BOARD_WIDTH * hexSize * 1.08);
  const columnWidth = columns / 3;
  const x0 = left + (w - columns) / 2;
  const tray = (index: number): TrayLayout => {
    const x = x0 + columnWidth * (index + 0.5);
    const boxTop = trayTop - spare * 0.06;
    const boxHeight = trayHeight + spare * 0.12;
    return {
      center: { x, y: trayTop + trayHeight / 2 },
      box: { x: x - columnWidth / 2, y: boxTop, width: columnWidth, height: boxHeight },
      rotate: { center: { x, y: boxTop + boxHeight + 9 + radius }, radius },
    };
  };
  const hudX = left + 16;
  const hudWidth = w - 32;
  const pause = Math.max(44, hudHeight * 0.7);
  const hudY = top + 6;
  const streak = { x: hudX, y: top + hudHeight, width: hudWidth, height: Math.max(18, bannerBand * 0.6) };
  const letters = bannerSize(width, hexSize);
  return {
    width,
    height,
    orientation: 'portrait',
    hexSize,
    board: { x: left + w / 2, y: boardY },
    traySize,
    trays: [tray(0), tray(1), tray(2)],
    hud: {
      score: { x: hudX, y: hudY, width: hudWidth * 0.5, height: hudHeight - 6 },
      time: { x: hudX + hudWidth * 0.5, y: hudY, width: hudWidth * 0.5 - pause - 8, height: hudHeight - 6 },
      pause: {
        x: hudX + hudWidth - pause,
        y: hudY + (hudHeight - 6 - pause) / 2,
        width: pause,
        height: pause,
      },
      streak,
    },
    banner: {
      x: left + w / 2,
      // Short phones have no room between streak and board: there the text reaches over the top row.
      y: Math.max(boardY - boardHeight * 0.5 - bannerBand * 0.1, streak.y + streak.height + letters * 0.6),
      size: letters,
    },
  };
};

const landscape = (
  width: number,
  height: number,
  left: number,
  top: number,
  w: number,
  h: number,
): Layout => {
  const radius = clamp(h * 0.055, 22, 40);
  const hudMin = clamp(w * 0.15, 104, 260);
  // Score column on the left, board, then pieces with their rotate buttons on the right.
  const fixed = hudMin + 22 + radius * 2 + 28;
  const hexSize = Math.min((h - 12) / BOARD_HEIGHT, (w - fixed) / (BOARD_WIDTH + PIECE_WIDTH * 0.6), MAX_HEX);
  const boardWidth = BOARD_WIDTH * hexSize;
  const traySize = Math.min(
    hexSize * 0.74,
    (h - 12) / 3 / PIECE_HEIGHT,
    (w - fixed - boardWidth) / PIECE_WIDTH,
  );
  const trayColumn = PIECE_WIDTH * traySize + radius * 2 + 28;
  const boardX =
    left +
    clamp(
      w / 2,
      hudMin + 22 + boardWidth / 2,
      Math.max(hudMin + 22 + boardWidth / 2, w - trayColumn - boardWidth / 2),
    );
  const columnX = boardX + boardWidth / 2;
  const columnWidth = Math.min(left + w - columnX, trayColumn + 24);
  const rowHeight = Math.min(h / 3, PIECE_HEIGHT * hexSize * 0.9);
  const y0 = top + (h - rowHeight * 3) / 2;
  const tray = (index: number): TrayLayout => {
    const y = y0 + rowHeight * (index + 0.5);
    const rotateX = columnX + columnWidth - radius - 8;
    const boxWidth = rotateX - radius - 8 - columnX;
    return {
      center: { x: columnX + boxWidth / 2, y },
      box: { x: columnX, y: y - rowHeight / 2, width: boxWidth, height: rowHeight },
      rotate: { center: { x: rotateX, y }, radius },
    };
  };
  const boardLeft = boardX - boardWidth / 2;
  const hudWidth = Math.min(boardLeft - left - 22, 320);
  const hudX = boardLeft - 8 - hudWidth;
  const boardTop = top + h / 2 - (BOARD_HEIGHT * hexSize) / 2;
  const line = clamp(hexSize * 2.5, 44, 110);
  return {
    width,
    height,
    orientation: 'landscape',
    hexSize,
    board: { x: boardX, y: top + h / 2 },
    traySize,
    trays: [tray(0), tray(1), tray(2)],
    hud: {
      score: { x: hudX, y: boardTop + 4, width: hudWidth, height: line },
      time: { x: hudX, y: boardTop + 4 + line, width: hudWidth, height: line },
      streak: { x: hudX, y: boardTop + 4 + line * 2, width: hudWidth, height: Math.max(20, line * 0.6) },
      pause: { x: hudX, y: top + h / 2 + (BOARD_HEIGHT * hexSize) / 2 - 52, width: 48, height: 48 },
    },
    banner: { x: boardX, y: boardTop + hexSize * 1.9, size: bannerSize(width, hexSize) },
  };
};
