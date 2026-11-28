import { PET_ZONE, ROOM } from '../core/constants.ts';
import type { LevelDef } from '../core/types.ts';

export type IssueSeverity = 'error' | 'warn';

export interface LevelIssue {
  levelId: string;
  severity: IssueSeverity;
  code: string;
  message: string;
}

const PAD = 8;

function insideRoom(x: number, y: number, pad = PAD): boolean {
  return (
    x >= ROOM.x + pad &&
    x <= ROOM.x + ROOM.w - pad &&
    y >= ROOM.y + pad &&
    y <= ROOM.y + ROOM.h - pad
  );
}

function insidePetZone(x: number, y: number, pad = 6): boolean {
  return (
    x >= PET_ZONE.x - pad &&
    x <= PET_ZONE.x + PET_ZONE.w + pad &&
    y >= PET_ZONE.y - pad &&
    y <= PET_ZONE.y + PET_ZONE.h + pad
  );
}

/**
 * 关卡配置静态校验：重复 ID、资源缺失、不可达目标、容量冲突、遮挡宠物等。
 * 在启动时与 npm run validate:levels 都会执行。
 */
export function validateLevel(level: LevelDef): LevelIssue[] {
  const issues: LevelIssue[] = [];
  const push = (severity: IssueSeverity, code: string, message: string) =>
    issues.push({ levelId: level.id, severity, code, message });

  const ids = new Set<string>();
  for (const item of [...level.items, ...level.chores]) {
    if (ids.has(item.id)) push('error', 'duplicate-id', `重复 ID：${item.id}`);
    ids.add(item.id);
  }

  if (level.items.length === 0) push('error', 'no-items', '关卡没有可移动物品');
  if (level.items.filter((i) => i.tier === 'core').length === 0) {
    push('error', 'no-core', '缺少 core 目标，无法达成一星');
  }
  if (level.items.filter((i) => i.tier === 'main').length === 0) {
    push('warn', 'no-main', '缺少 main 目标，二星与三星条件相同');
  }
  if (level.items.filter((i) => i.tier === 'extra').length === 0) {
    push('warn', 'no-extra', '缺少 extra 目标，无法体现三星装饰目标');
  }

  const anchors: { id: string; x: number; y: number }[] = [];

  for (const item of level.items) {
    if (item.anchors.length === 0) {
      push('error', 'no-anchor', `物品「${item.name}」没有合法落点`);
    }
    if (item.tolerance < 24) {
      push('error', 'tiny-tolerance', `物品「${item.name}」吸附容差过小`);
    }
    if (item.w <= 0 || item.h <= 0) {
      push('error', 'bad-size', `物品「${item.name}」尺寸非法`);
    }
    if (item.w > ROOM.w || item.h > ROOM.h) {
      push('error', 'oversize', `物品「${item.name}」尺寸超出房间`);
    }
    if (!item.hint) push('warn', 'no-hint', `物品「${item.name}」缺少提示台词`);
    const halfW = item.w / 2;
    const halfH = item.h / 2;
    for (const a of item.anchors) {
      if (!insideRoom(a.x, a.y)) {
        push('error', 'anchor-outside', `物品「${item.name}」落点在房间外 (${a.x},${a.y})`);
      }
      // 带物品尺寸的完整占位检查：游戏内 isAnchorInside() 用的就是这个判定
      if (
        a.x - halfW < ROOM.x - 6 ||
        a.x + halfW > ROOM.x + ROOM.w + 6 ||
        a.y - halfH < ROOM.y - 6 ||
        a.y + halfH > ROOM.y + ROOM.h + 6
      ) {
        push('error', 'anchor-clipped', `物品「${item.name}」落点 (${a.x},${a.y}) 会让物品超出房间`);
      }
      if (insidePetZone(a.x, a.y)) {
        push('error', 'anchor-in-pet-zone', `物品「${item.name}」落点遮挡曾小咪安全区`);
      }
      const overlapsPet =
        a.x + halfW > PET_ZONE.x &&
        a.x - halfW < PET_ZONE.x + PET_ZONE.w &&
        a.y + halfH > PET_ZONE.y &&
        a.y - halfH < PET_ZONE.y + PET_ZONE.h;
      if (overlapsPet) {
        push('error', 'item-overlaps-pet', `物品「${item.name}」落点 (${a.x},${a.y}) 会压住曾小咪`);
      }
      anchors.push({ id: item.id, x: a.x, y: a.y });
    }
  }

  // 不同物品的落点过近 → 会互相遮挡 / 抢占空间
  for (let i = 0; i < anchors.length; i += 1) {
    for (let j = i + 1; j < anchors.length; j += 1) {
      const a = anchors[i];
      const b = anchors[j];
      if (a.id === b.id) continue;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < 30) {
        push('warn', 'anchor-collision', `落点过近：${a.id} 与 ${b.id} 距离 ${d.toFixed(0)}px`);
      }
    }
  }

  const containerCount = new Map<string, number>();
  for (const item of level.items) {
    if (item.container) containerCount.set(item.container, (containerCount.get(item.container) ?? 0) + 1);
  }
  for (const [cid, count] of containerCount) {
    const container = level.containers.find((c) => c.id === cid);
    if (!container) {
      push('error', 'missing-container', `容器 ${cid} 未定义（${count} 件物品引用）`);
    } else if (container.capacity < count) {
      push('error', 'capacity', `容器「${container.name}」容量 ${container.capacity} < 需求 ${count}`);
    }
  }

  for (const chore of level.chores) {
    if (!insideRoom(chore.x, chore.y)) {
      push('error', 'chore-outside', `清洁目标「${chore.name}」在房间外`);
    }
    if (insidePetZone(chore.x, chore.y)) {
      push('error', 'chore-in-pet-zone', `清洁目标「${chore.name}」遮挡曾小咪安全区`);
    }
    if (chore.r <= 0) push('error', 'bad-radius', `清洁目标「${chore.name}」半径非法`);
    if (!chore.hint) push('warn', 'no-hint', `清洁目标「${chore.name}」缺少提示台词`);
  }

  for (const fixture of level.fixtures) {
    if (
      fixture.x < ROOM.x ||
      fixture.y < ROOM.y ||
      fixture.x + fixture.w > ROOM.x + ROOM.w ||
      fixture.y + fixture.h > ROOM.y + ROOM.h
    ) {
      push('warn', 'fixture-outside', `固定家具「${fixture.name}」超出房间边界`);
    }
  }

  if (!insideRoom(level.pet.x, level.pet.y, 4)) {
    push('error', 'pet-outside', '曾小咪位置在房间外');
  }
  if (level.items.length > 0) {
    if (!level.box) push('error', 'no-box', '有物品但没有纸箱位置');
  }

  for (const step of level.tutorial) {
    if (step.requireId) {
      const exists = level.items.some((i) => i.id === step.requireId) || level.chores.some((c) => c.id === step.requireId);
      if (!exists) push('error', 'tutorial-target', `教程步骤 ${step.id} 引用了不存在的目标 ${step.requireId}`);
    }
  }

  return issues;
}

export function validateLevels(levels: LevelDef[]): LevelIssue[] {
  const issues: LevelIssue[] = [];
  const levelIds = new Set<string>();
  for (const level of levels) {
    if (levelIds.has(level.id)) {
      issues.push({ levelId: level.id, severity: 'error', code: 'duplicate-level', message: `关卡 ID 重复：${level.id}` });
    }
    levelIds.add(level.id);
    issues.push(...validateLevel(level));
  }
  const sorted = [...levels].sort((a, b) => a.index - b.index);
  sorted.forEach((level, i) => {
    if (level.index !== i + 1) {
      issues.push({
        levelId: level.id,
        severity: 'warn',
        code: 'index-gap',
        message: `关卡序号不连续：期望 ${i + 1}，实际 ${level.index}`,
      });
    }
  });
  return issues;
}
