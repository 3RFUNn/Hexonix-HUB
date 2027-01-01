/** Saved on the player's device only. Every access is guarded: private tabs and file:// can refuse it. */

export interface Settings {
  readonly sound: boolean;
  readonly music: boolean;
  readonly vibration: boolean;
}

export const DEFAULT_SETTINGS: Settings = { sound: true, music: true, vibration: true };

const PREFIX = 'combfall.';

const read = (name: string): unknown => {
  try {
    const raw = localStorage.getItem(PREFIX + name);
    return raw === null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
};

const write = (name: string, value: unknown): void => {
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify(value));
  } catch {
    // Nothing to do: the game still works, it just forgets.
  }
};

export const loadBest = (): number => {
  const value = read('best');
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
};
export const saveBest = (score: number): void => write('best', score);

export const loadSettings = (): Settings => {
  const value = read('settings');
  const saved =
    typeof value === 'object' && value !== null ? (value as Partial<Record<keyof Settings, unknown>>) : {};
  const flag = (name: keyof Settings): boolean =>
    typeof saved[name] === 'boolean' ? saved[name] : DEFAULT_SETTINGS[name];
  return { sound: flag('sound'), music: flag('music'), vibration: flag('vibration') };
};
export const saveSettings = (settings: Settings): void => write('settings', settings);

export const loadHelpSeen = (): boolean => read('helpSeen') === true;
export const saveHelpSeen = (): void => write('helpSeen', true);
