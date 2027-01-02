/** What the music plays and when. Pure: no audio objects, so it can be tested anywhere. */
import { type Chord, PROGRESSIONS, pentatonic } from './notes';

export type MusicScene = 'menu' | 'game';
export type MusicVoice = 'pad' | 'pluck' | 'bass' | 'tap' | 'shaker';

export interface MusicNote {
  readonly voice: MusicVoice;
  readonly midi: number;
  readonly level: number;
  /** Length in eighth notes. */
  readonly steps: number;
}

export interface TimedNote extends MusicNote {
  readonly time: number;
  readonly seconds: number;
}

/** The next eighth note still to be scheduled. */
export interface Cursor {
  readonly bar: number;
  readonly step: number;
  readonly time: number;
}

export const STEPS_PER_BAR = 8;

export const clampUnit = (value: number): number =>
  Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;

export const tempo = (scene: MusicScene, tension: number): number =>
  scene === 'menu' ? 72 : 96 + 26 * clampUnit(tension);

export const stepSeconds = (scene: MusicScene, tension: number): number => 30 / tempo(scene, tension);

/** Repeatable "random" number in [0, 1) for a position in the song. */
export const chance = (seed: number, ...position: readonly number[]): number => {
  let hash = seed | 0;
  for (const part of position) {
    hash = Math.imul(hash ^ (part | 0), 0x45d9f3b);
    hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
    hash ^= hash >>> 16;
  }
  return (hash >>> 0) / 4294967296;
};

export const chordAt = (seed: number, bar: number): Chord => {
  const section = Math.floor(bar / 4);
  const progression =
    PROGRESSIONS[Math.floor(chance(seed, section) * PROGRESSIONS.length)] ?? PROGRESSIONS[0];
  const chord = progression?.[bar % 4];
  if (!chord) throw new Error('no chord');
  return chord;
};

const pick = (roll: number, count: number): number => Math.floor(roll * count);

const melody = (seed: number, scene: MusicScene, bar: number, step: number): MusicNote | null => {
  const section = Math.floor(bar / 4);
  // Each section is busier or quieter than the last, and now and then the melody rests.
  const busy = 0.6 + 0.8 * chance(seed, section, 1);
  const density = (scene === 'menu' ? 0.2 : 0.3) * busy * (step % 2 === 0 ? 1 : 0.6);
  if (chance(seed, bar, step, 2) >= density) return null;
  const degree = pick(chance(seed, bar, step, 3), 9);
  return {
    voice: 'pluck',
    midi: pentatonic(67, degree),
    level: 0.6 + 0.4 * chance(seed, bar, step, 4),
    steps: 2,
  };
};

export const notesAt = (
  scene: MusicScene,
  seed: number,
  bar: number,
  step: number,
  tension: number,
): MusicNote[] => {
  const chord = chordAt(seed, bar);
  const notes: MusicNote[] = [];
  if (step === 0) {
    for (const midi of chord.pad) {
      notes.push({ voice: 'pad', midi, level: scene === 'menu' ? 1 : 0.75, steps: STEPS_PER_BAR });
    }
  }
  const tune = melody(seed, scene, bar, step);
  if (tune) notes.push(tune);

  if (scene === 'menu') {
    if (step === 0) notes.push({ voice: 'bass', midi: chord.bass, level: 0.5, steps: 6 });
    return notes;
  }

  const urgent = clampUnit(tension);
  if (step === 0 || step === 4) notes.push({ voice: 'bass', midi: chord.bass, level: 1, steps: 3 });
  else if (step === 7 && chance(seed, bar, 5) < 0.35 + 0.4 * urgent)
    notes.push({ voice: 'bass', midi: chord.bass + 7, level: 0.6, steps: 1 });
  if (step % 2 === 0) notes.push({ voice: 'tap', midi: 72, level: step % 4 === 0 ? 1 : 0.6, steps: 1 });
  else notes.push({ voice: 'shaker', midi: 0, level: 0.4 + 0.6 * urgent, steps: 1 });
  return notes;
};

export const startCursor = (time: number, bar = 0): Cursor => ({ bar, step: 0, time });

/** Every note due before `until`. A cursor left in the past (a stalled tab) restarts at `now`. */
export const advance = (
  cursor: Cursor,
  now: number,
  until: number,
  scene: MusicScene,
  seed: number,
  tension: number,
): { cursor: Cursor; notes: TimedNote[] } => {
  let { bar, step, time } = cursor;
  if (time < now) time = now + 0.05;
  const length = stepSeconds(scene, tension);
  const notes: TimedNote[] = [];
  while (time < until) {
    for (const note of notesAt(scene, seed, bar, step, tension)) {
      notes.push({ ...note, time, seconds: note.steps * length });
    }
    time += length;
    step += 1;
    if (step === STEPS_PER_BAR) {
      step = 0;
      bar += 1;
    }
  }
  return { cursor: { bar, step, time }, notes };
};
