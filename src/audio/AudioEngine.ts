/** All sound, made in code. Every call is safe at any time: when audio is refused, it stays silent. */
import type { IAudio, SoundName } from '../contracts';
import { FADE_SECONDS, MusicTrack } from './MusicTrack';
import { CALM_HZ, createMix, type Mix, MUSIC_LEVEL, SFX_LEVEL, TENSE_HZ } from './mix';
import { Polyphony } from './polyphony';
import { clampUnit, type MusicScene } from './schedule';
import { playSound, soundSeconds } from './sfx';

const TICK_MS = 100;
/** Long enough to ride out a busy frame, short enough that a tempo change is heard at once. */
const LOOKAHEAD_SECONDS = 0.35;

interface AudioGlobals {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

const browserContext = (): AudioContext | null => {
  const globals = globalThis as AudioGlobals;
  const Context = globals.AudioContext ?? globals.webkitAudioContext;
  return Context ? new Context() : null;
};

const guard = (action: () => void): void => {
  try {
    action();
  } catch {
    // Sound is decoration: a refusal must never reach the game.
  }
};

export class AudioEngine implements IAudio {
  private ctx: AudioContext | null = null;
  private mix: Mix | null = null;
  private track: MusicTrack | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly polyphony = new Polyphony();
  private resuming = false;
  private soundOn = true;
  private musicOn = true;
  private scene: MusicScene | 'off' = 'off';
  private tension = 0;
  private suspended = false;

  constructor(private readonly createContext: () => AudioContext | null = browserContext) {}

  unlock(): void {
    guard(() => {
      if (!this.ctx) this.open();
      // Also covers iOS, whose context can be 'interrupted' by a call and needs a fresh touch.
      if (!this.suspended) this.resume();
      this.syncMusic();
    });
  }

  play(sound: SoundName, step = 0): void {
    guard(() => {
      const { ctx, mix } = this;
      if (!ctx || !mix || !this.soundOn || this.suspended) return;
      // A stopped context would save the sound up and fire it much later.
      if (ctx.state !== 'running' && !this.resuming) return;
      const time = ctx.currentTime + 0.01;
      if (this.polyphony.claim(sound, time, soundSeconds(sound)))
        playSound({ ctx, out: mix.sfx }, sound, time, step);
    });
  }

  setSound(on: boolean): void {
    this.soundOn = on;
    guard(() => {
      if (this.ctx) this.mix?.sfx.gain.setTargetAtTime(on ? SFX_LEVEL : 0, this.ctx.currentTime, 0.02);
    });
  }

  setMusic(on: boolean): void {
    this.musicOn = on;
    guard(() => this.syncMusic());
  }

  setScene(scene: MusicScene | 'off'): void {
    this.scene = scene;
    guard(() => this.syncMusic());
  }

  setTension(level: number): void {
    this.tension = clampUnit(level);
    guard(() => this.applyBrightness());
  }

  setSuspended(suspended: boolean): void {
    this.suspended = suspended;
    guard(() => {
      if (!this.ctx) return;
      if (suspended) {
        this.stopTimer();
        this.resuming = false;
        this.ctx.suspend().catch(() => {});
      } else {
        this.resume();
        this.syncMusic();
      }
    });
  }

  private open(): void {
    const ctx = this.createContext();
    if (!ctx) return;
    const mix = createMix(ctx);
    mix.sfx.gain.value = this.soundOn ? SFX_LEVEL : 0;
    mix.music.gain.value = MUSIC_LEVEL;
    this.ctx = ctx;
    this.mix = mix;
    this.applyBrightness();
    if (this.suspended) ctx.suspend().catch(() => {});
  }

  private resume(): void {
    const { ctx } = this;
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed') return;
    this.resuming = true;
    const settle = (): void => {
      this.resuming = false;
    };
    ctx.resume().then(settle, settle);
  }

  private applyBrightness(): void {
    if (!this.ctx || !this.mix) return;
    const hz = CALM_HZ + (TENSE_HZ - CALM_HZ) * this.tension;
    this.mix.brightness.frequency.setTargetAtTime(hz, this.ctx.currentTime, 0.4);
  }

  /** Makes the playing track match the scene and the music switch. */
  private syncMusic(): void {
    const { ctx, mix } = this;
    if (!ctx || !mix || this.suspended) return;
    const wanted = this.musicOn && this.scene !== 'off' ? this.scene : null;
    if ((this.track?.scene ?? null) !== wanted) {
      const old = this.track;
      if (old) {
        old.fadeOut();
        setTimeout(() => guard(() => old.dispose()), (FADE_SECONDS + 0.5) * 1000);
      }
      const seed = Math.floor(Math.random() * 2 ** 31);
      this.track = wanted ? new MusicTrack(ctx, mix.brightness, wanted, seed) : null;
    }
    if (this.track) this.startTimer();
    else this.stopTimer();
  }

  private startTimer(): void {
    this.pump();
    this.timer ??= setInterval(() => this.pump(), TICK_MS);
  }

  private stopTimer(): void {
    if (this.timer === null) return;
    clearInterval(this.timer);
    this.timer = null;
  }

  private pump(): void {
    guard(() => {
      if (this.ctx?.state === 'running')
        this.track?.schedule(this.ctx.currentTime + LOOKAHEAD_SECONDS, this.tension);
    });
  }
}
