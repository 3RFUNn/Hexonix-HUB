/** Caps how many effects ring at once. Endings and rewards get extra room so they are never lost. */
import type { SoundName } from '../contracts';

const LIMIT = 10;
const RESERVE = 6;
const VITAL: ReadonlySet<SoundName> = new Set(['clear', 'combo', 'go', 'timeUp', 'noMoves', 'newBest']);

export class Polyphony {
  private ends: number[] = [];

  /** True if the sound may play; it then counts until `now + seconds`. */
  claim(sound: SoundName, now: number, seconds: number): boolean {
    this.ends = this.ends.filter((end) => end > now);
    if (this.ends.length >= (VITAL.has(sound) ? LIMIT + RESERVE : LIMIT)) return false;
    this.ends.push(now + seconds);
    return true;
  }
}
