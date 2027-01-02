/** One scene's music with its own fader, so that scenes can cross over each other. */
import { midiToHz } from './notes';
import { advance, type Cursor, type MusicScene, startCursor, type TimedNote } from './schedule';
import { bass, noise, pad, pluck, type VoiceTarget, woodTap } from './voices';

export const FADE_SECONDS = 1.2;

const playNote = (target: VoiceTarget, note: TimedNote): void => {
  const { voice, time, level, seconds } = note;
  const hz = midiToHz(note.midi);
  if (voice === 'pad') pad(target, hz, time, level * 0.06, seconds);
  else if (voice === 'pluck') pluck(target, hz, time, level * 0.14, 0.7);
  else if (voice === 'bass') bass(target, hz, time, level * 0.13, seconds);
  else if (voice === 'tap') woodTap(target, hz, time, level * 0.055);
  else noise(target, { hz: 3600, q: 1.2, time, level: level * 0.05, attack: 0.012, decay: 0.05 });
};

export class MusicTrack {
  private readonly fader: GainNode;
  private cursor: Cursor;

  constructor(
    private readonly ctx: BaseAudioContext,
    out: AudioNode,
    readonly scene: MusicScene,
    private readonly seed: number,
  ) {
    const now = ctx.currentTime;
    this.fader = ctx.createGain();
    this.fader.gain.value = 0;
    this.fader.gain.setValueAtTime(0, now);
    this.fader.gain.linearRampToValueAtTime(1, now + FADE_SECONDS);
    this.fader.connect(out);
    this.cursor = startCursor(now + 0.05);
  }

  schedule(until: number, tension: number): void {
    const next = advance(this.cursor, this.ctx.currentTime, until, this.scene, this.seed, tension);
    this.cursor = next.cursor;
    const target = { ctx: this.ctx, out: this.fader };
    for (const note of next.notes) playNote(target, note);
  }

  fadeOut(): void {
    const now = this.ctx.currentTime;
    const { gain } = this.fader;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0, now + FADE_SECONDS);
  }

  /** Call once the fade is over. */
  dispose(): void {
    this.fader.disconnect();
  }
}
