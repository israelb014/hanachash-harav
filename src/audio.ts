// All sound is generated with WebAudio: a looping procedural tune per world, and effects.
import { mulberry32 } from './core/rng';

type Song = { bpm: number; root: number; scale: number[]; prog: number[]; wave: OscillatorType; seed: number };
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const HIJAZ = [0, 1, 4, 5, 7, 8, 10];
// index 0..3 = worlds, 4 = menu
const SONGS: Song[] = [
  { bpm: 112, root: 50, scale: DORIAN, prog: [0, 3, 4, 2], wave: 'triangle', seed: 11 },
  { bpm: 104, root: 52, scale: HIJAZ, prog: [0, 1, 0, 6], wave: 'sawtooth', seed: 23 },
  { bpm: 96, root: 55, scale: MAJOR, prog: [0, 5, 3, 4], wave: 'sine', seed: 37 },
  { bpm: 126, root: 45, scale: MINOR, prog: [0, 5, 6, 4], wave: 'square', seed: 41 },
  { bpm: 100, root: 53, scale: MAJOR, prog: [0, 3, 5, 4], wave: 'triangle', seed: 5 },
];

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

export class Audio {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private noise!: AudioBuffer;
  musicOn = true;
  sfxOn = true;
  private song = -1;
  private songTimer = 0;
  private nextTime = 0;
  private step = 0;
  private melody: number[][] = [];

  /** Must be called from a user gesture the first time. */
  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = this.musicOn ? 0.16 : 0; this.musicBus.connect(this.master);
      this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = 0.5; this.sfxBus.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => undefined);
  }

  setMusic(on: boolean): void {
    this.musicOn = on;
    if (this.ctx) this.musicBus.gain.setTargetAtTime(on ? 0.16 : 0, this.ctx.currentTime, 0.1);
  }
  setSfx(on: boolean): void { this.sfxOn = on; }

  /** Switch the background tune (0..3 worlds, 4 menu). */
  play(song: number): void {
    if (song === this.song) return;
    this.song = song;
    const s = SONGS[song];
    const rng = mulberry32(s.seed);
    // 4 bars x 8 eighth notes of melody (scale degree or -1 rest)
    this.melody = s.prog.map((deg) => Array.from({ length: 8 }, (_, i) => {
      if (rng() < (i % 2 ? 0.45 : 0.2)) return -1;
      const chordTone = [0, 2, 4, 7][Math.floor(rng() * 4)];
      return deg + chordTone;
    }));
    this.step = 0;
    if (this.ctx) this.nextTime = this.ctx.currentTime + 0.1;
    if (!this.songTimer) this.songTimer = window.setInterval(() => this.schedule(), 50);
  }

  private note(deg: number, octave: number): number {
    const s = SONGS[this.song];
    const sc = s.scale;
    const o = Math.floor(deg / sc.length);
    const i = ((deg % sc.length) + sc.length) % sc.length;
    return midi(s.root + octave * 12 + o * 12 + sc[i]);
  }

  private schedule(): void {
    const c = this.ctx;
    if (!c || this.song < 0 || c.state !== 'running') return;
    const s = SONGS[this.song];
    const eighth = 60 / s.bpm / 2;
    if (this.nextTime < c.currentTime) this.nextTime = c.currentTime + 0.05;
    while (this.nextTime < c.currentTime + 0.25) {
      const t = this.nextTime;
      const bar = Math.floor(this.step / 8) % 4, e = this.step % 8;
      const deg = s.prog[bar];
      if (this.musicOn) {
        // bass on beats
        if (e % 2 === 0) this.tone(this.note(deg + (e === 4 ? 4 : 0), -1), t, eighth * 1.6, 'triangle', 0.5, this.musicBus);
        // pad chord at bar start
        if (e === 0) for (const k of [0, 2, 4]) this.tone(this.note(deg + k, 0), t, eighth * 7.5, 'sine', 0.12, this.musicBus, 0.3);
        // melody
        const m = this.melody[bar][e];
        if (m >= 0 && Math.floor(this.step / 32) % 2 === 1) this.tone(this.note(m, 1), t, eighth * 0.9, s.wave, s.wave === 'square' || s.wave === 'sawtooth' ? 0.07 : 0.16, this.musicBus);
        else if (m >= 0 && e % 2 === 0) this.tone(this.note(m, 1), t, eighth * 0.8, 'triangle', 0.1, this.musicBus);
        // drums
        if (e === 0 || e === 4) this.kick(t);
        if (e % 2 === 1) this.hat(t, 0.08);
        if (e === 4 && this.song !== 2) this.hat(t, 0.16, 1800);
      }
      this.step++;
      this.nextTime += eighth;
    }
  }

  private tone(f: number, t: number, dur: number, type: OscillatorType, vol: number, bus: AudioNode, attack = 0.01): void {
    const c = this.ctx!;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(bus);
    o.start(t); o.stop(t + dur + 0.05);
  }
  private kick(t: number): void {
    const c = this.ctx!;
    const o = c.createOscillator(); const g = c.createGain();
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15);
    g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.22);
  }
  private hat(t: number, vol: number, hp = 7000): void {
    const c = this.ctx!;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    s.connect(f); f.connect(g); g.connect(this.musicBus); s.start(t, Math.random() * 0.5); s.stop(t + 0.08);
  }

  // ---------- effects ----------
  private fx(fn: (c: AudioContext, t: number) => void): void {
    if (!this.ctx || !this.sfxOn) return;
    fn(this.ctx, this.ctx.currentTime + 0.005);
  }
  private blip(f0: number, f1: number, t: number, dur: number, type: OscillatorType, vol: number): void {
    const c = this.ctx!;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.sfxBus); o.start(t); o.stop(t + dur + 0.02);
  }
  eat(kind: 'apple' | 'watermelon' | 'berries'): void {
    const base = kind === 'apple' ? 520 : kind === 'watermelon' ? 440 : 620;
    this.fx((_c, t) => {
      this.blip(base, base * 1.5, t, 0.09, 'square', 0.18);
      this.blip(base * 1.5, base * 2.2, t + 0.07, 0.12, 'square', 0.15);
      if (kind === 'berries') this.blip(base * 2, base * 3, t + 0.15, 0.12, 'triangle', 0.2);
    });
  }
  turn(): void { this.fx((_c, t) => this.blip(900, 700, t, 0.03, 'sine', 0.05)); }
  click(): void { this.fx((_c, t) => this.blip(700, 1000, t, 0.05, 'triangle', 0.2)); }
  lose(): void {
    this.fx((c, t) => {
      this.blip(420, 70, t, 0.9, 'sawtooth', 0.22);
      const s = c.createBufferSource(); s.buffer = this.noise;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
      const g = c.createGain(); g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      s.connect(f); f.connect(g); g.connect(this.sfxBus); s.start(t); s.stop(t + 0.55);
    });
  }
  win(): void {
    this.fx((_c, t) => {
      [523, 659, 784, 1047].forEach((f, i) => this.blip(f, f, t + i * 0.12, 0.25, 'square', 0.14));
      this.blip(1047, 1047, t + 0.5, 0.6, 'triangle', 0.2);
      this.blip(1319, 1319, t + 0.5, 0.6, 'triangle', 0.15);
    });
  }
  coins(n = 4): void {
    this.fx((_c, t) => { for (let i = 0; i < n; i++) { this.blip(1976, 1976, t + i * 0.09, 0.08, 'square', 0.07); this.blip(2637, 2637, t + i * 0.09 + 0.04, 0.12, 'square', 0.07); } });
  }
  star(i: number): void { this.fx((_c, t) => this.blip(880 * Math.pow(1.26, i), 880 * Math.pow(1.26, i) * 1.5, t, 0.25, 'triangle', 0.25)); }
  warn(): void { this.fx((_c, t) => this.blip(300, 260, t, 0.12, 'square', 0.08)); }
}

export const audio = new Audio();
