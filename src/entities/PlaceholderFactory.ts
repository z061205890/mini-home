import Phaser from 'phaser';
import { C, FONT_FAMILY, PLACEHOLDER_FLAG } from '../core/constants.ts';
import type { ItemDef } from '../core/types.ts';

/**
 * 占位资源工厂（调试占位，不是正式美术）
 * 统一规则：半透明色块 + 虚线描边 + 斜纹填充 + 明确「调试占位」标记，
 * 接入 ChatGPT 正式美术后由 manifest 切换到真实贴图。
 */

const built = new Set<string>();

export function itemTextureKey(def: ItemDef): string {
  return `ph2_item_${def.shape}_${def.color.toString(16)}_${Math.round(def.w)}x${Math.round(def.h)}`;
}

export function dashedRect(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  color = C.ink,
  alpha = 0.5,
  width = 1.5,
  dash = 7,
  gap = 5,
): void {
  g.lineStyle(width, color, alpha);
  const drawH = (x1: number, x2: number, yy: number, dir: number) => {
    for (let cx = x1; dir > 0 ? cx < x2 : cx > x2; cx += dir * (dash + gap)) {
      const end = dir > 0 ? Math.min(cx + dash, x2) : Math.max(cx - dash, x2);
      g.beginPath();
      g.moveTo(cx, yy);
      g.lineTo(end, yy);
      g.strokePath();
    }
  };
  const drawV = (xx: number, y1: number, y2: number, dir: number) => {
    for (let cy = y1; dir > 0 ? cy < y2 : cy > y2; cy += dir * (dash + gap)) {
      const end = dir > 0 ? Math.min(cy + dash, y2) : Math.max(cy - dash, y2);
      g.beginPath();
      g.moveTo(xx, cy);
      g.lineTo(xx, end);
      g.strokePath();
    }
  };
  drawH(x, x + w, y, 1);
  drawH(x, x + w, y + h, 1);
  drawV(x, y, y + h, 1);
  drawV(x + w, y, y + h, 1);
}

/** 物品占位贴图：形状区分类别，斜纹表示占位 */
export function ensureItemTexture(scene: Phaser.Scene, def: ItemDef): string {
  const key = itemTextureKey(def);
  if (built.has(key) && scene.textures.exists(key)) return key;

  const pad = 8;
  const w = Math.round(def.w);
  const h = Math.round(def.h);
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const color = def.color;

  // 先铺一层浅白底：正式房间背景色彩很满，纯半透明色块会整个「消失」
  if (def.shape === 'round') {
    g.fillStyle(C.white, 0.7);
    g.fillEllipse(pad + w / 2, pad + h / 2, w, h);
    g.fillStyle(color, 0.5);
    g.fillEllipse(pad + w / 2, pad + h / 2, w * 0.94, h * 0.94);
    g.lineStyle(2.5, C.ink, 0.2);
    g.strokeEllipse(pad + w / 2, pad + h / 2, w - 2, h - 2);
    g.lineStyle(1.5, C.white, 0.7);
    g.strokeEllipse(pad + w / 2, pad + h / 2, w - 7, h - 7);
  } else {
    const radius = def.shape === 'soft' ? Math.min(w, h) * 0.34 : def.shape === 'box' ? 6 : 10;
    g.fillStyle(C.white, 0.7);
    g.fillRoundedRect(pad, pad, w, h, radius);
    g.fillStyle(color, 0.5);
    g.fillRoundedRect(pad + 3, pad + 3, w - 6, h - 6, Math.max(2, radius - 3));
    g.lineStyle(2.5, C.ink, 0.2);
    g.strokeRoundedRect(pad, pad, w, h, radius);
    g.lineStyle(1.5, C.white, 0.65);
    g.strokeRoundedRect(pad + 4, pad + 4, w - 8, h - 8, Math.max(2, radius - 4));
  }

  // 斜纹：明确「这是占位色块」，保持很淡，避免盖住房间原画
  g.lineStyle(1.2, C.white, 0.18);
  const step = 22;
  for (let sx = pad - h; sx < pad + w; sx += step) {
    g.beginPath();
    const x1 = Math.max(pad, sx);
    const y1 = pad + h - (x1 - sx);
    const x2 = Math.min(pad + w, sx + h);
    const y2 = pad + h - (x2 - sx);
    if (x1 < x2 && y1 > pad && y2 > pad) {
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.strokePath();
    }
  }

  dashedRect(g, pad, pad, w, h, C.ink, 0.45, 1.5);
  g.generateTexture(key, w + pad * 2, h + pad * 2);
  g.destroy();
  built.add(key);
  return key;
}

/** 曾小咪占位框：不绘制假猫，只做明确的待接入占位 */
export function ensurePetTexture(scene: Phaser.Scene): string {
  const key = 'ph_pet_frame';
  if (built.has(key) && scene.textures.exists(key)) return key;
  const w = 128;
  const h = 142;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(C.pinkSoft, 0.55);
  g.fillRoundedRect(4, 4, w, h, 26);
  g.lineStyle(2, C.pinkDeep, 0.5);
  g.strokeRoundedRect(5, 5, w - 2, h - 2, 26);
  dashedRect(g, 10, 10, w - 12, h - 12, C.ink, 0.35, 1.5, 6, 6);
  g.generateTexture(key, w + 8, h + 8);
  g.destroy();
  built.add(key);
  return key;
}

/** 纸箱（功能物，非正式美术）：明确的占位纸箱 */
export function ensureBoxTexture(scene: Phaser.Scene): string {
  const key = 'ph_box';
  if (built.has(key) && scene.textures.exists(key)) return key;
  const w = 176;
  const h = 132;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  // 箱体
  g.fillStyle(0xd9b184, 1);
  g.fillRoundedRect(6, 34, w - 12, h - 40, 10);
  // 阴影
  g.fillStyle(C.woodDeep, 0.16);
  g.fillRect(6, h - 18, w - 12, 12);
  // 盖子
  g.fillStyle(0xe8c8a0, 1);
  g.fillTriangle(6, 38, w / 2, 6, w / 2, 38);
  g.fillTriangle(w - 6, 38, w / 2, 6, w / 2, 38);
  g.lineStyle(2, 0xb58b5e, 0.7);
  g.strokeRoundedRect(6, 34, w - 12, h - 40, 10);
  g.lineBetween(w / 2, 34, w / 2, h - 6);
  dashedRect(g, 12, 40, w - 24, h - 52, C.ink, 0.25, 1.5, 6, 6);
  g.generateTexture(key, w, h);
  g.destroy();
  built.add(key);
  return key;
}

/** 调试用说明标签（小号、低对比） */
export function debugLabel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size = 11,
  color = C.ink,
  alpha = 0.55,
): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, text, {
      fontFamily: FONT_FAMILY,
      fontSize: `${size}px`,
      color: `#${color.toString(16).padStart(6, '0')}`,
    })
    .setAlpha(alpha)
    .setOrigin(0, 0.5);
}

export const PLACEHOLDER_BADGE = PLACEHOLDER_FLAG;
