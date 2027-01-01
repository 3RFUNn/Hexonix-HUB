import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioEngine } from '../src/audio/AudioEngine';
import { midiToHz, PROGRESSIONS, pentatonic } from '../src/audio/notes';
import { Polyphony } from '../src/audio/polyphony';
import {
  advance,
  chordAt,
  notesAt,
  STEPS_PER_BAR,
  startCursor,
  stepSeconds,
  tempo,
} from '../src/audio/schedule';
import { SOUND_NAMES, soundSeconds } from '../src/audio/sfx';

/** Just enough of the Web Audio API: every node accepts everything, and sources are counted. */
const fakeContext = (options: { resumeFails?: boolean } = {}) => {
  const param = () => ({
    value: 0,
    setValueAtTime: () => {},
    linearRampToValueAtTime: () => {},
    exponentialRampToValueAtTime: () => {},
    setTargetAtTime: () => {},
    cancelScheduledValues: () => {},
  });
  const log = { started: 0 };
  const node = () => ({
    gain: param(),
    frequency: param(),
    detune: param(),
    Q: param(),
    threshold: param(),
    knee: param(),
    ratio: param(),
    attack: param(),
    release: param(),
    connect: (next: unknown) => next,
    disconnect: () => {},
    start: () => {
      log.started += 1;
    },
    stop: () => {},
  });
  const ctx = {
    state: 'suspended',
    currentTime: 0,
    sampleRate: 8000,
    destination: node(),
    createGain: node,
    createOscillator: node,
    createBiquadFilter: node,
    createBufferSource: node,
    createDynamicsCompressor: node,
    createWaveShaper: node,
    createBuffer: (_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) }),
    resume: vi.fn(() => {
      if (options.resumeFails) return Promise.reject(new Error('refused'));
      ctx.state = 'running';
      return Promise.resolve();
    }),
    suspend: vi.fn(() => {
      ctx.state = 'suspended';
      return Promise.resolve();
    }),
  };
  return { ctx, log, asContext: () => ctx as unknown as AudioContext };
};

const useEverything = (audio: AudioEngine): void => {
  audio.setScene('game');
  audio.setSound(true);
  audio.setMusic(true);
  for (const sound of SOUND_NAMES) audio.play(sound, 3);
  audio.setTension(1);
  audio.unlock();
  audio.unlock();
  for (const sound of SOUND_NAMES) audio.play(sound);
  audio.setSuspended(true);
  audio.setSuspended(false);
  audio.setMusic(false);
  audio.setSound(false);
  audio.setScene('off');
};

afterEach(() => {
  vi.useRealTimers();
});

describe('a browser that refuses sound', () => {
  it('stays silent without AudioContext', () => {
    expect(() => useEverything(new AudioEngine())).not.toThrow();
  });

  it('stays silent when the constructor throws', () => {
    const audio = new AudioEngine(() => {
      throw new Error('no audio');
    });
    expect(() => useEverything(audio)).not.toThrow();
  });

  it('swallows a failed resume', async () => {
    vi.useFakeTimers();
    const fake = fakeContext({ resumeFails: true });
    const audio = new AudioEngine(fake.asContext);
    expect(() => useEverything(audio)).not.toThrow();
    await vi.advanceTimersByTimeAsync(2000);
  });
});

describe('engine', () => {
  it('makes no context before unlock, then applies what was asked', () => {
    vi.useFakeTimers();
    const fake = fakeContext();
    const create = vi.fn(fake.asContext);
    const audio = new AudioEngine(create);
    audio.setScene('menu');
    audio.play('button');
    expect(create).not.toHaveBeenCalled();
    audio.unlock();
    expect(create).toHaveBeenCalledTimes(1);
    expect(fake.log.started).toBeGreaterThan(0);
  });

  it('honours the switches set before unlock', () => {
    vi.useFakeTimers();
    const fake = fakeContext();
    const audio = new AudioEngine(fake.asContext);
    audio.setSound(false);
    audio.setMusic(false);
    audio.setScene('game');
    audio.unlock();
    audio.play('clear');
    expect(fake.log.started).toBe(0);
  });

  it('suspends, stops scheduling, and resumes', () => {
    vi.useFakeTimers();
    const fake = fakeContext();
    const audio = new AudioEngine(fake.asContext);
    audio.setScene('game');
    audio.unlock();
    audio.setSuspended(true);
    expect(fake.ctx.suspend).toHaveBeenCalled();
    const before = fake.log.started;
    fake.ctx.currentTime = 10;
    vi.advanceTimersByTime(1000);
    audio.play('clear');
    expect(fake.log.started).toBe(before);
    audio.setSuspended(false);
    expect(fake.ctx.state).toBe('running');
    vi.advanceTimersByTime(200);
    expect(fake.log.started).toBeGreaterThan(before);
  });

  it('does not resume on show if never unlocked', () => {
    const fake = fakeContext();
    const create = vi.fn(fake.asContext);
    const audio = new AudioEngine(create);
    audio.setSuspended(true);
    audio.setSuspended(false);
    expect(create).not.toHaveBeenCalled();
  });

  it('resumes an interrupted context on the next touch', () => {
    const fake = fakeContext();
    const audio = new AudioEngine(fake.asContext);
    audio.unlock();
    fake.ctx.state = 'interrupted';
    audio.unlock();
    expect(fake.ctx.state).toBe('running');
  });
});

describe('notes and schedule', () => {
  it('climbs the pentatonic scale', () => {
    expect([0, 1, 2, 3, 4, 5].map((d) => pentatonic(60, d))).toEqual([60, 62, 64, 67, 69, 72]);
    expect(midiToHz(69)).toBe(440);
  });

  it('lifts the tempo with tension, only in the game', () => {
    expect(tempo('game', 1)).toBeGreaterThan(tempo('game', 0));
    expect(tempo('menu', 1)).toBe(tempo('menu', 0));
    expect(tempo('game', 7)).toBe(tempo('game', 1));
  });

  it('is repeatable for a seed but does not loop', () => {
    const song = (seed: number) =>
      Array.from({ length: 64 * STEPS_PER_BAR }, (_, i) =>
        notesAt('game', seed, Math.floor(i / STEPS_PER_BAR), i % STEPS_PER_BAR, 0),
      );
    expect(song(7)).toEqual(song(7));
    expect(song(7)).not.toEqual(song(8));
    const halves = song(7);
    expect(halves.slice(0, 16 * STEPS_PER_BAR)).not.toEqual(
      halves.slice(16 * STEPS_PER_BAR, 32 * STEPS_PER_BAR),
    );
    for (let bar = 0; bar < 64; bar++) expect(PROGRESSIONS.flat()).toContain(chordAt(7, bar));
  });

  it('schedules every step once, whatever the size of the slices', () => {
    const whole = advance(startCursor(1), 0, 9, 'game', 3, 0).notes;
    let cursor = startCursor(1);
    const sliced = [];
    for (let now = 0.75; now <= 8.75; now += 0.25) {
      const next = advance(cursor, now, now + 0.25, 'game', 3, 0);
      cursor = next.cursor;
      sliced.push(...next.notes);
    }
    expect(sliced).toEqual(whole);
  });

  it('skips what was missed during a stall instead of playing it all at once', () => {
    const { notes, cursor } = advance(startCursor(0), 100, 100.35, 'game', 3, 0);
    expect(Math.min(...notes.map((n) => n.time))).toBeGreaterThanOrEqual(100);
    expect(cursor.time).toBeLessThan(100.35 + stepSeconds('game', 0));
  });

  it('has a pulse in the game but not in the menu', () => {
    const voices = (scene: 'menu' | 'game') =>
      new Set(advance(startCursor(0), 0, 20, scene, 3, 0).notes.map((n) => n.voice));
    expect(voices('game')).toContain('tap');
    expect(voices('menu')).not.toContain('tap');
    expect(voices('menu')).toContain('pad');
  });
});

describe('polyphony', () => {
  it('caps voices, keeps room for endings, and frees them when they end', () => {
    const pool = new Polyphony();
    const claims = Array.from({ length: 20 }, () => pool.claim('tick', 0, 1));
    expect(claims.filter(Boolean)).toHaveLength(10);
    expect(pool.claim('timeUp', 0, 1)).toBe(true);
    expect(pool.claim('tick', 2, 1)).toBe(true);
  });

  it('knows how long every sound lasts', () => {
    expect(SOUND_NAMES).toHaveLength(14);
    for (const sound of SOUND_NAMES) expect(soundSeconds(sound)).toBeGreaterThan(0);
  });
});
