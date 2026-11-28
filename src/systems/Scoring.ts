import type { LevelDef, StarEvaluation, Tier } from '../core/types.ts';

export interface ProgressState {
  placed: ReadonlySet<string>;
  cleaned: ReadonlySet<string>;
}

const TIERS: Tier[] = ['core', 'main', 'extra'];

function tierState(level: LevelDef, tier: Tier, state: ProgressState) {
  const items = level.items.filter((i) => i.tier === tier);
  const chores = level.chores.filter((c) => c.tier === tier);
  const total = items.length + chores.length;
  const done =
    items.filter((i) => state.placed.has(i.id)).length +
    chores.filter((c) => state.cleaned.has(c.id)).length;
  return { total, done, complete: total > 0 && done === total };
}

/**
 * 星级严格逐级解锁：
 * 一星 = 全部 core 完成；二星 = core + main；三星 = core + main + extra。
 * 用时、误操作、提示均不影响星级。
 */
export function evaluate(level: LevelDef, state: ProgressState): StarEvaluation {
  const core = tierState(level, 'core', state);
  const main = tierState(level, 'main', state);
  const extra = tierState(level, 'extra', state);

  const coreDone = core.complete;
  const mainDone = coreDone && main.complete;
  const extraDone = mainDone && extra.complete;

  let stars = 0;
  if (coreDone) stars = 1;
  if (mainDone) stars = 2;
  if (extraDone) stars = 3;

  const remaining: StarEvaluation['remaining'] = [];
  for (const tier of TIERS) {
    for (const item of level.items.filter((i) => i.tier === tier)) {
      if (!state.placed.has(item.id)) {
        remaining.push({ id: item.id, name: item.name, tier, kind: 'item' });
      }
    }
    for (const chore of level.chores.filter((c) => c.tier === tier)) {
      if (!state.cleaned.has(chore.id)) {
        remaining.push({ id: chore.id, name: chore.name, tier, kind: 'chore' });
      }
    }
  }

  const totalAll = level.items.length + level.chores.length;
  const placedAll =
    level.items.filter((i) => state.placed.has(i.id)).length +
    level.chores.filter((c) => state.cleaned.has(c.id)).length;

  return {
    stars,
    coreDone,
    mainDone,
    extraDone,
    placedCore: core.done,
    totalCore: core.total,
    placedAll,
    totalAll,
    remaining,
  };
}

/** 文本进度，如「已归位 5/8」 */
export function progressText(level: LevelDef, state: ProgressState): string {
  const ev = evaluate(level, state);
  return `已归位 ${ev.placedAll}/${ev.totalAll}`;
}
