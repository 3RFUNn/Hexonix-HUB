/** The desk: effects and music on their own faders, then a gentle compressor and a hard ceiling. */

export interface Mix {
  readonly sfx: GainNode;
  readonly music: GainNode;
  /** Opens as the tension rises. */
  readonly brightness: BiquadFilterNode;
}

export const SFX_LEVEL = 0.75;
export const MUSIC_LEVEL = 0.5;
export const CALM_HZ = 2600;
export const TENSE_HZ = 6000;

const KNEE = 0.7;
const CEILING = 0.95;

/** Straight up to the knee, then rounded off so that no sample can pass the ceiling. */
const safetyCurve = (): Float32Array<ArrayBuffer> => {
  const curve = new Float32Array(2049);
  const room = CEILING - KNEE;
  for (let i = 0; i < curve.length; i++) {
    const x = i / 1024 - 1;
    const size = Math.abs(x);
    curve[i] = Math.sign(x) * (size <= KNEE ? size : KNEE + room * Math.tanh((size - KNEE) / room));
  }
  return curve;
};

export const createMix = (ctx: BaseAudioContext): Mix => {
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.knee.value = 12;
  compressor.ratio.value = 5;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.25;
  const ceiling = ctx.createWaveShaper();
  ceiling.curve = safetyCurve();
  compressor.connect(ceiling).connect(ctx.destination);

  const sfx = ctx.createGain();
  sfx.gain.value = SFX_LEVEL;
  sfx.connect(compressor);

  const music = ctx.createGain();
  music.gain.value = MUSIC_LEVEL;
  music.connect(compressor);
  const brightness = ctx.createBiquadFilter();
  brightness.type = 'lowpass';
  brightness.frequency.value = CALM_HZ;
  brightness.Q.value = 0.5;
  brightness.connect(music);

  return { sfx, music, brightness };
};
