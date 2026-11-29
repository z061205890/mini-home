import type Phaser from 'phaser';

/**
 * 正式美术清单（由 ChatGPT 出图，用户放入 public/assets/art/ 后在此登记）。
 * 清单里有的 key 会替换掉对应的「调试占位」，没有的继续用占位，游戏照常可玩。
 */
export interface ArtEntry {
  /** 游戏内贴图 key，必须与下面的 ART_KEYS 约定一致 */
  key: string;
  /** 相对 public/assets/ 的文件路径，例如 art/level01-room.png */
  file: string;
  frameWidth?: number;
  frameHeight?: number;
  /** 懒加载：启动时不排队，由使用方按需加载（房间背景走这条路，省内存） */
  lazy?: boolean;
}

export interface ArtManifest {
  version?: number;
  note?: string;
  images?: ArtEntry[];
  spritesheets?: ArtEntry[];
}

export const ART_KEYS = {
  room: (levelId: string) => `room_${levelId}`,
  /** 物品按「关卡 + 物品 ID」区分：不同关卡有同名物品（pillow/cup/book），不能共用一张图 */
  item: (levelId: string, itemId: string) => `item_${levelId}_${itemId}`,
  pet: (state: string) => `pet_${state}`,
  ui: (name: string) => `ui_${name}`,
} as const;

/** 把清单里尚未加载的图片排进当前场景的 loader，返回排队数量 */
export function queueArt(scene: Phaser.Scene, manifestKey = 'art-manifest'): number {
  const data = scene.cache.json.get(manifestKey) as ArtManifest | undefined;
  if (!data) return 0;
  let queued = 0;
  for (const e of data.images ?? []) {
    if (e?.lazy) continue;
    if (!e?.key || !e?.file || scene.textures.exists(e.key)) continue;
    scene.load.image(e.key, `assets/${e.file.replace(/^\/+/, '')}`);
    queued += 1;
  }
  for (const e of data.spritesheets ?? []) {
    if (!e?.key || !e?.file || !e.frameWidth || !e.frameHeight || scene.textures.exists(e.key)) {
      continue;
    }
    scene.load.spritesheet(e.key, `assets/${e.file.replace(/^\/+/, '')}`, {
      frameWidth: e.frameWidth,
      frameHeight: e.frameHeight,
    });
    queued += 1;
  }
  return queued;
}

/** 有正式贴图就用正式贴图，否则返回 null（由调用方回落到调试占位） */
export function artTexture(scene: Phaser.Scene, key: string): string | null {
  if (!key) return null;
  return scene.textures.exists(key) ? key : null;
}

/** 从清单里查某个 key 的文件路径（相对 public/assets/） */
export function artFile(scene: Phaser.Scene, key: string, manifestKey = 'art-manifest'): string | null {
  const data = scene.cache.json.get(manifestKey) as ArtManifest | undefined;
  const hit = data?.images?.find((e) => e?.key === key);
  return hit?.file ? hit.file.replace(/^\/+/, '') : null;
}

/** 房间背景的文件路径，例如 art/room_01.jpg */
export function roomArtFile(scene: Phaser.Scene, levelId: string): string | null {
  return artFile(scene, ART_KEYS.room(levelId));
}

/** 某关物品贴图的文件路径（按高 DPI 选择 1x / 2x） */
export function itemArtFile(
  scene: Phaser.Scene,
  levelId: string,
  itemId: string,
  hiDpi = false,
): string | null {
  const key = hiDpi ? `${ART_KEYS.item(levelId, itemId)}_2x` : ART_KEYS.item(levelId, itemId);
  return artFile(scene, key);
}

/** 第一关纸团等污渍贴图 */
export function dirtArtFile(scene: Phaser.Scene, levelId: string, id: string): string | null {
  return artFile(scene, `dirt_${levelId}_${id}`);
}

/** 物品图四边透明留白（1x 像素）[左, 上, 右, 下]，用于把点击区收进可见轮廓 */
export type ItemPad = [number, number, number, number];

export const ITEM_BOUNDS_KEY = 'item-bounds';

/** 把留白表排进 loader（已加载过就跳过） */
export function queueItemBounds(scene: Phaser.Scene): void {
  if (scene.cache.json.exists(ITEM_BOUNDS_KEY)) return;
  if (scene.load.isLoading()) {
    scene.load.json(ITEM_BOUNDS_KEY, 'assets/art/item-bounds.json');
  }
}

export function itemBounds(scene: Phaser.Scene, levelId: string, itemId: string): ItemPad | null {
  const table = scene.cache.json.get(ITEM_BOUNDS_KEY) as
    | Record<string, Record<string, ItemPad>>
    | undefined;
  const pad = table?.[levelId]?.[itemId];
  return Array.isArray(pad) && pad.length === 4 ? (pad as ItemPad) : null;
}
