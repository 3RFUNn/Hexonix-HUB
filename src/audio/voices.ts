/** The instruments. Each one builds its own small graph, starts silent, ends silent and cleans up. */

export interface VoiceTarget {
  readonly ctx: BaseAudioContext;
  readonly out: AudioNode;
}

const TAIL = 0.02;
/** Partials above this only add harshness. */
const CEILING_HZ = 6500;

interface Envelope {
  readonly time: number;
  readonly level: number;
  readonly attack: number;
  readonly decay: number;
}

const envelope = ({ ctx, out }: VoiceTarget, { time, level, attack, decay }: Envelope) => {
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(level, time + attack);
  gain.gain.exponentialRampToValueAtTime(level * 0.002, time + attack + decay);
  gain.gain.linearRampToValueAtTime(0, time + attack + decay + TAIL);
  gain.connect(out);
  return { gain, end: time + attack + decay + TAIL };
};

const run = (source: AudioScheduledSourceNode, time: number, end: number, chain: AudioNode[]): void => {
  source.onended = () => {
    source.disconnect();
    for (const node of chain) node.disconnect();
  };
  source.start(time);
  source.stop(end);
};

interface Tone extends Envelope {
  readonly hz: number;
  readonly type?: OscillatorType;
  /** Frequency slides here over the decay. */
  readonly toHz?: number;
  readonly detune?: number;
}

export const tone = (target: VoiceTarget, options: Tone): void => {
  const { hz, type = 'sine', toHz, detune = 0, time, attack, decay } = options;
  const { gain, end } = envelope(target, options);
  const osc = target.ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(hz, time);
  if (toHz !== undefined) osc.frequency.exponentialRampToValueAtTime(toHz, time + attack + decay);
  osc.detune.value = detune;
  osc.connect(gain);
  run(osc, time, end, [gain]);
};

const partials = (
  target: VoiceTarget,
  hz: number,
  time: number,
  level: number,
  attack: number,
  table: readonly (readonly [ratio: number, level: number, decay: number])[],
): void => {
  for (const [ratio, share, decay] of table) {
    if (hz * ratio <= CEILING_HZ) tone(target, { hz: hz * ratio, time, level: level * share, attack, decay });
  }
};

/** Marimba / kalimba: a warm body with a short woody overtone. */
export const pluck = (target: VoiceTarget, hz: number, time: number, level: number, decay = 0.45): void =>
  partials(target, hz, time, level, 0.005, [
    [1, 1, decay],
    [2, 0.14, decay * 0.5],
    [3.93, 0.2, decay * 0.14],
  ]);

/** A small glass bell: slightly inharmonic partials that ring on. */
export const bell = (target: VoiceTarget, hz: number, time: number, level: number, decay = 0.9): void =>
  partials(target, hz, time, level, 0.006, [
    [1, 1, decay],
    [1.004, 0.45, decay * 0.8],
    [2.76, 0.22, decay * 0.4],
    [5.4, 0.06, decay * 0.18],
  ]);

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

const noiseBuffer = (ctx: BaseAudioContext): AudioBuffer => {
  const cached = noiseBuffers.get(ctx);
  if (cached) return cached;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate / 2), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let state = 12345;
  for (let i = 0; i < data.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    data[i] = state / 2147483648 - 1;
  }
  noiseBuffers.set(ctx, buffer);
  return buffer;
};

interface Noise extends Envelope {
  readonly hz: number;
  readonly q: number;
}

/** A filtered breath of noise: the knock of a wooden tap or the grain of a shaker. */
export const noise = (target: VoiceTarget, options: Noise): void => {
  const { ctx } = target;
  const { gain, end } = envelope(target, options);
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx);
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = options.hz;
  band.Q.value = options.q;
  const soften = ctx.createBiquadFilter();
  soften.type = 'lowpass';
  soften.frequency.value = Math.min(5500, options.hz * 2);
  source.connect(band).connect(soften).connect(gain);
  run(source, options.time, end, [band, soften, gain]);
};

export const woodTap = (target: VoiceTarget, hz: number, time: number, level: number): void => {
  tone(target, { hz, toHz: hz * 0.82, time, level, attack: 0.003, decay: 0.07 });
  noise(target, { hz: hz * 2.4, q: 1.4, time, level: level * 0.7, attack: 0.002, decay: 0.03 });
};

/** A slow, soft chord voice: two slightly detuned triangles. */
export const pad = (target: VoiceTarget, hz: number, time: number, level: number, seconds: number): void => {
  for (const detune of [-5, 5]) {
    tone(target, {
      hz,
      type: 'triangle',
      detune,
      time,
      level: level / 2,
      attack: seconds * 0.4,
      decay: seconds * 0.9,
    });
  }
};

export const bass = (target: VoiceTarget, hz: number, time: number, level: number, seconds: number): void => {
  tone(target, { hz, time, level, attack: 0.02, decay: seconds });
  // The octave keeps the bass audible on a phone speaker.
  tone(target, { hz: hz * 2, time, level: level * 0.3, attack: 0.02, decay: seconds * 0.6 });
};
