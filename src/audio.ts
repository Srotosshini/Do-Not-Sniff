import { tuning } from './config';
import { spoken } from './data/lines';
import type { Result } from './game/world';

/**
 * Everything you can hear, all made here with no sound files. The boss's hum comes
 * first: the rules depend on noticing when it stops, so nothing else sits in its
 * range for long.
 */

/** His tune, as semitones above the lowest note and beats. It picks up where it was cut off. */
const TUNE: [number, number][] = [
  [0, 2], [3, 1], [7, 2], [5, 1], [3, 1], [2, 1], [3, 1], [0, 3],
  [0, 2], [3, 1], [8, 2], [7, 1], [5, 1], [3, 1], [2, 1], [-1, 3],
  [3, 2], [5, 1], [7, 2], [10, 1], [8, 1], [7, 1], [5, 1], [7, 3],
  [5, 2], [3, 1], [2, 2], [-1, 1], [0, 3], [0, 3],
];
/** A tune for someone with nothing to hide. Semitones and beats, null to breathe in. */
const INNOCENT: [number | null, number][] = [
  [0, 1], [4, 1], [7, 1], [12, 2], [9, 1], [7, 2], [null, 1], [7, 1], [9, 1], [7, 1], [4, 2], [2, 1], [0, 2], [null, 1],
  [2, 1], [4, 1], [5, 1], [9, 2], [7, 1], [4, 1], [1, 1], [2, 3], [null, 2],
];
const WHISTLE = 1174.7;
const WHISTLE_BEAT = 0.115;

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
  private choir!: { gain: GainNode; brightness: AudioParam };
  private whistle!: { gain: GainNode; pitch: AudioParam; air: AudioParam };
  private wind!: GainNode;
  private hiss!: AudioBuffer;
  private bar = 0;
  private barLeft = 0;
  private heartIn = 0;
  private strokes = 0;
  private struck = 0;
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
    this.hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const samples = this.hiss.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    this.choir = this.makeChoir(ctx);
    this.whistle = this.makeWhistle(ctx);
    this.wind = this.makeWind(ctx);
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

  /** What a flame sounds like to a moth. High up, well clear of the hum. */
  private makeChoir(ctx: BaseAudioContext) {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const throat = ctx.createBiquadFilter();
    throat.type = 'bandpass';
    throat.frequency.value = 900;
    throat.Q.value = 0.7;
    [523.3, 659.3, 784, 1046.5, 1318.5].forEach((hz, i) => {
      for (const detune of [-9, 8]) {
        const singer = ctx.createOscillator();
        singer.type = 'sawtooth';
        singer.frequency.value = hz;
        singer.detune.value = detune + i;
        const wobble = ctx.createOscillator();
        wobble.frequency.value = 4.6 + i * 0.37 + detune * 0.02;
        const depth = ctx.createGain();
        depth.gain.value = 9;
        wobble.connect(depth).connect(singer.detune);
        const share = ctx.createGain();
        share.gain.value = 0.5 / (1 + i * 0.35);
        singer.connect(share).connect(throat);
        singer.start();
        wobble.start();
      }
    });
    throat.connect(gain).connect(this.out);
    return { gain, brightness: throat.frequency };
  }

  private makeWhistle(ctx: BaseAudioContext) {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const lips = ctx.createOscillator();
    lips.frequency.value = WHISTLE;
    // Nerves.
    const nerves = ctx.createOscillator();
    nerves.frequency.value = 7.3;
    const depth = ctx.createGain();
    depth.gain.value = 26;
    nerves.connect(depth).connect(lips.detune);
    const breath = ctx.createBufferSource();
    breath.buffer = this.hiss;
    breath.loop = true;
    const narrow = ctx.createBiquadFilter();
    narrow.type = 'bandpass';
    narrow.frequency.value = WHISTLE;
    narrow.Q.value = 7;
    const air = ctx.createGain();
    air.gain.value = 0.55;
    lips.connect(gain);
    breath.connect(narrow).connect(air).connect(gain);
    gain.connect(this.out);
    lips.start();
    nerves.start();
    breath.start();
    return { gain, pitch: lips.frequency, air: narrow.frequency };
  }

  /** Kept thin and high, so it never covers the hum. */
  private makeWind(ctx: BaseAudioContext): GainNode {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const air = ctx.createBufferSource();
    air.buffer = this.hiss;
    air.loop = true;
    const gap = ctx.createBiquadFilter();
    gap.type = 'bandpass';
    gap.frequency.value = 1500;
    gap.Q.value = 2.4;
    air.connect(gap).connect(gain).connect(this.out);
    air.start();
    return gain;
  }

  /** Called every frame with how hard it is blowing. */
  draught(strength: number): void {
    if (this.ctx) this.wind.gain.setTargetAtTime(Math.min(0.3, strength * 0.024), this.ctx.currentTime, 0.12);
  }

  /** Called every frame with how tempted the moth is, and whether it is pretending to work. */
  perform(craving: number, working: boolean, dt: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Swells slowly, and is snatched away.
    const swell = craving < 0.05 ? 0 : 0.056 * craving ** 1.6;
    this.choir.gain.gain.setTargetAtTime(swell, now, swell > 0 ? 0.12 : 0.05);
    this.choir.brightness.setTargetAtTime(700 + craving * 900, now, 0.2);

    this.heartIn -= dt;
    if (craving > 0.35 && this.heartIn <= 0) {
      this.heartIn = 1.05 - craving * 0.62;
      this.tone(74, 0, 0.16, 0.55 * craving, 'sine', 46);
      this.tone(64, 0.13, 0.18, 0.42 * craving, 'sine', 40);
    }

    if (!working) {
      this.whistle.gain.gain.setTargetAtTime(0, now, 0.012);
      this.barLeft = 0;
      this.strokes = 0;
      return;
    }
    this.barLeft -= dt;
    if (this.barLeft <= 0) {
      const [step, beats] = INNOCENT[this.bar];
      this.bar = (this.bar + 1) % INNOCENT.length;
      this.barLeft += beats * WHISTLE_BEAT;
      if (step !== null) {
        const hz = WHISTLE * 2 ** (step / 12);
        this.whistle.pitch.setTargetAtTime(hz, now, 0.018);
        this.whistle.air.setTargetAtTime(hz, now, 0.018);
      }
      this.whistle.gain.gain.setTargetAtTime(step === null ? 0 : 0.03, now, 0.012);
      if (step !== null) this.whistle.gain.gain.setTargetAtTime(0.085, now + 0.02, 0.02);
    }
    this.strokes += dt * tuning.comedy.typingSpeed;
    for (; this.strokes >= 1; this.strokes--) {
      this.rush(Math.random() * 0.03, 0.03, 0.2 + Math.random() * 0.16, 'bandpass', 1500 + Math.random() * 1900, 2.2);
      if (++this.struck % 24 === 0) this.ding(2093, 0, 0.12, 0.5);
    }
  }

  /** A burst of air: anything from a key press to a gust. */
  private rush(at: number, seconds: number, level: number, type: BiquadFilterType, hz: number, q = 0.8, slideTo = hz): void {
    const { ctx } = this;
    if (!ctx) return;
    const start = ctx.currentTime + at;
    const air = ctx.createBufferSource();
    air.buffer = this.hiss;
    air.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(hz, start);
    if (slideTo !== hz) filter.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + Math.min(0.012, seconds * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0005, start + seconds);
    air.connect(filter).connect(gain).connect(this.out);
    air.start(start, Math.random() * 0.9);
    air.stop(start + seconds + 0.02);
  }

  flap(): void {
    this.rush(0, 0.26, 2.4, 'bandpass', 900, 0.7, 170);
    this.tone(210, 0, 0.12, 0.4, 'triangle', 80);
  }

  puff(): void {
    this.rush(0.03, 0.32, 0.3, 'highpass', 1700, 0.5, 5200);
  }

  relight(): void {
    this.rush(0, 0.22, 0.75, 'bandpass', 700, 1.2, 3000);
  }

  /** A sizzle, and a small noise from the moth. */
  singe(): void {
    this.rush(0, 0.75, 0.42, 'highpass', 3400, 0.6, 6500);
    this.tone(720, 0.01, 0.1, 0.34, 'triangle', 1650);
    this.tone(1650, 0.1, 0.24, 0.3, 'triangle', 560);
  }

  bump(speed: number): void {
    this.tone(230, 0, 0.13, Math.min(0.8, speed * 0.075), 'sine', 95);
  }

  /** A moustache going back where it belongs. */
  pat(): void {
    this.rush(0, 0.05, 1.5, 'bandpass', 1300, 1.4, 600);
    this.tone(300, 0, 0.08, 0.5, 'sine', 170);
  }

  /** Everything it has, for `seconds`. */
  scream(seconds: number): void {
    const { ctx } = this;
    if (!ctx) return;
    const start = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.42, start + 0.05);
    gain.gain.setValueAtTime(0.42, start + seconds * 0.84);
    gain.gain.linearRampToValueAtTime(0, start + seconds);
    const panic = ctx.createOscillator();
    panic.frequency.value = 12.5;
    const depth = ctx.createGain();
    depth.gain.value = 110;
    panic.connect(depth);
    for (const [hz, q, share] of [[1350, 1.4, 1], [3100, 2.4, 0.6]]) {
      const throat = ctx.createBiquadFilter();
      throat.type = 'bandpass';
      throat.frequency.value = hz;
      throat.Q.value = q;
      const level = ctx.createGain();
      level.gain.value = share;
      throat.connect(level).connect(gain);
      for (const detune of [-18, 17]) {
        const lungs = ctx.createOscillator();
        lungs.type = 'sawtooth';
        lungs.detune.value = detune;
        lungs.frequency.setValueAtTime(420, start);
        lungs.frequency.exponentialRampToValueAtTime(1180, start + 0.12);
        lungs.frequency.linearRampToValueAtTime(1020, start + seconds * 0.8);
        lungs.frequency.exponentialRampToValueAtTime(430, start + seconds);
        depth.connect(lungs.detune);
        lungs.connect(throat);
        lungs.start(start);
        lungs.stop(start + seconds + 0.02);
      }
    }
    panic.start(start);
    panic.stop(start + seconds + 0.02);
    gain.connect(this.out);
  }

  /** The moth, explaining itself very quickly. */
  babble(): void {
    for (let i = 0; i < 7; i++) {
      const hz = 820 + Math.random() * 620;
      this.tone(hz, i * 0.058, 0.055, 0.24, 'triangle', hz * (0.8 + Math.random() * 0.5));
    }
  }

  /** The boss, a word at a time and in no hurry. */
  mutter(line: string): void {
    const words = spoken(line).split(/\s+/).length;
    for (let i = 0; i < words; i++) {
      const hz = (124 + Math.random() * 28) * (i === words - 1 ? 0.8 : 1);
      this.tone(hz, 0.75 + i * 0.16, 0.15, 0.36, 'triangle', hz * 0.9);
      this.tone(hz * 3, 0.75 + i * 0.16, 0.12, 0.07, 'triangle', hz * 2.6);
    }
  }

  /** Time to answer, running out. */
  tick(): void {
    this.rush(0, 0.045, 2.6, 'bandpass', 2300, 2.5);
    this.tone(980, 0, 0.05, 0.5, 'triangle');
  }

  paper(): void {
    this.rush(0, 0.26, 0.55, 'bandpass', 2600, 0.7, 1100);
    this.rush(0.2, 0.1, 0.35, 'bandpass', 1500, 0.9, 3200);
  }

  inhale(seconds: number): void {
    for (const [at, hz] of [[0, 520], [0.36, 700], [0.68, 940]]) this.rush(at * seconds, seconds * 0.28, 0.4 + at * 0.5, 'bandpass', hz, 1.8, hz * 1.9);
  }

  sneeze(): void {
    this.rush(0, 0.3, 0.9, 'highpass', 1300, 0.6, 4200);
    this.tone(980, 0, 0.16, 0.36, 'triangle', 300);
  }

  /** An old chair, turning. */
  creak(seconds: number): void {
    const clicks = 17;
    for (let i = 0; i < clicks; i++) {
      const share = i / clicks;
      this.rush(share ** 0.8 * seconds, 0.035, 2.2 * Math.sin(Math.PI * (share * 0.9 + 0.08)), 'bandpass', 420 + 340 * Math.sin(share * 2.6), 9);
    }
  }

  /** The boss, returning to his figures. */
  sigh(): void {
    this.rush(0.1, 1.1, 0.4, 'bandpass', 760, 1.6, 260);
    this.tone(150, 0.12, 0.8, 0.09, 'triangle', 98);
  }

  grumble(): void {
    [150, 168, 130].forEach((hz, i) => this.tone(hz, i * 0.15, 0.16, 0.34, 'triangle', hz * 0.86));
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
