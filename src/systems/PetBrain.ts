import { BUBBLE_COOLDOWN_MS, IDLE_SLEEP_MS } from '../core/constants.ts';

/** 曾小咪动作枚举（与美术需求清单一致，正式原画接入前为有限缓动/静态） */
export type PetMood =
  | 'idle'
  | 'blink'
  | 'breathe'
  | 'look'
  | 'tail_wag'
  | 'happy'
  | 'confused'
  | 'hint'
  | 'lick_paw'
  | 'yawn'
  | 'stretch'
  | 'rub'
  | 'sleep'
  | 'wake'
  | 'cheer'
  | 'walk'
  | 'enter_bed';

export const PET_MOODS: PetMood[] = [
  'idle',
  'blink',
  'breathe',
  'look',
  'tail_wag',
  'happy',
  'confused',
  'hint',
  'lick_paw',
  'yawn',
  'stretch',
  'rub',
  'sleep',
  'wake',
  'cheer',
  'walk',
  'enter_bed',
];

const MOOD_MS: Partial<Record<PetMood, number>> = {
  blink: 180,
  happy: 1600,
  confused: 1500,
  hint: 2200,
  lick_paw: 1400,
  yawn: 1500,
  stretch: 1600,
  rub: 1300,
  wake: 900,
  cheer: 2600,
  walk: 1400,
  enter_bed: 1900,
  look: 1100,
  tail_wag: 1400,
};

export interface PetTick {
  /** 玩家正在拖拽物品：暂停非必要动作，避免打扰与遮挡 */
  dragging: boolean;
  now: number;
}

/**
 * 曾小咪行为状态机（纯逻辑，可单测）。
 * 规则：点击开心、抚摸撒娇、长时间空闲入睡、操作后醒来、通关庆祝。
 * 不使用 AI 接口，不强制喂食/签到。
 */
export class PetBrain {
  mood: PetMood = 'idle';
  sleeping = false;
  lastInteractAt: number;
  lastSpokeAt = 0;
  petCount = 0;
  private moodUntil = 0;

  constructor(now = Date.now()) {
    this.lastInteractAt = now;
  }

  private set(mood: PetMood, now: number): PetMood {
    this.mood = mood;
    const dur = MOOD_MS[mood] ?? 0;
    this.moodUntil = dur > 0 ? now + dur : Number.POSITIVE_INFINITY;
    return mood;
  }

  /** 返回 true 表示表情/动作发生变化，视图需要刷新 */
  update(tick: PetTick): boolean {
    const { dragging, now } = tick;
    if (dragging) {
      // 拖拽期间保持安静，不触发新动作
      if (this.mood !== 'idle' && !this.sleeping) {
        this.set('idle', now);
        return true;
      }
      return false;
    }
    if (this.sleeping) return false;
    if (this.mood !== 'idle' && now >= this.moodUntil) {
      this.set('idle', now);
      return true;
    }
    if (now - this.lastInteractAt > IDLE_SLEEP_MS) {
      this.sleeping = true;
      this.set('sleep', now);
      return true;
    }
    return false;
  }

  touch(now: number): PetMood {
    this.lastInteractAt = now;
    if (this.sleeping) {
      this.sleeping = false;
      return this.set('wake', now);
    }
    return this.set('happy', now);
  }

  pet(now: number): PetMood {
    this.lastInteractAt = now;
    this.petCount += 1;
    if (this.sleeping) this.sleeping = false;
    return this.set('rub', now);
  }

  hint(now: number): PetMood {
    this.lastInteractAt = now;
    if (this.sleeping) this.sleeping = false;
    return this.set('hint', now);
  }

  cheer(now: number): PetMood {
    this.lastInteractAt = now;
    if (this.sleeping) this.sleeping = false;
    return this.set('cheer', now);
  }

  nap(now: number): PetMood {
    this.sleeping = true;
    return this.set('sleep', now);
  }

  restInBed(now: number): PetMood {
    this.lastInteractAt = now;
    return this.set('enter_bed', now);
  }

  wake(now: number): PetMood {
    this.lastInteractAt = now;
    this.sleeping = false;
    return this.set('wake', now);
  }

  canSpeak(now: number, cooldown = BUBBLE_COOLDOWN_MS): boolean {
    if (now - this.lastSpokeAt < cooldown) return false;
    this.lastSpokeAt = now;
    return true;
  }

  reset(now: number): void {
    this.mood = 'idle';
    this.sleeping = false;
    this.moodUntil = 0;
    this.lastInteractAt = now;
  }
}
