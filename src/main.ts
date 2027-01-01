import './fonts.css';
import './page.css';
import { App } from './app/App';
import type { GameOptions } from './core/game';

declare global {
  interface Window {
    /** Called by the Android app for its back button. False means: nothing to go back from. */
    combfallBack?: () => boolean;
    /** Development server only. */
    combfallApp?: App;
  }
}

/** Development server only: ?seed=7&time=20 makes a round repeatable and short. */
const testOptions = (): GameOptions => {
  const query = new URLSearchParams(location.search);
  const seed = Number(query.get('seed'));
  const seconds = Number(query.get('time'));
  return { ...(seed ? { seed } : {}), ...(seconds ? { durationMs: seconds * 1000 } : {}) };
};

const run = async (): Promise<void> => {
  const gameHost = document.getElementById('game');
  const uiHost = document.getElementById('ui');
  if (!gameHost || !uiHost) return;
  try {
    const app = new App(gameHost, uiHost, import.meta.env.DEV ? testOptions() : {});
    if (import.meta.env.DEV) window.combfallApp = app;
    await app.start();
  } catch (error) {
    console.error(error);
    uiHost.textContent = 'Combfall could not start. Please update your browser and try again.';
    uiHost.className = 'start-failed';
  }
};

void run();
