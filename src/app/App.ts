import { gsap } from 'gsap';
import { Application, Container } from 'pixi.js';
import { AudioEngine } from '../audio/AudioEngine';
import type { IAudio, IBoardView, IEffects, ITrayView, IUI, SoundName } from '../contracts';
import { Game, type GameOptions } from '../core/game';
import { cellIndex } from '../core/hex';
import type { Cell, CellIndex, EndReason, PlaceResult, SlotIndex } from '../core/types';
import { Effects } from '../fx/Effects';
import { UI } from '../ui/UI';
import { Background } from '../view/Background';
import { BoardView } from '../view/BoardView';
import { computeLayout, type Insets, type Layout, type Point } from '../view/layout';
import { TrayView } from '../view/TrayView';
import { THEME } from '../view/theme';
import { loadFonts, pruneTileTextures } from '../view/tiles';
import {
  loadBest,
  loadHelpSeen,
  loadSettings,
  type Settings,
  saveBest,
  saveHelpSeen,
  saveSettings,
} from './storage';

const URGENT_MS = 10_000;
const TENSE_MS = 30_000;
/** Time to see the last effects, and for "no moves" to see why, before the end screen covers the board. */
const END_DELAY_MS: Readonly<Record<EndReason, number>> = { time: 1100, 'no-moves': 1900 };
/** A longer gap between two frames means the device slept: that time is not the player's. */
const MAX_FRAME_MS = 1000;
/** Effects of the old size are long gone by then, so their pictures can be freed. */
const PRUNE_DELAY_MS = 4000;

type HelpReturn = 'title' | 'pause' | 'round';

/** Connects rules, views, sound and screens. The only place that knows all of them. */
export class App {
  private readonly pixi = new Application();
  /** Everything that belongs to a round; hidden behind the title. */
  private readonly world = new Container();
  /** Board and trays. Fades out under the end screen, so that only the celebration shows behind it. */
  private readonly table = new Container();
  private readonly background = new Background();
  private readonly board: IBoardView = new BoardView();
  private readonly effects: IEffects = new Effects();
  private readonly audio: IAudio = new AudioEngine();
  private readonly trays: ITrayView;
  private readonly ui: IUI;

  private game: Game;
  private settings: Settings = loadSettings();
  private best = loadBest();
  /** Also kept here: storage can be refused. */
  private helpSeen = loadHelpSeen();
  /** Goes up whenever a round starts or is left; anything delayed checks it before acting. */
  private round = 0;
  private helpReturn: HelpReturn = 'title';
  private layout: Layout | null = null;
  private lastFrame = 0;
  private lastSecond = Number.POSITIVE_INFINITY;
  private pruneTimer = 0;

  constructor(
    private readonly gameHost: HTMLElement,
    uiHost: HTMLElement,
    private readonly gameOptions: GameOptions = {},
  ) {
    this.game = new Game(gameOptions);
    this.trays = new TrayView({
      canInteract: () => this.game.phase === 'playing',
      rotate: (slot) => this.rotate(slot),
      targetCells: (slot, anchor) => this.game.targetCells(slot, anchor),
      pickedUp: () => this.audio.play('pick'),
      hover: (slot, anchor) => this.hover(slot, anchor),
      drop: (slot, anchor) => this.drop(slot, anchor),
      returned: () => {
        if (this.game.phase === 'playing') this.audio.play('invalid');
      },
    });
    this.ui = new UI(uiHost, {
      play: () => this.pressed(() => this.pressPlay()),
      pause: () => this.pressed(() => this.pause()),
      resume: () => this.pressed(() => this.resume()),
      restart: () => this.pressed(() => this.startRound()),
      home: () => this.pressed(() => this.goHome()),
      openHelp: () => this.pressed(() => this.openHelp()),
      closeHelp: () => this.pressed(() => this.closeHelp()),
      setSetting: (name, on) => this.changeSetting(name, on),
    });
  }

  async start(): Promise<void> {
    await Promise.all([
      loadFonts(),
      this.pixi.init({
        background: THEME.page,
        antialias: true,
        autoDensity: true,
        resolution: Math.min(3, window.devicePixelRatio || 1),
        preference: 'webgl',
        powerPreference: 'high-performance',
      }),
    ]);
    this.gameHost.append(this.pixi.canvas);
    this.table.addChild(this.board.root, this.trays.root);
    this.world.addChild(this.table, this.effects.root, this.trays.dragLayer);
    this.pixi.stage.addChild(this.background.root, this.world);

    this.applySettings();
    this.ui.setBest(this.best);
    this.watchDevice();
    this.resize();
    this.goHome();
    this.pixi.ticker.add(() => this.frame());
  }

  // --- Rounds ---

  private pressed(action: () => void): void {
    this.audio.play('button');
    action();
  }

  private pressPlay(): void {
    if (this.helpSeen) this.startRound();
    else this.showHelp('round');
  }

  private startRound(): void {
    this.leaveRound();
    this.game = new Game(this.gameOptions);
    this.world.visible = true;
    this.board.setTiles(this.game.board);
    this.board.setTime(1, false);
    this.trays.setSlots(this.game.trays, true);
    this.ui.setScore(0, false);
    this.ui.setStreak(0);
    this.ui.setTime(this.game.timeLeftMs, false);
    this.audio.setScene('game');
    void this.runCountdown();
  }

  private async runCountdown(): Promise<void> {
    const round = ++this.round;
    this.trays.setEnabled(false);
    const finished = await this.ui.countdown((step) =>
      this.audio.play(step === 0 ? 'go' : 'countdown', 3 - step),
    );
    if (!finished || round !== this.round) return;
    this.game.start();
    this.trays.setEnabled(true);
    this.ui.show('game');
  }

  /** Clears everything that could still be moving or waiting from the round before. */
  private leaveRound(): void {
    this.round++;
    this.trays.cancelDrag();
    this.trays.setEnabled(false);
    this.board.setGhost(null);
    this.effects.reset();
    gsap.killTweensOf(this.table);
    this.table.alpha = 1;
    this.audio.setTension(0);
    this.lastSecond = Number.POSITIVE_INFINITY;
  }

  private goHome(): void {
    this.leaveRound();
    this.world.visible = false;
    this.ui.show('title');
    this.audio.setScene('menu');
  }

  private pause(): void {
    const countingDown = this.ui.screen === 'countdown';
    if (this.game.phase !== 'playing' && !countingDown) return;
    if (countingDown) this.round++;
    this.game.pause();
    this.trays.cancelDrag();
    this.trays.setEnabled(false);
    this.ui.show('pause');
    this.audio.setScene('menu');
  }

  private resume(): void {
    this.audio.setScene('game');
    if (this.game.phase === 'ready') {
      void this.runCountdown();
      return;
    }
    this.game.resume();
    this.trays.setEnabled(true);
    this.ui.show('game');
  }

  private finish(reason: EndReason): void {
    this.trays.cancelDrag();
    this.trays.setEnabled(false);
    this.board.setGhost(null);
    this.audio.setTension(0);
    this.audio.setScene('off');
    this.audio.play(reason === 'time' ? 'timeUp' : 'noMoves');
    this.vibrate([40, 60, 80]);
    const summary = this.game.summary;
    if (!summary) return;
    // Another open tab may have saved a better one since.
    this.best = Math.max(this.best, loadBest());
    const isNewBest = summary.score > this.best;
    if (isNewBest) {
      this.best = summary.score;
      saveBest(this.best);
    }
    this.ui.setBest(this.best);
    const round = this.round;
    window.setTimeout(() => {
      if (round !== this.round) return;
      this.ui.showOver(summary, this.best, isNewBest);
      gsap.to(this.table, { alpha: 0, duration: 0.3 });
      this.audio.setScene('menu');
      if (!isNewBest) return;
      this.effects.celebrate();
      this.audio.play('newBest');
    }, END_DELAY_MS[reason]);
  }

  // --- Moves ---

  private rotate(slot: SlotIndex): void {
    const piece = this.game.rotate(slot);
    if (!piece) return;
    this.trays.rotated(slot, piece);
    this.audio.play('rotate');
  }

  private hover(slot: SlotIndex, anchor: Cell | null): void {
    const cells = anchor && this.game.targetCells(slot, anchor);
    this.board.setGhost(
      cells && {
        cells,
        color: this.game.trays[slot].current.color,
        clears: this.game.previewClear(slot, anchor),
      },
    );
  }

  private drop(slot: SlotIndex, anchor: Cell): void {
    const result = this.game.place(slot, anchor);
    if (!result) {
      this.trays.setSlots(this.game.trays, false);
      return;
    }
    const { piece } = result;
    this.board.placeTiles(result.cells, { color: piece.color, multiplier: piece.multiplier });
    this.trays.refill(slot, result.tray);
    this.effects.placed(
      result.cells.map((cell) => this.board.cellPosition(cell)),
      piece.color,
      result.clear ? 0 : result.placePoints,
    );
    this.sound('place');
    this.vibrate(8);
    if (result.clear) this.showClear(result, result.clear);
    this.ui.setScore(result.score, true);
    this.ui.setStreak(result.streak);
    if (result.over) this.finish(result.over);
  }

  private showClear(result: PlaceResult, clear: NonNullable<PlaceResult['clear']>): void {
    const from = this.middleOf(clear.cells);
    this.effects.cleared(clear, this.board.detachTiles(clear.cells), result.streak);
    this.effects.multiplierTo(from, this.trays.trayPosition(result.slot), clear.granted);
    if (clear.combo > 1) this.sound('combo', clear.combo - 2);
    else this.sound('clear', result.streak - 1);
    this.sound('multiplier', clear.granted - 2);
    this.vibrate(clear.combo > 1 ? [20, 30, 40] : 22);
  }

  private middleOf(cells: readonly CellIndex[]): Point {
    const points = cells.map((cell) => this.board.cellPosition(cell));
    if (points.length === 0) return this.board.cellPosition(cellIndex(0, 0));
    return {
      x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
      y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
    };
  }

  // --- Clock ---

  private frame(): void {
    const now = performance.now();
    const elapsed = Math.min(MAX_FRAME_MS, now - this.lastFrame);
    this.lastFrame = now;
    if (this.game.phase !== 'playing') return;
    const ended = this.game.tick(elapsed);
    const left = this.game.timeLeftMs;
    const urgent = left <= URGENT_MS;
    this.board.setTime(left / this.game.durationMs, urgent);
    this.ui.setTime(left, urgent);
    this.audio.setTension(left <= TENSE_MS ? 1 : 0);
    const second = Math.ceil(left / 1000);
    if (urgent && second > 0 && second !== this.lastSecond) {
      this.effects.countdownPulse(second);
      this.sound('tick');
    }
    this.lastSecond = second;
    if (ended) this.finish(ended);
  }

  // --- Help, settings, sound ---

  private openHelp(): void {
    this.showHelp(this.ui.screen === 'pause' ? 'pause' : 'title');
  }

  private showHelp(returnTo: HelpReturn): void {
    this.helpReturn = returnTo;
    this.ui.show('help');
  }

  private closeHelp(): void {
    this.helpSeen = true;
    saveHelpSeen();
    if (this.helpReturn === 'round') this.startRound();
    else this.ui.show(this.helpReturn);
  }

  private changeSetting(name: keyof Settings, on: boolean): void {
    this.settings = { ...this.settings, [name]: on };
    saveSettings(this.settings);
    this.applySettings();
    this.audio.play('button');
    if (name === 'vibration') this.vibrate(20);
  }

  private applySettings(): void {
    this.audio.setSound(this.settings.sound);
    this.audio.setMusic(this.settings.music);
    this.ui.setSettings(this.settings);
  }

  private sound(name: SoundName, step = 0): void {
    this.audio.play(name, step);
  }

  private vibrate(pattern: number | number[]): void {
    if (this.settings.vibration) navigator.vibrate?.(pattern);
  }

  // --- Device ---

  private watchDevice(): void {
    new ResizeObserver(() => this.resize()).observe(this.gameHost);
    window.addEventListener('orientationchange', () => this.resize());

    const unlock = (): void => this.audio.unlock();
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('pointerup', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
      this.audio.setSuspended(document.hidden);
    });
    window.addEventListener('keydown', (event) => {
      if (event.repeat || (event.key !== 'Escape' && event.key.toLowerCase() !== 'p')) return;
      this.goBack();
    });
    window.combfallBack = () => this.goBack();

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const applyMotion = (): void => {
      this.background.setReducedMotion(motion.matches);
      this.board.setReducedMotion(motion.matches);
      this.effects.setReducedMotion(motion.matches);
    };
    motion.addEventListener('change', applyMotion);
    applyMotion();
  }

  /** Esc, P and Android's back button. Returns false when there is nothing to go back from. */
  private goBack(): boolean {
    switch (this.ui.screen) {
      case 'title':
        return false;
      case 'help':
        this.closeHelp();
        return true;
      case 'pause':
        this.resume();
        return true;
      case 'over':
        this.goHome();
        return true;
      default:
        this.pause();
        return true;
    }
  }

  private resize(): void {
    const width = this.gameHost.clientWidth;
    const height = this.gameHost.clientHeight;
    if (width === 0 || height === 0) return;
    const insets = safeAreaInsets();
    const resolution = Math.min(3, window.devicePixelRatio || 1);
    this.pixi.renderer.resize(width, height, resolution);
    const layout = computeLayout(width, height, insets);
    this.layout = layout;
    this.background.setLayout(layout);
    this.board.setLayout(layout);
    this.trays.setLayout(layout);
    this.effects.setLayout(layout);
    this.ui.setLayout(layout);
    window.clearTimeout(this.pruneTimer);
    this.pruneTimer = window.setTimeout(() => {
      if (this.layout) pruneTileTextures([this.layout.hexSize, this.layout.traySize]);
    }, PRUNE_DELAY_MS);
  }
}

/** Notches and rounded corners, as the browser reports them to CSS. */
const safeAreaInsets = (): Insets => {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.append(probe);
  const style = getComputedStyle(probe);
  const insets = {
    top: Number.parseFloat(style.paddingTop) || 0,
    right: Number.parseFloat(style.paddingRight) || 0,
    bottom: Number.parseFloat(style.paddingBottom) || 0,
    left: Number.parseFloat(style.paddingLeft) || 0,
  };
  probe.remove();
  return insets;
};
