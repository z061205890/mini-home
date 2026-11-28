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
  | 'pop'
  | 'openBox'
  | 'take'
  | 'fabric'
  | 'wood'
  | 'ceramic'
  | 'paper'
  | 'hint'
  | 'levelDone';

/** 三种音乐氛围：首页/普通房间、猫咪与休憩、电竞与综合 */
export type MusicMood = 'home' | 'cozy' | 'lively';

interface ToneSpec {
  freq: number;
  to?: number;
  dur: number;
  type: OscillatorType;
  gain: number;
  delay?: number;
}

const TONES: Record<string, ToneSpec[]> = {
  tap: [{ freq: 520, dur: 0.06, type: 'sine', gain: 0.12 }],
  pick: [{ freq: 420, to: 620, dur: 0.1, type: 'sine', gain: 0.1 }],
  drop: [{ freq: 300, to: 200, dur: 0.12, type: 'sine', gain: 0.11 }],
  snap: [
    { freq: 660, dur: 0.07, type: 'triangle', gain: 0.1 },
    { freq: 990, dur: 0.09, type: 'sine', gain: 0.08, delay: 0.06 },
  ],
  reject: [{ freq: 220, to: 160, dur: 0.16, type: 'triangle', gain: 0.07 }],
  clean: [{ freq: 900, to: 1500, dur: 0.14, type: 'sine', gain: 0.07 }],
  star: [
    { freq: 880, dur: 0.1, type: 'sine', gain: 0.09 },
    { freq: 1174, dur: 0.1, type: 'sine', gain: 0.09, delay: 0.08 },
    { freq: 1568, dur: 0.16, type: 'sine', gain: 0.09, delay: 0.16 },
  ],
  meow: [
    { freq: 620, to: 900, dur: 0.14, type: 'triangle', gain: 0.08 },
    { freq: 900, to: 520, dur: 0.18, type: 'triangle', gain: 0.07, delay: 0.12 },
  ],
  cheer: [
    { freq: 880, dur: 0.1, type: 'sine', gain: 0.09 },
    { freq: 1320, dur: 0.12, type: 'sine', gain: 0.09, delay: 0.1 },
    { freq: 1760, dur: 0.2, type: 'sine', gain: 0.07, delay: 0.22 },
  ],
  unlock: [{ freq: 520, to: 1040, dur: 0.22, type: 'sine', gain: 0.08 }],
  pop: [{ freq: 700, to: 1000, dur: 0.05, type: 'sine', gain: 0.09 }],
  take: [
    { freq: 520, to: 720, dur: 0.08, type: 'triangle', gain: 0.08 },
    { freq: 780, dur: 0.1, type: 'sine', gain: 0.05, delay: 0.05 },
  ],
  hint: [
    { freq: 988, dur: 0.09, type: 'sine', gain: 0.08 },
    { freq: 1319, dur: 0.16, type: 'sine', gain: 0.07, delay: 0.09 },
  ],
  levelDone: [
    { freq: 784, dur: 0.12, type: 'triangle', gain: 0.09 },
    { freq: 988, dur: 0.12, type: 'triangle', gain: 0.09, delay: 0.12 },
    { freq: 1175, dur: 0.14, type: 'triangle', gain: 0.09, delay: 0.24 },
    { freq: 1568, dur: 0.32, type: 'sine', gain: 0.08, delay: 0.36 },
  ],
  fabric: [{ freq: 180, to: 120, dur: 0.11, type: 'triangle', gain: 0.06 }],
  wood: [
    { freq: 240, dur: 0.06, type: 'triangle', gain: 0.1 },
    { freq: 480, dur: 0.04, type: 'sine', gain: 0.05 },
  ],
  ceramic: [
    { freq: 1480, dur: 0.12, type: 'sine', gain: 0.06 },
    { freq: 2210, dur: 0.1, type: 'sine', gain: 0.035, delay: 0.01 },
  ],
  paper: [{ freq: 2400, to: 1800, dur: 0.09, type: 'triangle', gain: 0.03 }],
};

/** 每种音效的最小间隔（毫秒），避免快速连点叠成噪音 */
const COOLDOWN: Record<string, number> = {
  tap: 60,
  pick: 70,
  drop: 70,
  snap: 80,
  reject: 220,
  clean: 120,
  star: 120,
  meow: 900,
  cheer: 600,
  unlock: 400,
  pop: 60,
  openBox: 180,
  take: 90,
  fabric: 90,
  wood: 90,
  ceramic: 90,
  paper: 110,
  hint: 400,
  levelDone: 1500,
};

const MAX_CONCURRENT_SFX = 6;

const midi = (n: number): number => 440 * Math.pow(2, (n - 69) / 12);

interface TrackDef {
  bpm: number;
  lead: 'marimba' | 'piano' | 'pluck';
  drums: 'soft' | 'shaker' | 'electronic';
  bass: number[];
  chords: number[][];
  /** 每小节 8 个八分音符位，共 bars*8 */
  melody: (number | null)[];
}

/**
 * A：首页与普通房间。C 大调，100 BPM，木琴 + 尤克里里拨弦 + 轻沙锤。
 * 进行：C - G - Am - F | C - G - F - G
 */
const TRACK_HOME: TrackDef = {
  bpm: 100,
  lead: 'marimba',
  drums: 'shaker',
  bass: [48, 43, 45, 41, 48, 43, 41, 43],
  chords: [
    [60, 64, 67],
    [59, 62, 67],
    [57, 60, 64],
    [53, 57, 60],
    [60, 64, 67],
    [59, 62, 67],
    [53, 57, 60],
    [59, 62, 67],
  ],
  melody: [
    76, null, 79, null, 81, 79, 76, null,
    74, null, 76, 79, null, 76, 74, null,
    72, null, 76, null, 79, 81, 79, null,
    76, null, 74, null, 72, null, null, null,
    79, null, 81, null, 84, 81, 79, null,
    76, null, 74, 76, null, 79, null, null,
    81, null, 79, null, 76, 74, null, null,
    72, null, null, null, 67, null, null, null,
  ],
};

/**
 * B：猫咪房与休息。F 大调，74 BPM，钢琴 + 铃铛，几乎无鼓。
 * 进行：F - C - Dm - Bb | F - C - Bb - C
 */
const TRACK_COZY: TrackDef = {
  bpm: 74,
  lead: 'piano',
  drums: 'soft',
  bass: [41, 36, 38, 46, 41, 36, 46, 36],
  chords: [
    [53, 57, 60],
    [52, 55, 60],
    [50, 53, 57],
    [46, 50, 53],
    [53, 57, 60],
    [52, 55, 60],
    [46, 50, 53],
    [52, 55, 60],
  ],
  melody: [
    69, null, 72, null, 77, null, null, null,
    76, null, 72, null, 67, null, null, null,
    65, null, 69, null, 74, null, null, null,
    72, null, 69, null, 65, null, null, null,
    69, null, 72, null, 77, null, 81, null,
    79, null, 76, null, 72, null, null, null,
    74, null, 77, null, 81, null, null, null,
    79, null, 77, null, 72, null, null, null,
  ],
};

/**
 * C：电竞角与综合关。A 小调，116 BPM，短促拨弦 + 轻电子鼓。
 * 进行：Am - F - C - G | Am - F - C - E
 */
const TRACK_LIVELY: TrackDef = {
  bpm: 116,
  lead: 'pluck',
  drums: 'electronic',
  bass: [45, 41, 36, 43, 45, 41, 36, 40],
  chords: [
    [57, 60, 64],
    [53, 57, 60],
    [48, 52, 55],
    [43, 47, 50],
    [57, 60, 64],
    [53, 57, 60],
    [48, 52, 55],
    [52, 56, 59],
  ],
  melody: [
    69, 72, 76, 81, 76, 72, 69, 72,
    65, 69, 72, 77, 72, 69, 65, 69,
    72, 76, 79, 84, 79, 76, 72, 76,
    67, 71, 74, 79, 74, 71, 67, 71,
    69, 72, 76, 81, 84, 81, 76, 72,
    69, 72, 77, 81, 77, 72, 69, 65,
    72, 76, 79, 84, 79, 76, 72, 76,
    76, 80, 83, 88, 83, 80, 76, 80,
  ],
};

const TRACKS: Record<MusicMood, TrackDef> = {
  home: TRACK_HOME,
  cozy: TRACK_COZY,
  lively: TRACK_LIVELY,
};

/**
 * 音频系统
 *
 * - 音效与背景音乐均为程序化合成（自建，无版权风险，不调用任何付费接口）；
 * - 三种音乐氛围，按场景切换并在跨场景时尽量保持连续；
 * - 首次用户手势后 unlock；任何失败都静默降级，不阻塞游戏。
 */
export class AudioSystem {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;

  private sfxEnabled = true;
  private musicEnabled = true;
  private petEnabled = true;
  private muted = false;

  private activeSfx = 0;
  private lastPlayed = new Map<string, number>();

  private mood: MusicMood | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextTime = 0;
  private track: TrackDef | null = null;
  private musicGain: GainNode | null = null;
  private unlocked = false;

  /** 音乐通道是否可用（程序化音乐始终可用，保留字段兼容旧调用） */
  musicAvailable = true;

  configure(opts: { music: boolean; sfx: boolean; pet: boolean }): void {
    const musicWas = this.musicEnabled;
    this.musicEnabled = opts.music;
    this.sfxEnabled = opts.sfx;
    this.petEnabled = opts.pet;
    if (musicWas && !this.musicEnabled) this.stopMusic(0.3);
    else if (!musicWas && this.musicEnabled && this.mood) this.startMusic(this.mood);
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
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);

      const sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.85;
      sfxBus.connect(master);

      const musicBus = ctx.createGain();
      musicBus.gain.value = 0.55;
      musicBus.connect(master);

      this.ctx = ctx;
      this.master = master;
      this.sfxBus = sfxBus;
      this.musicBus = musicBus;
      this.buildNoise(ctx);
      this.unlocked = true;
      if (this.mood) this.startMusic(this.mood);
    } catch {
      this.ctx = null;
      this.unlocked = false;
    }
  }

  private buildNoise(ctx: AudioContext): void {
    const sec = 0.4;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
  }

  // ---------------------------------------------------------------- 音效

  private canPlay(name: string): boolean {
    if (this.muted || !this.ctx || !this.sfxBus) return false;
    if (this.activeSfx >= MAX_CONCURRENT_SFX) return false;
    const now = this.ctx.currentTime * 1000;
    const last = this.lastPlayed.get(name) ?? 0;
    if (now - last < (COOLDOWN[name] ?? 60)) return false;
    this.lastPlayed.set(name, now);
    return true;
  }

  private play(name: SfxName, allow: boolean): void {
    if (!allow) return;
    const tones = TONES[name];
    if (!tones || !this.canPlay(name)) return;
    const ctx = this.ctx;
    const bus = this.sfxBus;
    if (!ctx || !bus) return;

    let end = 0;
    for (const tone of tones) {
      const start = ctx.currentTime + (tone.delay ?? 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = tone.type;
      osc.frequency.setValueAtTime(tone.freq, start);
      if (tone.to) osc.frequency.exponentialRampToValueAtTime(Math.max(60, tone.to), start + tone.dur);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(tone.gain, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + tone.dur);
      osc.connect(gain).connect(bus);
      osc.start(start);
      osc.stop(start + tone.dur + 0.03);
      end = Math.max(end, (tone.delay ?? 0) + tone.dur);
    }
    this.trackActive(end);
  }

  /** 噪声型音效：纸箱、纸张、布料、沙锤 */
  private playNoise(
    opts: { filter: 'lowpass' | 'highpass' | 'bandpass'; freq: number; dur: number; gain: number; q?: number },
    allow: boolean,
  ): void {
    if (!allow || !this.canPlay('noise')) return;
    const ctx = this.ctx;
    const bus = this.sfxBus;
    if (!ctx || !bus || !this.noiseBuf) return;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = opts.filter;
    filter.frequency.value = opts.freq;
    if (opts.q) filter.Q.value = opts.q;
    const gain = ctx.createGain();
    const start = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(opts.gain, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + opts.dur);
    src.connect(filter).connect(gain).connect(bus);
    src.start(start);
    src.stop(start + opts.dur + 0.02);
    this.trackActive(opts.dur);
  }

  private trackActive(seconds: number): void {
    this.activeSfx += 1;
    setTimeout(
      () => {
        this.activeSfx = Math.max(0, this.activeSfx - 1);
      },
      Math.ceil(seconds * 1000) + 40,
    );
  }

  sfx(name: SfxName): void {
    if (!this.sfxEnabled) return;
    this.dispatch(name);
  }

  petSfx(name: SfxName): void {
    if (!this.petEnabled) return;
    this.dispatch(name);
  }

  private dispatch(name: SfxName): void {
    switch (name) {
      case 'openBox':
        this.playNoise({ filter: 'lowpass', freq: 900, dur: 0.18, gain: 0.1 }, true);
        this.play('wood', true);
        break;
      case 'fabric':
        this.playNoise({ filter: 'lowpass', freq: 1200, dur: 0.16, gain: 0.09 }, true);
        break;
      case 'paper':
        this.playNoise({ filter: 'highpass', freq: 2600, dur: 0.13, gain: 0.05 }, true);
        break;
      case 'ceramic':
        this.play('ceramic', true);
        break;
      case 'wood':
        this.play('wood', true);
        break;
      default:
        this.play(name, true);
        break;
    }
  }

  /** 根据物品形状给一个更有质感的落地音（soft/box/round/tall/flat） */
  sfxForShape(shape: string): void {
    switch (shape) {
      case 'soft':
        this.sfx('fabric');
        break;
      case 'round':
        this.sfx('ceramic');
        break;
      case 'flat':
        this.sfx('paper');
        break;
      case 'box':
      case 'tall':
        this.sfx('wood');
        break;
      default:
        this.sfx('snap');
        break;
    }
  }

  // ---------------------------------------------------------------- 音乐

  playMusic(mood: MusicMood = 'home'): void {
    this.mood = mood;
    if (!this.musicEnabled || !this.ctx || this.muted) return;
    if (this.timer && this.track === TRACKS[mood]) return;
    this.startMusic(mood);
  }

  private startMusic(mood: MusicMood): void {
    const ctx = this.ctx;
    const bus = this.musicBus;
    if (!ctx || !bus || this.muted || !this.musicEnabled) return;
    this.stopMusic(0.25);

    const track = TRACKS[mood];
    this.track = track;
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.12;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 0.8);
    g.connect(bus);
    this.musicGain = g;

    this.timer = setInterval(() => this.pump(), 90);
    this.pump();
  }

  private pump(): void {
    const ctx = this.ctx;
    const track = this.track;
    const out = this.musicGain;
    if (!ctx || !track || !out || !this.timer) return;
    if (this.muted) return;
    const horizon = ctx.currentTime + 0.6;
    let guard = 0;
    while (this.nextTime < horizon && guard < 32) {
      this.scheduleStep(track, this.step, this.nextTime, out);
      this.nextTime += 60 / track.bpm / 2;
      this.step = (this.step + 1) % (track.chords.length * 8);
      guard += 1;
    }
  }

  private scheduleStep(track: TrackDef, step: number, time: number, out: GainNode): void {
    const bar = Math.floor(step / 8) % track.chords.length;
    const beat = step % 8;
    const chord = track.chords[bar];
    const bassNote = track.bass[bar];
    const beatLen = 60 / track.bpm;

    // 主旋律
    const note = track.melody[step];
    if (note != null) {
      this.playLead(track.lead, midi(note), time, beatLen * 1.6, 0.16, out);
    }

    // 和弦分解
    if (beat === 0) this.playLead(track.lead, midi(chord[0]), time, beatLen * 1.4, 0.1, out);
    if (beat === 2) this.playLead(track.lead, midi(chord[1]), time, beatLen * 1.2, 0.08, out);
    if (beat === 4) this.playLead(track.lead, midi(chord[2]), time, beatLen * 1.4, 0.1, out);
    if (beat === 6) this.playLead(track.lead, midi(chord[1] + 12), time, beatLen * 1.1, 0.055, out);

    // 低音
    if (beat === 0) this.playBass(midi(bassNote), time, beatLen * 1.8, 0.16, out);
    if (beat === 4) this.playBass(midi(bassNote + 7), time, beatLen * 1.4, 0.1, out);

    // 打击
    if (track.drums === 'shaker') {
      if (beat % 2 === 1) this.playShaker(time, 0.03, out);
    } else if (track.drums === 'electronic') {
      if (beat % 2 === 0) this.playKick(time, 0.14, out);
      this.playShaker(time, 0.022, out);
    } else if (beat === 0) {
      this.playShaker(time, 0.018, out);
    }
  }

  private playLead(kind: TrackDef['lead'], freq: number, time: number, dur: number, gain: number, out: GainNode): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const g = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';

    if (kind === 'marimba') {
      filter.frequency.value = 3200;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.exponentialRampToValueAtTime(gain, time + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, time + Math.min(dur, 0.55));
      const o1 = ctx.createOscillator();
      o1.type = 'sine';
      o1.frequency.value = freq;
      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = freq * 3.98;
      const g2 = ctx.createGain();
      g2.gain.value = 0.14;
      o1.connect(filter);
      o2.connect(g2).connect(filter);
      filter.connect(g).connect(out);
      for (const o of [o1, o2]) {
        o.start(time);
        o.stop(time + Math.min(dur, 0.55) + 0.05);
      }
      return;
    }

    if (kind === 'piano') {
      filter.frequency.value = 2400;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.exponentialRampToValueAtTime(gain, time + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, time + Math.min(dur, 1.4));
      const spec: [number, OscillatorType, number][] = [
        [1, 'triangle', 1],
        [2, 'sine', 0.3],
        [3, 'sine', 0.12],
      ];
      const oscs: OscillatorNode[] = [];
      for (const [mul, type, amp] of spec) {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = freq * mul;
        const ag = ctx.createGain();
        ag.gain.value = amp;
        o.connect(ag).connect(filter);
        oscs.push(o);
      }
      filter.connect(g).connect(out);
      for (const o of oscs) {
        o.start(time);
        o.stop(time + Math.min(dur, 1.4) + 0.05);
      }
      return;
    }

    // pluck：轻电子拨弦
    filter.frequency.setValueAtTime(4200, time);
    filter.frequency.exponentialRampToValueAtTime(900, time + Math.min(dur, 0.4));
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain * 0.9, time + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, time + Math.min(dur, 0.42));
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    o.connect(filter).connect(g).connect(out);
    o.start(time);
    o.stop(time + Math.min(dur, 0.42) + 0.05);
  }

  private playBass(freq: number, time: number, dur: number, gain: number, out: GainNode): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o.connect(g).connect(out);
    o.start(time);
    o.stop(time + dur + 0.05);
  }

  private playShaker(time: number, gain: number, out: GainNode): void {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 1.6;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.07);
    src.connect(hp).connect(g).connect(out);
    src.start(time);
    src.stop(time + 0.1);
  }

  private playKick(time: number, gain: number, out: GainNode): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(130, time);
    o.frequency.exponentialRampToValueAtTime(46, time + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);
    o.connect(g).connect(out);
    o.start(time);
    o.stop(time + 0.2);
  }

  stopMusic(fade = 0.4): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    const ctx = this.ctx;
    const g = this.musicGain;
    this.track = null;
    this.musicGain = null;
    if (ctx && g) {
      try {
        g.gain.cancelScheduledValues(ctx.currentTime);
        g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + fade);
        setTimeout(() => g.disconnect(), (fade + 0.1) * 1000);
      } catch {
        g.disconnect();
      }
    }
  }

  /** 换场景时调用：同一氛围不重启，保持连续 */
  setMood(mood: MusicMood): void {
    this.mood = mood;
    if (!this.musicEnabled || !this.ctx || this.muted) return;
    if (this.timer && this.track === TRACKS[mood]) return;
    this.startMusic(mood);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master) {
      this.master.gain.value = muted ? 0 : 0.9;
    }
    if (muted) {
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
      this.track = null;
      this.musicGain?.disconnect();
      this.musicGain = null;
    } else if (this.mood && this.ctx && this.musicEnabled) {
      this.startMusic(this.mood);
    }
  }

  suspend(): void {
    if (this.ctx?.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
  }

  get isUnlocked(): boolean {
    return this.unlocked;
  }
}
