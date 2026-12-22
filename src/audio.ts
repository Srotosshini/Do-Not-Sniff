import type { Result } from './game/world';

/**
 * Only the sounds the rules depend on: the boss's hum (and its absence), the bell,
 * a sale, a strike and the end of a shift. All made here, no sound files.
 */

/** His tune, as semitones above the lowest note and beats. It picks up where it was cut off. */
const TUNE: [number, number][] = [
  [0, 2], [3, 1], [7, 2], [5, 1], [3, 1], [2, 1], [3, 1], [0, 3],
  [0, 2], [3, 1], [8, 2], [7, 1], [5, 1], [3, 1], [2, 1], [-1, 3],
  [3, 2], [5, 1], [7, 2], [10, 1], [8, 1], [7, 1], [5, 1], [7, 3],
  [5, 2], [3, 1], [2, 2], [-1, 1], [0, 3], [0, 3],
];
const LOWEST = 174.6;
const BEAT = 0.3;
/** Under everything else, so a bell or a strike always cuts through. */
const HUM = 0.1;

const STORAGE_KEY = 'do-not-sniff:muted';

export class Sound {
  private ctx: BaseAudioContext | null = null;
  private out!: GainNode;
  private voice!: { gain: GainNode; pitches: AudioParam[] };
  private note = 0;
  private noteLeft = 0;
  private humming = false;
  private silent = false;

  constructor() {
    try {
      this.silent = localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      // Not allowed here. Sound starts on.
    }
  }

  get muted(): boolean {
    return this.silent;
  }

  set muted(muted: boolean) {
    this.silent = muted;
    if (this.ctx) this.out.gain.setTargetAtTime(muted ? 0 : 0.8, this.ctx.currentTime, 0.02);
    try {
      localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
    } catch {
      // Same as above: it still works for this visit.
    }
  }

  /** Browsers only allow sound after a key or click, so this is called on the first one. */
  start(ctx: BaseAudioContext | null = this.ctx): void {
    if (this.ctx) {
      if (this.ctx instanceof AudioContext && this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    if (!ctx && typeof AudioContext === 'undefined') return;
    ctx ??= new AudioContext();
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = this.silent ? 0 : 0.8;
    const limit = ctx.createDynamicsCompressor();
    this.out.connect(limit).connect(ctx.destination);
    this.voice = this.makeVoice(ctx);
  }

  /** A closed-mouth hum: buzzing cords, a dull filter, a slow wobble. */
  private makeVoice(ctx: BaseAudioContext) {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const dull = ctx.createBiquadFilter();
    dull.type = 'lowpass';
    dull.frequency.value = 520;
    dull.Q.value = 0.4;
    const nose = ctx.createBiquadFilter();
    nose.type = 'peaking';
    nose.frequency.value = 270;
    nose.gain.value = 7;
    const wobble = ctx.createOscillator();
    wobble.frequency.value = 5.1;
    const depth = ctx.createGain();
    depth.gain.value = 11;
    wobble.connect(depth);
    wobble.start();
    const pitches = ([['sawtooth', 0, 0.5], ['triangle', -7, 0.9]] as const).map(([type, detune, level]) => {
      const cords = ctx.createOscillator();
      cords.type = type;
      cords.detune.value = detune;
      cords.frequency.value = LOWEST;
      depth.connect(cords.detune);
      const share = ctx.createGain();
      share.gain.value = level;
      cords.connect(share).connect(dull);
      cords.start();
      return cords.frequency;
    });
    dull.connect(nose).connect(gain).connect(this.out);
    return { gain, pitches };
  }

  /** Called every frame. The hum must die the instant he stops, because that is the warning. */
  hum(on: boolean, dt: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const { gain, pitches } = this.voice;
    if (on !== this.humming) {
      this.humming = on;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(on ? HUM : 0, now, on ? 0.12 : 0.012);
      if (on) this.noteLeft = 0;
    }
    if (!on) return;
    this.noteLeft -= dt;
    if (this.noteLeft > 0) return;
    const [step, beats] = TUNE[this.note];
    this.note = (this.note + 1) % TUNE.length;
    this.noteLeft += beats * BEAT;
    for (const p of pitches) p.setTargetAtTime(LOWEST * 2 ** (step / 12), now, 0.035);
    // A little breath between notes.
    gain.gain.setTargetAtTime(HUM * 0.45, now, 0.012);
    gain.gain.setTargetAtTime(HUM, now + 0.045, 0.05);
  }

  private tone(hz: number, at: number, seconds: number, level: number, type: OscillatorType = 'sine', slideTo = hz): void {
    const { ctx } = this;
    if (!ctx) return;
    const start = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, start);
    if (slideTo !== hz) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0005, start + seconds);
    osc.connect(gain).connect(this.out);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  /** Struck brass: partials that do not quite line up. */
  private ding(hz: number, at: number, level: number, seconds = 1.1): void {
    for (const [ratio, share, life] of [[1, 1, 1], [2.41, 0.5, 0.6], [3.9, 0.32, 0.4], [5.4, 0.2, 0.22]]) this.tone(hz * ratio, at, seconds * life, level * share);
  }

  bell(): void {
    [0, 0.13, 0.27, 0.43, 0.62].forEach((at, i) => this.ding(i % 2 ? 1180 : 1320, at, 0.34 * 0.78 ** i));
  }

  sale(): void {
    this.tone(180, 0, 0.09, 0.3, 'square', 90);
    this.ding(1760, 0.07, 0.24, 0.9);
    this.ding(2349, 0.16, 0.24, 1.1);
  }

  strike(): void {
    this.tone(150, 0, 0.7, 1, 'sine', 48);
    this.tone(196, 0.02, 1.2, 0.26, 'sawtooth', 185);
    this.tone(207.7, 0.02, 1.2, 0.26, 'sawtooth', 174);
  }

  over(result: Result): void {
    if (result === 'bliss') [523.3, 659.3, 784, 1046.5].forEach((hz, i) => this.ding(hz, i * 0.13, 0.2, 1.8));
    else [311.1, 261.6, 196].forEach((hz, i) => this.tone(hz, i * 0.28, 0.9, 0.24, 'triangle'));
  }
}
