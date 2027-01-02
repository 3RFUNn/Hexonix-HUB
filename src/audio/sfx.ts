/** One short recipe per SoundName. */
import type { SoundName } from '../contracts';
import { midiToHz, pentatonic } from './notes';
import { bell, noise, pluck, tone, type VoiceTarget, woodTap } from './voices';

interface Recipe {
  /** How long the sound rings, used to cap how many ring at once. */
  readonly seconds: number;
  readonly build: (target: VoiceTarget, time: number, step: number) => void;
}

const recipe = (seconds: number, build: Recipe['build']): Recipe => ({ seconds, build });

const note = (midi: number): number => midiToHz(midi);

const run = (
  target: VoiceTarget,
  time: number,
  midis: readonly number[],
  gap: number,
  level: number,
  decay: number,
): void => {
  midis.forEach((midi, i) => {
    pluck(target, note(midi), time + i * gap, level, decay);
  });
};

const climb = (step: number): number => Math.min(10, Math.max(0, Math.floor(step)));

const RECIPES: Record<SoundName, Recipe> = {
  button: recipe(0.25, (target, time) => {
    woodTap(target, 520, time, 0.44);
    pluck(target, note(79), time + 0.01, 0.24, 0.18);
  }),
  pick: recipe(0.18, (target, time) => {
    tone(target, { hz: note(67), toHz: note(74), time, level: 0.44, attack: 0.008, decay: 0.12 });
    woodTap(target, 800, time, 0.16);
  }),
  rotate: recipe(0.1, (target, time) => {
    woodTap(target, 1250, time, 0.31);
  }),
  place: recipe(0.28, (target, time) => {
    woodTap(target, 300, time, 0.67);
    pluck(target, note(60), time + 0.005, 0.4, 0.22);
  }),
  invalid: recipe(0.25, (target, time) => {
    tone(target, { hz: 165, toHz: 75, time, level: 0.72, attack: 0.008, decay: 0.2 });
    noise(target, { hz: 260, q: 0.8, time, level: 0.29, attack: 0.006, decay: 0.09 });
  }),
  clear: recipe(0.85, (target, time, step) => {
    const from = climb(step);
    const midis = [0, 1, 2, 3].map((i) => pentatonic(67, from + i));
    run(target, time, midis, 0.055, 0.26, 0.4);
    bell(target, note(pentatonic(79, from + 2)), time + 0.2, 0.14, 0.6);
  }),
  combo: recipe(1.35, (target, time, step) => {
    const from = climb(step) + 1;
    const midis = [0, 2, 3, 5, 7].map((i) => pentatonic(67, from + i));
    run(target, time, midis, 0.065, 0.24, 0.45);
    pluck(target, note(48), time, 0.3, 0.5);
    for (const [i, offset] of [5, 7].entries()) {
      bell(target, note(pentatonic(72, from + offset)), time + 0.34 + i * 0.05, 0.13, 0.9);
    }
  }),
  multiplier: recipe(0.9, (target, time, step) => {
    const from = climb(step);
    bell(target, note(pentatonic(79, from)), time, 0.18, 0.5);
    bell(target, note(pentatonic(79, from + 3)), time + 0.11, 0.2, 0.75);
  }),
  countdown: recipe(0.4, (target, time) => {
    pluck(target, note(67), time, 0.6, 0.35);
    woodTap(target, 500, time, 0.24);
  }),
  go: recipe(0.86, (target, time) => {
    run(target, time, [72, 76, 79], 0.012, 0.24, 0.6);
    bell(target, note(84), time + 0.02, 0.16, 0.8);
    woodTap(target, 500, time, 0.18);
  }),
  tick: recipe(0.1, (target, time) => {
    woodTap(target, 700, time, 0.35);
  }),
  // Time ran out: bells walk calmly down to home.
  timeUp: recipe(1.6, (target, time) => {
    [79, 76, 72].forEach((midi, i) => {
      bell(target, note(midi), time + i * 0.22, 0.2, 0.9);
    });
    for (const midi of [48, 60, 64]) pluck(target, note(midi), time + 0.66, 0.2, 0.9);
  }),
  // Nothing fits: two soft knocks and a minor step down.
  noMoves: recipe(1.6, (target, time) => {
    woodTap(target, 260, time, 0.3);
    woodTap(target, 220, time + 0.13, 0.3);
    pluck(target, note(64), time + 0.3, 0.3, 0.5);
    pluck(target, note(60), time + 0.52, 0.3, 0.5);
    for (const midi of [45, 57]) pluck(target, note(midi), time + 0.76, 0.26, 0.8);
  }),
  newBest: recipe(1.65, (target, time) => {
    run(target, time, [72, 76, 79, 81, 84], 0.085, 0.24, 0.4);
    run(target, time + 0.52, [79, 84], 0.09, 0.22, 0.5);
    for (const [i, midi] of [88, 91, 96].entries())
      bell(target, note(midi), time + 0.62 + i * 0.08, 0.09, 0.8);
    pluck(target, note(48), time + 0.6, 0.28, 0.8);
  }),
};

export const soundSeconds = (sound: SoundName): number => RECIPES[sound].seconds;

export const playSound = (target: VoiceTarget, sound: SoundName, time: number, step = 0): void =>
  RECIPES[sound].build(target, time, step);

export const SOUND_NAMES = Object.keys(RECIPES) as SoundName[];
