import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SETTINGS,
  loadBest,
  loadHelpSeen,
  loadSettings,
  saveBest,
  saveHelpSeen,
  saveSettings,
} from '../src/app/storage';

const memory = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial));
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  });
  return data;
};

const expectDefaults = (): void => {
  expect(loadBest()).toBe(0);
  expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  expect(loadHelpSeen()).toBe(false);
};

const saveAll = (): void => {
  saveBest(10);
  saveSettings({ sound: false, music: false, vibration: false });
  saveHelpSeen();
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('storage', () => {
  it('remembers what was saved', () => {
    memory();
    expectDefaults();
    saveAll();
    expect(loadBest()).toBe(10);
    expect(loadSettings()).toEqual({ sound: false, music: false, vibration: false });
    expect(loadHelpSeen()).toBe(true);
  });

  it('falls back on broken JSON', () => {
    memory({ 'combfall.best': '{', 'combfall.settings': 'nope', 'combfall.helpSeen': 'tru' });
    expectDefaults();
  });

  it.each([
    ['"900"', '"off"', '"true"'],
    ['null', 'null', 'null'],
    ['-5', '7', '1'],
    ['1e999', '[false]', '{}'],
  ])('falls back on wrong types: %s %s %s', (best, settings, helpSeen) => {
    memory({ 'combfall.best': best, 'combfall.settings': settings, 'combfall.helpSeen': helpSeen });
    expectDefaults();
  });

  it('keeps the good switches and defaults the bad ones', () => {
    memory({ 'combfall.settings': '{"sound":false,"music":"no"}', 'combfall.best': '12.9' });
    expect(loadSettings()).toEqual({ sound: false, music: true, vibration: true });
    expect(loadBest()).toBe(12);
  });

  it('survives a localStorage that throws', () => {
    const refuse = (): never => {
      throw new Error('SecurityError');
    };
    vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse });
    expect(saveAll).not.toThrow();
    expectDefaults();
  });

  it('survives a localStorage that cannot even be reached', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(saveAll).not.toThrow();
    expectDefaults();
  });
});
