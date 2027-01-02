import './ui.css';
import type { Settings } from '../app/storage';
import type { IUI, Screen, UIHooks } from '../contracts';
import type { GameSummary } from '../core/types';
import type { Layout } from '../view/layout';
import { CountdownScreen } from './CountdownScreen';
import { applyTheme } from './cssVars';
import { HelpScreen } from './HelpScreen';
import { Hud } from './Hud';
import { tileDefs } from './hexArt';
import { OverScreen } from './OverScreen';
import { PauseScreen } from './PauseScreen';
import { Switches } from './Switches';
import type { ScreenView } from './screen';
import { TitleScreen } from './TitleScreen';

/** The second tap of a double tap must not press what the next screen puts under the finger. */
const ARM_MS = 400;
const FOCUS_KEYS = new Set(['Tab', 'Enter', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

export class UI implements IUI {
  private current: Screen = 'game';
  private armedAt = 0;
  private readonly hud: Hud;
  private readonly title: TitleScreen;
  private readonly help: HelpScreen;
  private readonly pauseMenu: PauseScreen;
  private readonly over: OverScreen;
  private readonly count = new CountdownScreen();
  private readonly switches: readonly Switches[];
  private readonly views: Partial<Record<Screen, ScreenView>>;

  constructor(
    private readonly host: HTMLElement,
    hooks: UIHooks,
  ) {
    host.classList.add('ui');
    applyTheme(host);
    const switches = (): Switches =>
      new Switches((name, on) => {
        hooks.setSetting(name, on);
      });
    const titleSwitches = switches();
    const pauseSwitches = switches();
    this.switches = [titleSwitches, pauseSwitches];
    this.hud = new Hud(() => hooks.pause());
    this.title = new TitleScreen(hooks, titleSwitches);
    this.help = new HelpScreen(hooks);
    this.pauseMenu = new PauseScreen(hooks, pauseSwitches);
    this.over = new OverScreen(hooks);
    this.views = {
      title: this.title,
      help: this.help,
      countdown: this.count,
      pause: this.pauseMenu,
      over: this.over,
    };
    this.hud.root.inert = true;
    this.hud.root.hidden = true;
    host.append(
      tileDefs(),
      this.hud.root,
      this.title.root,
      this.count.root,
      this.pauseMenu.root,
      this.help.root,
      this.over.root,
    );
    // Focus rings are for keyboards: a screen opened by touch must not light one up.
    window.addEventListener('keydown', (event) => {
      if (FOCUS_KEYS.has(event.key)) host.dataset.keys = '';
    });
    window.addEventListener('pointerdown', () => delete host.dataset.keys, true);
    host.addEventListener(
      'click',
      (event) => {
        // The time of the touch itself: on a busy phone it is handled later.
        if (event.timeStamp < this.armedAt) event.stopPropagation();
      },
      true,
    );
  }

  get screen(): Screen {
    return this.current;
  }

  setLayout(layout: Layout): void {
    this.hud.setLayout(layout);
    this.host.style.setProperty('--board-x', `${layout.board.x}px`);
    this.host.style.setProperty('--board-y', `${layout.board.y}px`);
  }

  show(screen: Exclude<Screen, 'over' | 'countdown'>): void {
    this.count.cancel();
    if (screen === this.current && (screen !== 'game' || !this.hud.root.hidden)) return;
    if (screen === 'help') this.help.rewind();
    this.open(screen);
  }

  showOver(summary: GameSummary, best: number, isNewBest: boolean): void {
    this.count.cancel();
    this.over.fill(summary, best, isNewBest);
    this.open('over');
  }

  countdown(onStep: (step: 3 | 2 | 1 | 0) => void): Promise<boolean> {
    this.count.cancel();
    this.open('countdown');
    return this.count.run(onStep, () => this.open('game'));
  }

  setScore(score: number, animate: boolean): void {
    this.hud.setScore(score, animate);
  }

  setTime(msLeft: number, urgent: boolean): void {
    this.hud.setTime(msLeft, urgent);
  }

  setStreak(streak: number): void {
    this.hud.setStreak(streak);
  }

  setBest(best: number): void {
    this.title.setBest(best);
  }

  setSettings(settings: Settings): void {
    for (const group of this.switches) group.set(settings);
  }

  private open(screen: Screen): void {
    this.current = screen;
    this.armedAt = performance.now() + ARM_MS;
    for (const [name, view] of Object.entries(this.views)) {
      const isOpen = name === screen;
      view.root.classList.toggle('is-open', isOpen);
      view.root.inert = !isOpen;
    }
    // Help keeps whatever was behind it.
    if (screen !== 'help') this.hud.root.hidden = screen === 'title' || screen === 'over';
    this.hud.root.inert = screen !== 'game';
    const main = screen === 'game' ? this.hud.pause : this.views[screen]?.main;
    if (main) main.focus({ preventScroll: true });
    else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }
}
