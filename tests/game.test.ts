import { describe, expect, it } from 'vitest';
import { Game, type GameOptions } from '../src/core/game';
import { CELLS, cellIndex } from '../src/core/hex';
import { rotatedCells } from '../src/core/pieces';
import { createRng } from '../src/core/rng';
import { SHAPE_IDS } from '../src/core/shapes';
import type {
  Cell,
  CellIndex,
  Multiplier,
  Piece,
  PlaceResult,
  Rotation,
  ShapeId,
  SlotIndex,
  Tile,
  TraySlot,
} from '../src/core/types';

const SLOTS: readonly SlotIndex[] = [0, 1, 2];
const ROTATIONS: readonly Rotation[] = [0, 1, 2, 3, 4, 5];

let uid = 1000;
const piece = (shape: ShapeId, multiplier: Multiplier = 1, rotation: Rotation = 0): Piece => ({
  uid: uid++,
  shape,
  rotation,
  color: 1,
  multiplier,
  cells: rotatedCells(shape, rotation),
});
const slot = (current: Piece, next: Piece = piece('dot')): TraySlot => ({ current, next });
const trays = (a = slot(piece('dot')), b = slot(piece('dot')), c = slot(piece('dot'))) => [a, b, c] as const;

const at = (q: number, r: number): Cell => ({ q, r });
const idx = (cell: Cell): CellIndex => cellIndex(cell.q, cell.r);

/** A board with exactly these cells filled. */
const filled = (cells: readonly Cell[], multipliers: ReadonlyMap<CellIndex, Multiplier> = new Map()) => {
  const wanted = new Set(cells.map(idx));
  return CELLS.map((_, index): Tile | null =>
    wanted.has(index) ? { color: 2, multiplier: multipliers.get(index) ?? 1 } : null,
  );
};

const row = (r: number): Cell[] => CELLS.filter((cell) => cell.r === r);
const without = (cells: readonly Cell[], hole: Cell): Cell[] =>
  cells.filter((cell) => cell.q !== hole.q || cell.r !== hole.r);

const playing = (options: GameOptions = {}): Game => {
  const game = new Game({ seed: 1, ...options });
  game.start();
  return game;
};

const place = (game: Game, index: SlotIndex, cell: Cell): PlaceResult => {
  const result = game.place(index, cell);
  if (!result) throw new Error(`cannot place at ${cell.q},${cell.r}`);
  return result;
};

// Top row without its first cell: a dot there clears 5 cells.
const HOLE = at(0, -4);
const TOP = without(row(-4), HOLE);

describe('a new game', () => {
  it('is ready, empty and five minutes long', () => {
    const game = new Game({ seed: 3 });
    expect(game.phase).toBe('ready');
    expect(game.score).toBe(0);
    expect(game.streak).toBe(0);
    expect(game.durationMs).toBe(300_000);
    expect(game.timeLeftMs).toBe(300_000);
    expect(game.board).toHaveLength(61);
    expect(game.board.every((tile) => tile === null)).toBe(true);
    expect(game.summary).toBeNull();
    const pieces = game.trays.flatMap((tray) => [tray.current, tray.next]);
    expect(new Set(pieces.map((p) => p.uid)).size).toBe(6);
    expect(pieces.every((p) => p.multiplier === 1)).toBe(true);
  });

  it('deals the same pieces for the same seed, and others without one', () => {
    expect(new Game({ seed: 5 }).trays).toEqual(new Game({ seed: 5 }).trays);
    const unseeded = Array.from({ length: 5 }, () => JSON.stringify(new Game().trays));
    expect(new Set(unseeded).size).toBeGreaterThan(1);
  });

  it('never starts stuck', () => {
    for (let seed = 0; seed < 300; seed++) expect(playing({ seed }).phase).toBe('playing');
  });
});

describe('points', () => {
  it('gives 5 for any piece', () => {
    const game = playing({ setup: { trays: trays(slot(piece('chevron', 5))) } });
    const result = place(game, 0, at(0, 2));
    expect(result.placePoints).toBe(5);
    expect(result.clear).toBeNull();
    expect(result.score).toBe(5);
    expect(game.score).toBe(5);
  });

  it('gives 5 x 20 for a first clear of a 5-cell line, plus 5', () => {
    const game = playing({ setup: { board: filled(TOP), trays: trays() } });
    const result = place(game, 0, HOLE);
    expect(result.clear).toMatchObject({ base: 20, combo: 1, points: 100, granted: 2 });
    expect(result.clear?.lines).toEqual([{ line: 0, cells: row(-4).map(idx), points: 100 }]);
    expect(result.clear?.cells).toEqual(row(-4).map(idx));
    expect(result.score).toBe(105);
    expect(result.streak).toBe(1);
    expect(game.board.every((tile) => tile === null)).toBe(true);
  });

  it('multiplies only the 3x tile itself', () => {
    const board = filled(TOP, new Map([[idx(at(2, -4)), 3]]));
    const result = place(playing({ setup: { board, trays: trays() } }), 0, HOLE);
    expect(result.clear?.points).toBe(140);
    expect(result.score).toBe(145);
  });

  // (1,-4) lies on the 5-cell top row and on the 6-cell line q + r = -3.
  const shared = at(1, -4);
  const slant = CELLS.filter((cell) => cell.q + cell.r === -3);
  const cross = [...without(row(-4), shared), ...without(slant, shared)];

  it('multiplies two lines by two and counts the shared tile in both', () => {
    expect(slant).toHaveLength(6);
    const game = playing({ setup: { board: filled(cross), trays: trays() } });
    const result = place(game, 0, shared);
    expect(result.clear).toMatchObject({ combo: 2, points: 440 });
    expect(result.clear?.lines.map((line) => line.points).sort()).toEqual([100, 120]);
    expect(result.clear?.cells).toHaveLength(10);
    expect(new Set(result.clear?.cells).size).toBe(10);
    expect(result.score).toBe(445);
  });

  it('counts the multiplier of a shared tile in both lines', () => {
    const setup = { board: filled(cross), trays: trays(slot(piece('dot', 2))) };
    const result = place(playing({ setup }), 0, shared);
    expect(result.clear?.points).toBe((120 + 140) * 2);
  });

  it('gives 30 per tile on the second clearing move in a row', () => {
    const game = playing({ setup: { board: filled(TOP), trays: trays(), streak: 1 } });
    const result = place(game, 0, HOLE);
    expect(result.clear).toMatchObject({ base: 30, points: 150, granted: 3 });
    expect(result.score).toBe(155);
    expect(result.streak).toBe(2);
  });

  it('keeps raising the base without a limit', () => {
    const game = playing({ setup: { board: filled(TOP), trays: trays(), streak: 11 } });
    expect(place(game, 0, HOLE).clear).toMatchObject({ base: 130, points: 650, granted: 5 });
  });
});

describe('multipliers and streak', () => {
  const rows = [-4, -2, 0, 2, 4];
  const holes = rows.map((r) => row(r)[2] as Cell);
  const board = filled(rows.flatMap((r, i) => without(row(r), holes[i] as Cell)));
  const dots = () => trays();
  const order: readonly SlotIndex[] = [0, 1, 2, 0, 1];

  it('carries 2, 3, 4, 5, 5 into the emptied tray and prints them on tiles', () => {
    const game = playing({ setup: { board, trays: dots() } });
    const granted: number[] = [];
    const points: number[] = [];
    order.forEach((index, i) => {
      const incoming = game.trays[index].next;
      const result = place(game, index, holes[i] as Cell);
      granted.push(result.clear?.granted ?? 0);
      points.push(result.clear?.points ?? 0);
      expect(result.tray).toEqual(game.trays[index]);
      expect(result.tray.current).toEqual({ ...incoming, multiplier: result.clear?.granted });
      expect(result.tray.next.multiplier).toBe(1);
      expect(result.tray.next.uid).not.toBe(incoming.uid);
    });
    expect(granted).toEqual([2, 3, 4, 5, 5]);
    // The 4th and 5th moves use pieces that carry 2x and 3x.
    expect(points).toEqual([5 * 20, 7 * 30, 9 * 40, (6 + 2) * 50, (5 - 1 + 3) * 60]);
  });

  it('resets on a move that clears nothing, but keeps printed tiles', () => {
    const setup = { board: filled(TOP), trays: trays(slot(piece('dot', 3), piece('bar'))), streak: 2 };
    const game = playing({ setup });
    const first = place(game, 0, at(0, 0));
    expect(first.clear).toBeNull();
    expect(first.streak).toBe(0);
    expect(game.streak).toBe(0);
    expect(first.tray.current).toMatchObject({ shape: 'bar', multiplier: 1 });
    expect(game.board[idx(at(0, 0))]).toEqual({ color: 1, multiplier: 3 });
    const second = place(game, 1, HOLE);
    expect(second.clear).toMatchObject({ base: 20, granted: 2 });
    expect(game.board[idx(at(0, 0))]).toEqual({ color: 1, multiplier: 3 });
  });

  it('drops a carried multiplier when the incoming piece follows a miss', () => {
    const game = playing({ setup: { trays: trays(slot(piece('dot'), piece('dot', 4))) } });
    expect(place(game, 0, at(0, 0)).tray.current.multiplier).toBe(1);
  });
});

describe('placing and rotating', () => {
  it('keeps everything but the turn when rotating', () => {
    const game = playing({ setup: { trays: trays(slot(piece('boomerang', 4))) } });
    const before = game.trays[0].current;
    const turned = game.rotate(0);
    expect(turned).toEqual({ ...before, rotation: 1, cells: rotatedCells('boomerang', 1) });
    expect(game.trays[0].current).toEqual(turned);
    for (let i = 0; i < 5; i++) game.rotate(0);
    expect(game.trays[0].current).toEqual(before);
  });

  it('fills exactly the target cells for every shape, rotation and anchor', () => {
    let legal = 0;
    for (const shape of SHAPE_IDS) {
      for (const rotation of ROTATIONS) {
        const tray = trays(slot(piece(shape, 1, rotation)));
        for (const anchor of CELLS) {
          const game = playing({ setup: { trays: tray } });
          const target = game.targetCells(0, anchor);
          const result = game.place(0, anchor);
          if (!target) {
            expect(result).toBeNull();
            continue;
          }
          legal++;
          expect(result?.cells).toEqual(target);
          const occupied = game.board.flatMap((tile, index) => (tile ? [index] : []));
          expect(occupied).toEqual([...target].sort((a, b) => a - b));
        }
      }
    }
    expect(legal).toBeGreaterThan(2000);
  });

  it('refuses taken cells, cells off the board and anchors off the board', () => {
    const game = playing({ setup: { board: filled([at(1, 0)]), trays: trays(slot(piece('pair'))) } });
    expect(game.targetCells(0, at(0, 0))).toBeNull();
    expect(game.targetCells(0, at(4, 0))).toBeNull();
    expect(game.targetCells(0, at(9, 9))).toBeNull();
    expect(game.place(0, at(0, 0))).toBeNull();
    expect(game.score).toBe(0);
  });

  it('previews the clear without changing anything', () => {
    const game = playing({ setup: { board: filled(TOP), trays: trays() } });
    const before = JSON.stringify([game.board, game.trays, game.score, game.streak]);
    expect(game.previewClear(0, HOLE)).toEqual(row(-4).map(idx));
    expect(game.previewClear(0, at(0, 0))).toEqual([]);
    expect(game.previewClear(0, at(1, -4))).toEqual([]);
    expect(JSON.stringify([game.board, game.trays, game.score, game.streak])).toBe(before);
  });

  it('cannot be corrupted from outside', () => {
    const board = filled([at(1, 0)]);
    const tray = trays();
    const game = playing({ setup: { board, trays: tray } });
    board[0] = { color: 0, multiplier: 5 };
    expect(game.board[0]).toBeNull();
    expect(() => (game.board as (Tile | null)[]).push(null)).toThrow(TypeError);
    expect(() => {
      (game.board[idx(at(1, 0))] as { multiplier: number }).multiplier = 5;
    }).toThrow(TypeError);
    expect(() => (game.trays as unknown as TraySlot[]).reverse()).toThrow(TypeError);
    expect(() => {
      (game.trays[0] as { current: Piece }).current = piece('bar');
    }).toThrow(TypeError);
    expect(() => (game.trays[0].current.cells as Cell[]).pop()).toThrow(TypeError);
    expect(() => {
      (game.trays[0].current.cells[0] as { q: number }).q = 3;
    }).toThrow(TypeError);
    expect(Object.isFrozen(tray[0].current)).toBe(false);
  });
});

describe('game over', () => {
  // No two of these cells touch, and every line holds at least one of them.
  const holes = CELLS.filter((cell) => (((cell.q - cell.r) % 3) + 3) % 3 === 0);
  const honeycomb = filled(CELLS.filter((cell) => !holes.includes(cell)));

  it('ends at once when no tray piece fits in any rotation', () => {
    const setup = {
      board: honeycomb,
      trays: trays(slot(piece('dot'), piece('bar')), slot(piece('pair')), slot(piece('pair'))),
    };
    const game = playing({ setup });
    expect(game.phase).toBe('playing');
    const result = place(game, 0, at(0, 0));
    expect(result.clear).toBeNull();
    expect(result.over).toBe('no-moves');
    expect(game.phase).toBe('over');
    expect(game.summary).toEqual({
      score: 5,
      reason: 'no-moves',
      lines: 0,
      bestCombo: 0,
      longestStreak: 0,
      pieces: 1,
    });
    expect(game.tick(1000)).toBeNull();
    expect(game.timeLeftMs).toBe(300_000);
  });

  it('frees the cleared cells before looking for a move', () => {
    const board = filled(without(CELLS.slice(), at(0, 0)));
    const big = () => slot(piece('boomerang'), piece('chevron'));
    const game = playing({ setup: { board, trays: trays(slot(piece('dot'), piece('beam')), big(), big()) } });
    const result = place(game, 0, at(0, 0));
    expect(result.clear?.combo).toBe(27);
    expect(result.over).toBeNull();
    expect(game.phase).toBe('playing');
  });

  it('ends once when the time runs out, even with a large tick', () => {
    const game = playing({ durationMs: 10_000 });
    expect(game.tick(4000)).toBeNull();
    expect(game.timeLeftMs).toBe(6000);
    expect(game.tick(999_999)).toBe('time');
    expect(game.timeLeftMs).toBe(0);
    expect(game.phase).toBe('over');
    expect(game.summary).toMatchObject({ reason: 'time', score: 0, pieces: 0 });
    expect(game.tick(1000)).toBeNull();
  });

  it('ignores negative and non-finite ticks', () => {
    const game = playing();
    for (const bad of [-5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(game.tick(bad)).toBeNull();
    }
    expect(game.timeLeftMs).toBe(300_000);
    expect(game.phase).toBe('playing');
  });

  it('sums up lines, best combo, longest streak and pieces', () => {
    const hole = at(1, -4);
    const slant = CELLS.filter((cell) => cell.q + cell.r === -3);
    const board = filled([...without(row(-4), hole), ...without(slant, hole)]);
    const game = playing({ setup: { board, trays: trays() }, durationMs: 1000 });
    place(game, 0, hole);
    place(game, 1, at(0, 0));
    game.tick(1000);
    expect(game.summary).toEqual({
      score: 450,
      reason: 'time',
      lines: 2,
      bestCombo: 2,
      longestStreak: 1,
      pieces: 2,
    });
    expect(game.streak).toBe(0);
  });
});

describe('phases', () => {
  const nothingWorks = (game: Game): void => {
    const before = JSON.stringify([game.board, game.trays, game.score, game.timeLeftMs]);
    expect(game.rotate(0)).toBeNull();
    expect(game.targetCells(0, at(0, 0))).toBeNull();
    expect(game.previewClear(0, at(0, 0))).toEqual([]);
    expect(game.place(0, at(0, 0))).toBeNull();
    expect(game.tick(1000)).toBeNull();
    expect(JSON.stringify([game.board, game.trays, game.score, game.timeLeftMs])).toBe(before);
  };

  it('does nothing before start, while paused or when over', () => {
    const game = new Game({ seed: 1 });
    nothingWorks(game);
    game.pause();
    game.resume();
    expect(game.phase).toBe('ready');
    game.start();
    game.resume();
    expect(game.phase).toBe('playing');
    game.pause();
    expect(game.phase).toBe('paused');
    nothingWorks(game);
    game.start();
    expect(game.phase).toBe('paused');
    game.resume();
    expect(game.phase).toBe('playing');
    game.tick(300_000);
    nothingWorks(game);
    game.start();
    game.pause();
    game.resume();
    expect(game.phase).toBe('over');
  });
});

describe('random play', () => {
  const legalMoves = (game: Game): [SlotIndex, number, Cell][] => {
    const moves: [SlotIndex, number, Cell][] = [];
    for (const index of SLOTS) {
      for (let turns = 0; turns < 6; turns++) {
        for (const cell of CELLS) if (game.targetCells(index, cell)) moves.push([index, turns, cell]);
        game.rotate(index);
      }
    }
    return moves;
  };

  it('finishes 200 games with consistent totals', () => {
    const rng = createRng(99);
    const ends = { time: 0, 'no-moves': 0 };
    let pieces = 0;
    let score = 0;
    for (let seed = 0; seed < 200; seed++) {
      const game = playing({ seed });
      let total = 0;
      let lines = 0;
      let placed = 0;
      while (game.phase === 'playing') {
        const moves = legalMoves(game);
        expect(moves.length).toBeGreaterThan(0);
        const [index, turns, cell] = moves[Math.floor(rng() * moves.length)] as [SlotIndex, number, Cell];
        for (let i = 0; i < turns; i++) game.rotate(index);
        const result = place(game, index, cell);
        total += result.placePoints + (result.clear?.points ?? 0);
        lines += result.clear?.combo ?? 0;
        placed++;
        expect(result.score).toBe(total);
        // A random player takes 1 to 7 seconds a move.
        if (!result.over) game.tick(1000 + rng() * 6000);
      }
      const summary = game.summary;
      expect(summary).toMatchObject({ score: total, lines, pieces: placed });
      if (summary) ends[summary.reason]++;
      pieces += placed;
      score += total;
    }
    console.info(
      `random play: ${ends.time} by time, ${ends['no-moves']} by no-moves, ` +
        `${(pieces / 200).toFixed(1)} pieces and ${(score / 200).toFixed(0)} points on average`,
    );
    expect(ends.time + ends['no-moves']).toBe(200);
    expect(ends['no-moves']).toBeGreaterThan(100);
  }, 60_000);
});
