import Phaser from 'phaser';
import { C, FONT_FAMILY, SHOW_PLACEHOLDER_LABELS } from '../core/constants.ts';
import type { ItemDef } from '../core/types.ts';
import { ensureItemTexture } from './PlaceholderFactory.ts';
import { ART_KEYS, artTexture } from '../systems/ArtManifest.ts';

export type ItemState = 'box' | 'staged' | 'placed';

/**
 * 可移动物品视图（占位贴图 + 名称标签）。
 * 位置由外部控制，拖拽逻辑见 DragManager。
 */
export class ItemView extends Phaser.GameObjects.Container {
  readonly def: ItemDef;
  state: ItemState = 'box';
  anchorIndex = -1;
  homeX = 0;
  homeY = 0;
  /** 摆进房间后的基准缩放：物品多、房间挤的关卡会整体缩小，避免糊成一团 */
  baseScale = 1;
  readonly img: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly label?: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, def: ItemDef, x: number, y: number) {
    super(scene, x, y);
    this.def = def;
    this.homeX = x;
    this.homeY = y;

    this.shadow = scene.add.ellipse(0, def.h * 0.42, def.w * 0.82, Math.max(14, def.h * 0.2), C.shadow, 0.12);
    this.add(this.shadow);

    const artKey = artTexture(scene, ART_KEYS.item(def.id));
    const key = artKey ?? ensureItemTexture(scene, def);
    this.img = scene.add.image(0, 0, key);
    this.img.setDisplaySize(def.w + 16, def.h + 16);
    this.add(this.img);

    if (SHOW_PLACEHOLDER_LABELS && !artKey) {
      this.label = scene.add
        .text(0, def.h / 2 + 12, def.name, {
          fontFamily: FONT_FAMILY,
          fontSize: '13px',
          color: `#${C.ink.toString(16)}`,
        })
        .setOrigin(0.5, 0.5)
        .setAlpha(0.92)
        .setStroke(`#${C.white.toString(16)}`, 3);
      this.add(this.label);
    }

    this.setSize(def.w + 20, def.h + 20);
    this.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, def.w + 20, def.h + 20),
      Phaser.Geom.Rectangle.Contains,
    );
    scene.add.existing(this);
    this.setDepth(def.z);
  }

  applyState(state: ItemState, x?: number, y?: number, anchorIndex = -1): void {
    // 取物/回弹的补间可能还在跑，会把刚设定的坐标拽回托盘，这里先掐断
    this.scene.tweens.killTweensOf(this);
    this.setAlpha(1);
    this.setScale(this.baseScale);
    this.state = state;
    this.anchorIndex = anchorIndex;
    if (x !== undefined) this.x = x;
    if (y !== undefined) this.y = y;
    if (state !== 'box') {
      this.homeX = this.x;
      this.homeY = this.y;
    }
    this.setVisible(state !== 'box');
    this.setDepth(this.depthForState());
    if (this.label) this.label.setAlpha(state === 'placed' ? 0.9 : 0.95);
  }

  /** 暂存托盘里的物品：把名称标签收进贴图范围内，避免被托盘边缘裁掉 */
  setInTray(inTray: boolean): void {
    if (!this.label) return;
    this.label.setY(inTray ? this.def.h * 0.33 : this.def.h / 2 + 12);
    this.label.setAlpha(inTray ? 1 : this.state === 'placed' ? 0.9 : 0.95);
  }

  /** 暂存区的物品要盖在纸箱之上，房间里的物品仍按 def.z 排序 */
  private depthForState(): number {
    return this.state === 'staged' ? 1200 : this.def.z;
  }

  setDragging(dragging: boolean): void {
    this.setDepth(dragging ? 3000 : this.depthForState());
    this.setScale(dragging ? this.baseScale * 1.08 : this.baseScale);
    this.shadow.setAlpha(dragging ? 0.24 : 0.12);
    this.shadow.setScale(dragging ? 1.15 : 1);
  }

  pulseHint(): void {
    const base = this.baseScale;
    this.scene.tweens.add({
      targets: this,
      scale: { from: base, to: base * 1.12 },
      duration: 420,
      yoyo: true,
      repeat: 2,
      ease: 'Sine.easeInOut',
    });
  }

  fadeIn(): void {
    this.setAlpha(0);
    this.scene.tweens.add({ targets: this, alpha: 1, duration: 160 });
  }
}
