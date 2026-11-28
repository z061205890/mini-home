import type { LevelDef, TutorialStep } from '../core/types.ts';

/** 关卡书写用的紧凑元组 */
export type ItemTuple = [
  id: string,
  name: string,
  w: number,
  h: number,
  tier: 'core' | 'main' | 'extra',
  shape: 'soft' | 'box' | 'round' | 'tall' | 'flat',
  color: number,
  anchors: number[][],
  hint: string,
  container?: string,
];

export type ChoreTuple = [
  id: string,
  name: string,
  kind: 'trash' | 'stain' | 'switch' | 'water',
  tier: 'core' | 'main' | 'extra',
  x: number,
  y: number,
  r: number,
  hint: string,
];

export interface LevelConfig
  extends Omit<LevelDef, 'items' | 'chores' | 'containers' | 'tutorial' | 'pet' | 'box'> {
  items: ItemTuple[];
  chores?: ChoreTuple[];
  containers?: { id: string; name: string; capacity: number; rect: [number, number, number, number] }[];
  tutorial?: TutorialStep[];
  pet?: { x: number; y: number };
  box?: { x: number; y: number };
}

/** 把关卡数据规范化，补默认值并做基础结构收敛 */
export function defineLevel(cfg: LevelConfig): LevelDef {
  const items = cfg.items.map((t, i) => {
    const [id, name, w, h, tier, shape, color, anchors, hint, container] = t;
    return {
      id,
      name,
      tier,
      shape,
      color,
      w,
      h,
      anchors: (anchors as number[][]).map(([x, y]) => ({ x, y })),
      tolerance: 56,
      z: 10 + i,
      hint,
      container,
    };
  });

  const chores = (cfg.chores ?? []).map((t) => {
    const [id, name, kind, tier, x, y, r, hint] = t;
    return { id, name, kind, tier, x, y, r, color: 0x9c8b7c, hint };
  });

  return {
    id: cfg.id,
    index: cfg.index,
    name: cfg.name,
    subtitle: cfg.subtitle,
    theme: cfg.theme,
    fixtures: cfg.fixtures,
    items,
    chores,
    containers: (cfg.containers ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      capacity: c.capacity,
      rect: { x: c.rect[0], y: c.rect[1], w: c.rect[2], h: c.rect[3] },
    })),
    tutorial: cfg.tutorial ?? [],
    pet: cfg.pet ?? { x: 620, y: 910 },
    box: cfg.box ?? { x: 150, y: 1120 },
    previewColor: cfg.previewColor,
  };
}
