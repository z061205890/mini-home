/** 纯数据类型定义：不依赖 Phaser，便于 Node 直接做配置校验与单元测试。 */

export type Tier = 'core' | 'main' | 'extra';

export type ItemShape = 'soft' | 'box' | 'round' | 'tall' | 'flat';

export type ChoreKind = 'trash' | 'stain' | 'switch' | 'water';

export type FixtureKind =
  | 'bed'
  | 'desk'
  | 'shelf'
  | 'rug'
  | 'window'
  | 'table'
  | 'sofa'
  | 'cabinet'
  | 'plant'
  | 'other';

export interface Vec {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RoomTheme {
  wall: number;
  floor: number;
  accent: number;
  rug: number;
}

export interface ItemDef {
  id: string;
  name: string;
  tier: Tier;
  shape: ItemShape;
  color: number;
  /** 占位/正式贴图的建议显示宽度（逻辑像素） */
  w: number;
  /** 建议显示高度 */
  h: number;
  /** 合法落位中心点，可多个（多合法位置） */
  anchors: Vec[];
  /** 吸附容差 */
  tolerance: number;
  /** 渲染层级（放到家具上面/下面） */
  z: number;
  /** 提示台词 */
  hint: string;
  /** 可选容器 id（容量约束） */
  container?: string;
}

export interface ChoreDef {
  id: string;
  name: string;
  kind: ChoreKind;
  tier: Tier;
  x: number;
  y: number;
  r: number;
  color: number;
  hint: string;
}

export interface FixtureDef {
  name: string;
  kind: FixtureKind;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ContainerDef {
  id: string;
  name: string;
  capacity: number;
  rect: Rect;
}

export type TutorialAdvance = 'manual' | 'unbox' | 'place' | 'clean';

export interface TutorialStep {
  id: string;
  text: string;
  highlight?: { kind: 'box' | 'item' | 'chore' | 'hint' | 'settle'; id?: string };
  advance: TutorialAdvance;
  /** advance=place/clean 时需要完成的 id */
  requireId?: string;
}

export interface LevelDef {
  /** 两位数关卡号，同时作为稳定关卡 id */
  id: string;
  /** 1..10 */
  index: number;
  name: string;
  subtitle: string;
  theme: RoomTheme;
  fixtures: FixtureDef[];
  items: ItemDef[];
  chores: ChoreDef[];
  containers: ContainerDef[];
  tutorial: TutorialStep[];
  pet: { x: number; y: number };
  box: { x: number; y: number };
  /** 关卡选择卡片用的主题色 */
  previewColor: number;
}

export interface StarEvaluation {
  stars: number;
  coreDone: boolean;
  mainDone: boolean;
  extraDone: boolean;
  placedCore: number;
  totalCore: number;
  placedAll: number;
  totalAll: number;
  remaining: { id: string; name: string; tier: Tier; kind: 'item' | 'chore' }[];
}
