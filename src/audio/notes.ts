/** Note data: everything is in C, and melodies stay on the major pentatonic so nothing can clash. */

export const midiToHz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

const PENTATONIC = [0, 2, 4, 7, 9] as const;

/** Degree 0 is `root`; every five degrees is one octave up. */
export const pentatonic = (root: number, degree: number): number => {
  const index = Math.max(0, Math.floor(degree));
  return root + 12 * Math.floor(index / PENTATONIC.length) + (PENTATONIC[index % PENTATONIC.length] ?? 0);
};

export interface Chord {
  readonly bass: number;
  readonly pad: readonly number[];
}

const C: Chord = { bass: 48, pad: [55, 59, 64] };
const Am: Chord = { bass: 45, pad: [55, 60, 64] };
const F: Chord = { bass: 41, pad: [57, 60, 64] };
const G: Chord = { bass: 43, pad: [55, 59, 62] };
const Em: Chord = { bass: 40, pad: [55, 59, 64] };
const Dm: Chord = { bass: 50, pad: [57, 60, 65] };

/** Four bars each; every one leads back into any other. */
export const PROGRESSIONS: readonly (readonly [Chord, Chord, Chord, Chord])[] = [
  [C, Am, F, G],
  [C, Em, F, G],
  [Am, F, C, G],
  [F, G, Em, Am],
  [C, F, Dm, G],
];
