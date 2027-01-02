/** What each part of the game offers to the others. Every part is built against this file only. */
import type { Container } from 'pixi.js';
import type { Settings } from './app/storage';
import type {
  Cell,
  CellIndex,
  ClearResult,
  ColorId,
  EndReason,
  GameSummary,
  Multiplier,
  Phase,
  Piece,
  PlaceResult,
  SlotIndex,
  Tile,
  TraySlot,
} from './core/types';
import type { Layout, Point } from './view/layout';

/** src/core/game.ts, `class Game implements IGame`, `new Game({ seed?, durationMs? })`. No timers of its own. */
export interface IGame {
  readonly phase: Phase;
  readonly score: number;
  readonly streak: number;
  readonly timeLeftMs: number;
  readonly durationMs: number;
  /** 61 entries in CELLS order. */
  readonly board: readonly (Tile | null)[];
  readonly trays: readonly [TraySlot, TraySlot, TraySlot];
  /** Set once the phase is 'over'. */
  readonly summary: GameSummary | null;
  start(): void;
  pause(): void;
  resume(): void;
  /** Advances the clock. Returns 'time' on the one call that ends the game, otherwise null. */
  tick(elapsedMs: number): EndReason | null;
  /** Turns the piece 60 degrees clockwise. Null unless playing. */
  rotate(slot: SlotIndex): Piece | null;
  /** The cells the piece would fill, or null if it does not fit. The ghost and the drop both use this. */
  targetCells(slot: SlotIndex, anchor: Cell): readonly CellIndex[] | null;
  /** The cells that dropping there would clear; empty when none. */
  previewClear(slot: SlotIndex, anchor: Cell): readonly CellIndex[];
  place(slot: SlotIndex, anchor: Cell): PlaceResult | null;
}

/** A tile taken off the board's books, still on screen. Whoever receives it animates and destroys it. */
export interface DetachedTile {
  readonly cell: CellIndex;
  readonly color: ColorId;
  /** Positioned in stage coordinates, centred on its own origin. */
  readonly node: Container;
}

/** src/view/BoardView.ts, `class BoardView implements IBoardView`, `new BoardView()`. */
export interface IBoardView {
  readonly root: Container;
  setLayout(layout: Layout): void;
  /** Shows exactly these tiles at once, without animation. */
  setTiles(tiles: readonly (Tile | null)[]): void;
  /** Adds tiles with a small landing pop. */
  placeTiles(cells: readonly CellIndex[], tile: Tile): void;
  /** Frees the cells immediately, so new tiles can land there while the old ones still animate. */
  detachTiles(cells: readonly CellIndex[]): DetachedTile[];
  /** Shows where the piece will land and which cells would clear. Null hides it. */
  setGhost(ghost: { cells: readonly CellIndex[]; color: ColorId; clears: readonly CellIndex[] } | null): void;
  /** The burning ring around the board. `fraction` is 1 at the start, 0 at the end. */
  setTime(fraction: number, urgent: boolean): void;
  /** Stops the ring's pulse in the last seconds. */
  setReducedMotion(on: boolean): void;
  /** Centre of a cell in stage coordinates. */
  cellPosition(cell: CellIndex): Point;
}

export interface TrayHooks {
  /** False while paused, counting down or over: nothing can be picked up or rotated. */
  canInteract(): boolean;
  rotate(slot: SlotIndex): void;
  /** The ONLY legality test. */
  targetCells(slot: SlotIndex, anchor: Cell): readonly CellIndex[] | null;
  pickedUp(slot: SlotIndex): void;
  /** Called only when the landing spot changes; null when there is no legal spot under the piece. */
  hover(slot: SlotIndex, anchor: Cell | null): void;
  /** The piece was released on a legal spot. */
  drop(slot: SlotIndex, anchor: Cell): void;
  /** The piece was released anywhere else, or the drag was cancelled, and flies back. */
  returned(slot: SlotIndex): void;
}

/** src/view/TrayView.ts, `class TrayView implements ITrayView`, `new TrayView(hooks)`. Owns trays, dragging and input. */
export interface ITrayView {
  /** Trays and rotate buttons. */
  readonly root: Container;
  /** The dragged piece; sits above everything on the board. */
  readonly dragLayer: Container;
  readonly dragging: SlotIndex | null;
  setLayout(layout: Layout): void;
  /** Shows these trays at once. `deal` animates the pieces popping in one after the other. */
  setSlots(slots: readonly [TraySlot, TraySlot, TraySlot], deal: boolean): void;
  /** After a drop: the next piece slides in, showing its multiplier if it has one. */
  refill(slot: SlotIndex, tray: TraySlot): void;
  /** After a rotation: turns the piece 60 degrees clockwise. Numbers stay upright. */
  rotated(slot: SlotIndex, piece: Piece): void;
  /** Stops a drag at once: the piece goes back and the ghost is cleared through hover(null). */
  cancelDrag(): void;
  /** Dims the trays when they cannot be used. */
  setEnabled(enabled: boolean): void;
  trayPosition(slot: SlotIndex): Point;
  destroy(): void;
}

/** src/fx/Effects.ts, `class Effects implements IEffects`, `new Effects()`. */
export interface IEffects {
  /** Above the board, below the dragged piece. */
  readonly root: Container;
  setLayout(layout: Layout): void;
  setReducedMotion(on: boolean): void;
  /** Small puff and "+5". No text for 0 points: a clear shows its own. */
  placed(at: readonly Point[], color: ColorId, points: number): void;
  /** Flash, honey burst, points and, for 2 or more lines, the combo text. Destroys the tiles when done. */
  cleared(result: ClearResult, tiles: readonly DetachedTile[], streak: number): void;
  /** A glowing drop carries the new multiplier from the board to the tray. */
  multiplierTo(from: Point, to: Point, multiplier: Multiplier): void;
  /** Once per second during the last ten seconds. */
  countdownPulse(secondsLeft: number): void;
  celebrate(): void;
  /** Removes everything at once, for a restart or going home. */
  reset(): void;
}

export type SoundName =
  | 'button'
  | 'pick'
  | 'rotate'
  | 'place'
  | 'invalid'
  | 'clear'
  | 'combo'
  | 'multiplier'
  | 'countdown'
  | 'go'
  | 'tick'
  | 'timeUp'
  | 'noMoves'
  | 'newBest';

/** src/audio/AudioEngine.ts, `class AudioEngine implements IAudio`, `new AudioEngine()`. All sound is made in code. */
export interface IAudio {
  /** Call inside the first touch or key press: browsers block sound before that. Safe to call again. */
  unlock(): void;
  /** `step` raises the pitch, for streaks and combos. */
  play(sound: SoundName, step?: number): void;
  setSound(on: boolean): void;
  setMusic(on: boolean): void;
  /** 'menu' is calm, 'game' has a pulse, 'off' fades out. */
  setScene(scene: 'menu' | 'game' | 'off'): void;
  /** 0 is normal; 1 is the last seconds. */
  setTension(level: number): void;
  /** When the tab or app is hidden or shown again. */
  setSuspended(suspended: boolean): void;
}

export type Screen = 'title' | 'help' | 'countdown' | 'game' | 'pause' | 'over';

export interface UIHooks {
  play(): void;
  pause(): void;
  resume(): void;
  restart(): void;
  home(): void;
  openHelp(): void;
  closeHelp(): void;
  setSetting(name: keyof Settings, on: boolean): void;
}

/** src/ui/UI.ts, `class UI implements IUI`, `new UI(host, hooks)`. Plain HTML and CSS above the canvas. */
export interface IUI {
  readonly screen: Screen;
  setLayout(layout: Layout): void;
  show(screen: Exclude<Screen, 'over' | 'countdown'>): void;
  showOver(summary: GameSummary, best: number, isNewBest: boolean): void;
  /** 3, 2, 1, Go. Resolves true when finished, false when `show` interrupted it. */
  countdown(onStep: (step: 3 | 2 | 1 | 0) => void): Promise<boolean>;
  setScore(score: number, animate: boolean): void;
  setTime(msLeft: number, urgent: boolean): void;
  setStreak(streak: number): void;
  setBest(best: number): void;
  setSettings(settings: Settings): void;
}
