/** Plain data shared by the rules and the screen. No drawing code in src/core. */

/** A hexagon position in axial coordinates. +q points right, +r points down-right. */
export interface Cell {
  readonly q: number;
  readonly r: number;
}

/** Index of a board cell, 0..60, in the order of CELLS (top row first, left to right). */
export type CellIndex = number;
export type ColorId = 0 | 1 | 2 | 3;
export type Multiplier = 1 | 2 | 3 | 4 | 5;
export type Rotation = 0 | 1 | 2 | 3 | 4 | 5;
export type SlotIndex = 0 | 1 | 2;

export type ShapeId =
  | 'dot'
  | 'pair'
  | 'triangle'
  | 'trident'
  | 'beam'
  | 'cup'
  | 'bar'
  | 'diamond'
  | 'bend'
  | 'fork'
  | 'boomerang'
  | 'chevron';

/** A tile lying on the board. A multiplier above 1 is printed on it. */
export interface Tile {
  readonly color: ColorId;
  readonly multiplier: Multiplier;
}

export interface Piece {
  /** Unique within one game; lets the screen tell two equal-looking pieces apart. */
  readonly uid: number;
  readonly shape: ShapeId;
  readonly rotation: Rotation;
  readonly color: ColorId;
  readonly multiplier: Multiplier;
  /** Offsets from the anchor cell, already rotated. Always contains (0,0). */
  readonly cells: readonly Cell[];
}

export interface TraySlot {
  readonly current: Piece;
  /** The piece that moves into this tray once `current` is placed. */
  readonly next: Piece;
}

export type Phase = 'ready' | 'playing' | 'paused' | 'over';
export type EndReason = 'time' | 'no-moves';

export interface ClearedLine {
  /** Index into LINES. */
  readonly line: number;
  readonly cells: readonly CellIndex[];
  /** Points of this line before the combo is applied. */
  readonly points: number;
}

export interface ClearResult {
  readonly lines: readonly ClearedLine[];
  /** Every cleared cell once, even when two lines share it. */
  readonly cells: readonly CellIndex[];
  /** Points per tile for this move: 20, 30, 40, ... */
  readonly base: number;
  /** Number of lines cleared by this move; the line points are multiplied by it. */
  readonly combo: number;
  /** Sum of the line points times `combo`. Does not include the +5 for placing. */
  readonly points: number;
  /** Printed on the piece that has just moved into the emptied tray. */
  readonly granted: Multiplier;
}

export interface PlaceResult {
  readonly slot: SlotIndex;
  readonly piece: Piece;
  readonly cells: readonly CellIndex[];
  /** Always 5. */
  readonly placePoints: number;
  readonly clear: ClearResult | null;
  /** The tray after the move. */
  readonly tray: TraySlot;
  readonly score: number;
  readonly streak: number;
  /** Set when this move ended the game. */
  readonly over: EndReason | null;
}

export interface GameSummary {
  readonly score: number;
  readonly reason: EndReason;
  readonly lines: number;
  readonly bestCombo: number;
  readonly longestStreak: number;
  readonly pieces: number;
}
