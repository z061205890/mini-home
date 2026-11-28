import { HINT_DEBOUNCE_MS, HINT_LIMIT } from '../core/constants.ts';
import type { LevelDef, Tier, Vec } from '../core/types.ts';
import type { ProgressState } from './Scoring.ts';

export interface HintTarget {
  kind: 'item' | 'chore';
  id: string;
  name: string;
  tier: Tier;
  hint: string;
  anchor?: Vec;
}

export type HintStatus = 'shown' | 'exhausted' | 'cooldown' | 'empty';

export interface HintResult {
  status: HintStatus;
  remaining: number;
  /** 1=文字线索 2=区域高亮 3=拖拽轨迹演示 */
  step: 1 | 2 | 3;
  target: HintTarget | null;
}

const TIER_ORDER: Tier[] = ['core', 'main', 'extra'];

/**
 * 依据真实未完成目标挑选提示对象：优先必要（core）目标，其次 main / extra。
 * 同一层内先物品后清洁，顺序稳定可复现。
 */
export function pickHintTarget(level: LevelDef, state: ProgressState): HintTarget | null {
  for (const tier of TIER_ORDER) {
    for (const item of level.items) {
      if (item.tier !== tier) continue;
      if (state.placed.has(item.id)) continue;
      return {
        kind: 'item',
        id: item.id,
        name: item.name,
        tier,
        hint: item.hint,
        anchor: item.anchors[0],
      };
    }
    for (const chore of level.chores) {
      if (chore.tier !== tier) continue;
      if (state.cleaned.has(chore.id)) continue;
      return { kind: 'chore', id: chore.id, name: chore.name, tier, hint: chore.hint };
    }
  }
  return null;
}

/**
 * 提示预算：每关每次挑战最多 3 次。
 * - 只有真正展示提示才扣次数；
 * - 无有效目标不扣；
 * - 快速连点防重复扣减。
 * 次数由存档持久化，刷新/退出不恢复，重开整关才重置。
 */
export class HintBudget {
  used: number;
  private lastShownAt = -Infinity;

  constructor(used = 0) {
    this.used = Math.max(0, Math.min(HINT_LIMIT, Math.floor(used)));
  }

  get remaining(): number {
    return Math.max(0, HINT_LIMIT - this.used);
  }

  get nextStep(): 1 | 2 | 3 {
    return Math.min(3, this.used + 1) as 1 | 2 | 3;
  }

  request(now: number, target: HintTarget | null): HintResult {
    const step = this.nextStep;
    if (this.remaining <= 0) {
      return { status: 'exhausted', remaining: 0, step, target: null };
    }
    if (now - this.lastShownAt < HINT_DEBOUNCE_MS) {
      return { status: 'cooldown', remaining: this.remaining, step, target: null };
    }
    if (!target) {
      return { status: 'empty', remaining: this.remaining, step, target: null };
    }
    this.used += 1;
    this.lastShownAt = now;
    return { status: 'shown', remaining: this.remaining, step, target };
  }

  reset(): void {
    this.used = 0;
    this.lastShownAt = -Infinity;
  }
}
