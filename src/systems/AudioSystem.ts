export type SfxName =
  | 'tap'
  | 'pick'
  | 'drop'
  | 'snap'
  | 'reject'
  | 'clean'
  | 'star'
  | 'meow'
  | 'cheer'
  | 'unlock'
  | 'pop';

interface ToneSpec {
  freq: number;
  to?: number;
  dur: number;
  type: OscillatorType;
  gain: number;
  delay?: number;
}

const TONES: Record<SfxName, ToneSpec[]> = {
  tap: [{ freq: 520, dur: 0.06, type: 'sine', gain: 0.12 }],
  pick: [{ freq: 420, to: 620, dur: 0.1, type: 'sine', gain: 0.12 }],
  drop: [{ freq: 300, to: 200, dur: 0.12, type: 'sine', gain: 0.12 }],
  snap: [
    { freq: 660, dur: 0.07, type: 'triangle', gain: 0.12 },
    { freq: 990, dur: 0.09, type: 'sine', gain: 0.1, delay: 0.06 },
  ],
  reject: [{ freq: 220, to: 160, dur: 0.16, type: 'square', gain: 0.06 }],
  clean: [{ freq: 900, to: 1500, dur: 0.12, type: 'sine', gain: 0.08 }],
  star: [
    { freq: 880, dur: 0.1, type: 'sine', gain: 0.1 },
    { freq: 1174, dur: 0.1, type: 'sine', gain: 0.1, delay: 0.08 },
    { freq: 1568, dur: 0.14, type: 'sine', gain: 0.1, delay: 0.16 },
  ],
  meow: [
    { freq: 620, to: 900, dur: 0.14, type: 'triangle', gain: 0.09 },
    { freq: 900, to: 520, dur: 0.18, type: 'triangle', gain: 0.08, delay: 0.12 },
  ],
  cheer: [
    { freq: 880, dur: 0.1, type: 'sine', gain: 0.1 },
    { freq: 1320, dur: 0.12, type: 'sine', gain: 0.1, delay: 0.1 },
    { freq: 1760, dur: 0.18, type: 'sine', gain: 0.08, delay: 0.22 },
  ],
  unlock: [
    { freq: 520, to: 1040, dur: 0.22, type: 'sine', gain: 0.09 },
  ],
  pop: [{ freq: 700, to: 1000, dur: 0.05, type: 'sine', gain: 0.1 }],
};

/**
 * 音频系统：
 * - 音效为程序化合成（自建，无版权风险），可独立开关；
 * - 音乐通道暂时没有可用合法素材，保留接口并明确标记为「待接入」；
 * - 手机自动播放限制：首次用户手势后 unlock。
 */
export class AudioSystem {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxEnabled = true;
  private musicEnabled = true;
  private petEnabled = true;
  private muted = false;
  musicAvailable = false;

  configure(opts: { music: boolean; sfx: boolean; pet: boolean }): void {
    this.musicEnabled = opts.music;
    this.sfxEnabled = opts.sfx;
    this.petEnabled = opts.pet;
  }

  /** 必须在用户手势中调用一次 */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const Ctor: typeof AudioContext =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  private play(name: SfxName, allow: boolean): void {
    if (!allow || this.muted || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    for (const tone of TONES[name]) {
      const start = ctx.currentTime + (tone.delay ?? 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = tone.type;
      osc.frequency.setValueAtTime(tone.freq, start);
      if (tone.to) osc.frequency.exponentialRampToValueAtTime(Math.max(60, tone.to), start + tone.dur);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(tone.gain, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + tone.dur);
      osc.connect(gain).connect(this.master);
      osc.start(start);
      osc.stop(start + tone.dur + 0.03);
    }
  }

  sfx(name: SfxName): void {
    this.play(name, this.sfxEnabled);
  }

  petSfx(name: SfxName): void {
    this.play(name, this.petEnabled);
  }

  /** 音乐素材缺失时静默，避免盗用或自造音乐 */
  playMusic(): void {
    if (!this.musicAvailable || !this.musicEnabled) return;
  }

  stopMusic(): void {
    /* 预留 */
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.9;
  }

  suspend(): void {
    if (this.ctx?.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
  }
}
