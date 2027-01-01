import type { IGame } from '../contracts';
import { CELLS, LINES } from './hex';
import { coveredCells, fitsAnywhere, randomPiece, rotatedCells } from './pieces';
import { createRng } from './rng';
import type {
  Cell,
  CellIndex,
  ClearedLine,
  ClearResult,
  EndReason,
  GameSummary,
  Multiplier,
  Phase,
  Piece,
  PlaceResult,
  Rotation,
  SlotIndex,
  Tile,
  TraySlot,
} from './types';

const DURATION_MS = 5 * 60 * 1000;
const PLACE_POINTS = 5;
const TILE_POINTS = 20;
const STREAK_STEP = 10;
const MAX_MULTIPLIER = 5;

/** Indexes into LINES of the lines that have a tile on every cell. */
const fullLines = (board: readonly (Tile | null)[]): number[] =>
  LINES.flatMap((cells, line) => (cells.every((cell) => board[cell]) ? [line] : []));

/** Printed on the next piece after a clearing move; `streak` includes that move. */
const grantedMultiplier = (streak: number): Multiplier => Math.min(MAX_MULTIPLIER, streak + 1) as Multiplier;

/** Scores the full lines of a board. `streak` includes this move, so it is at least 1. */
const scoreClear = (
  board: readonly (Tile | null)[],
  full: readonly number[],
  streak: number,
): ClearResult => {
  const base = TILE_POINTS + STREAK_STEP * (streak - 1);
  const lines: ClearedLine[] = full.map((line) => {
    const cells = LINES[line] ?? [];
    const points = cells.reduce((sum, cell) => sum + base * (board[cell]?.multiplier ?? 0), 0);
    return { line, cells, points };
  });
  const cells: CellIndex[] = [...new Set(lines.flatMap((line) => line.cells))].sort((a, b) => a - b);
  const combo = lines.length;
  const points = lines.reduce((sum, line) => sum + line.points, 0) * combo;
  return { lines, cells, base, combo, points, granted: grantedMultiplier(streak) };
};

type Trays = readonly [TraySlot, TraySlot, TraySlot];

export interface GameOptions {
  seed?: number;
  durationMs?: number;
  /** A prepared position, for tests and demos. */
  setup?: {
    board?: readonly (Tile | null)[];
    trays?: Trays;
    streak?: number;
  };
}

const freshSeed = (): number => globalThis.crypto?.getRandomValues(new Uint32Array(1))[0] ?? Date.now() >>> 0;

// Everything handed out is frozen, so the screen can hold on to it but never change the game.
const frozenTile = ({ color, multiplier }: Tile): Tile => Object.freeze({ color, multiplier });

const frozenPiece = (piece: Piece): Piece =>
  Object.freeze({ ...piece, cells: rotatedCells(piece.shape, piece.rotation) });

const frozenSlot = (current: Piece, next: Piece): TraySlot => Object.freeze({ current, next });

const withSlot = (trays: Trays, index: SlotIndex, tray: TraySlot): Trays => {
  const copy: [TraySlot, TraySlot, TraySlot] = [...trays];
  copy[index] = tray;
  return Object.freeze(copy);
};

export class Game implements IGame {
  readonly durationMs: number;

  private readonly rng: () => number;
  private nextUid = 0;
  private currentPhase: Phase = 'ready';
  private currentBoard: readonly (Tile | null)[];
  private currentTrays: Trays;
  private currentScore = 0;
  private currentStreak: number;
  private remainingMs: number;
  private result: GameSummary | null = null;
  private lines = 0;
  private bestCombo = 0;
  private longestStreak: number;
  private pieces = 0;

  constructor({ seed = freshSeed(), durationMs = DURATION_MS, setup = {} }: GameOptions = {}) {
    this.rng = createRng(seed);
    this.durationMs = durationMs;
    this.remainingMs = durationMs;
    this.currentStreak = setup.streak ?? 0;
    this.longestStreak = this.currentStreak;
    this.currentBoard = Object.freeze(
      CELLS.map((_, index) => {
        const tile = setup.board?.[index];
        return tile ? frozenTile(tile) : null;
      }),
    );
    this.currentTrays = this.dealTrays(setup.trays);
  }

  get phase(): Phase {
    return this.currentPhase;
  }

  get score(): number {
    return this.currentScore;
  }

  get streak(): number {
    return this.currentStreak;
  }

  get timeLeftMs(): number {
    return this.remainingMs;
  }

  get board(): readonly (Tile | null)[] {
    return this.currentBoard;
  }

  get trays(): Trays {
    return this.currentTrays;
  }

  get summary(): GameSummary | null {
    return this.result;
  }

  start(): void {
    if (this.currentPhase !== 'ready') return;
    this.currentPhase = 'playing';
    if (!this.hasMove()) this.end('no-moves');
  }

  pause(): void {
    if (this.currentPhase === 'playing') this.currentPhase = 'paused';
  }

  resume(): void {
    if (this.currentPhase === 'paused') this.currentPhase = 'playing';
  }

  tick(elapsedMs: number): EndReason | null {
    if (this.currentPhase !== 'playing' || !Number.isFinite(elapsedMs) || elapsedMs < 0) return null;
    this.remainingMs = Math.max(0, this.remainingMs - elapsedMs);
    if (this.remainingMs > 0) return null;
    this.end('time');
    return 'time';
  }

  rotate(slot: SlotIndex): Piece | null {
    if (this.currentPhase !== 'playing') return null;
    const { current, next } = this.currentTrays[slot];
    const rotation = ((current.rotation + 1) % 6) as Rotation;
    const turned = frozenPiece({ ...current, rotation });
    this.currentTrays = withSlot(this.currentTrays, slot, frozenSlot(turned, next));
    return turned;
  }

  targetCells(slot: SlotIndex, anchor: Cell): readonly CellIndex[] | null {
    if (this.currentPhase !== 'playing') return null;
    return coveredCells(this.currentBoard, this.currentTrays[slot].current.cells, anchor);
  }

  previewClear(slot: SlotIndex, anchor: Cell): readonly CellIndex[] {
    const cells = this.targetCells(slot, anchor);
    if (!cells) return [];
    const board = this.boardWith(cells, this.currentTrays[slot].current);
    return scoreClear(board, fullLines(board), this.currentStreak + 1).cells;
  }

  place(slot: SlotIndex, anchor: Cell): PlaceResult | null {
    const cells = this.targetCells(slot, anchor);
    if (!cells) return null;
    const { current: piece, next } = this.currentTrays[slot];
    const board = this.boardWith(cells, piece);
    const full = fullLines(board);
    this.currentStreak = full.length > 0 ? this.currentStreak + 1 : 0;
    const clear = full.length > 0 ? scoreClear(board, full, this.currentStreak) : null;
    for (const cell of clear?.cells ?? []) board[cell] = null;
    this.currentBoard = Object.freeze(board);
    this.currentScore += PLACE_POINTS + (clear?.points ?? 0);
    this.count(clear);

    const tray = frozenSlot(this.promote(next, clear?.granted ?? 1), this.deal());
    this.currentTrays = withSlot(this.currentTrays, slot, tray);
    const over = this.hasMove() ? null : 'no-moves';
    if (over) this.end(over);

    return {
      slot,
      piece,
      cells,
      placePoints: PLACE_POINTS,
      clear,
      tray,
      score: this.currentScore,
      streak: this.currentStreak,
      over,
    };
  }

  private dealTrays(prepared: Trays | undefined): Trays {
    if (prepared) {
      this.nextUid = Math.max(...prepared.flatMap(({ current, next }) => [current.uid, next.uid])) + 1;
      const [a, b, c] = prepared.map(({ current, next }) =>
        frozenSlot(frozenPiece(current), frozenPiece(next)),
      ) as [TraySlot, TraySlot, TraySlot];
      return Object.freeze([a, b, c] as const);
    }
    const slot = (): TraySlot => frozenSlot(this.deal(), this.deal());
    return Object.freeze([slot(), slot(), slot()] as const);
  }

  private deal(): Piece {
    return randomPiece(this.nextUid++, this.rng);
  }

  private promote(piece: Piece, multiplier: Multiplier): Piece {
    return frozenPiece({ ...piece, multiplier });
  }

  private boardWith(cells: readonly CellIndex[], piece: Piece): (Tile | null)[] {
    const board = [...this.currentBoard];
    const tile = frozenTile(piece);
    for (const cell of cells) board[cell] = tile;
    return board;
  }

  private count(clear: ClearResult | null): void {
    this.pieces++;
    this.lines += clear?.combo ?? 0;
    this.bestCombo = Math.max(this.bestCombo, clear?.combo ?? 0);
    this.longestStreak = Math.max(this.longestStreak, this.currentStreak);
  }

  private hasMove(): boolean {
    return this.currentTrays.some(({ current }) => fitsAnywhere(this.currentBoard, current.shape));
  }

  private end(reason: EndReason): void {
    this.currentPhase = 'over';
    this.result = Object.freeze({
      score: this.currentScore,
      reason,
      lines: this.lines,
      bestCombo: this.bestCombo,
      longestStreak: this.longestStreak,
      pieces: this.pieces,
    });
  }
}
