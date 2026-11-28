import Phaser from 'phaser';
import { C, FONT_FAMILY } from '../core/constants.ts';
import type { ItemView } from './ItemView.ts';
import {
  isTrayVisible,
  measureTray,
  scrollToReveal,
  trayItemWidth,
  trayScale,
  type TrayMetrics,
} from './trayLayout.ts';

export interface TrayBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ScrollSession {
  pointerId: number;
  startX: number;
  startScroll: number;
  lastX: number;
  lastAt: number;
  velocity: number;
  moved: boolean;
}

const RUBBER = 0.4;

/**
 * 可横向滑动的暂存托盘。
 * - 物品按取出顺序排列，超出窗口宽度时可左右滑动；
 * - 新物品自动滚入可见区域；
 * - 托盘滚动与物品拖拽由 DragManager 的方向判定区分；
 * - 空托盘显示提示文字。
 */
export class StagingTray {
  private scene: Phaser.Scene;
  private bounds: TrayBounds;
  private items: ItemView[] = [];
  /** 正在被拖拽（跟手）的物品：布局时跳过，避免和手指抢位置 */
  private flying = new Set<ItemView>();
  private scroll = 0;
  private metrics: TrayMetrics = { contentWidth: 0, maxScroll: 0, offsets: [], scales: [] };
  private session: ScrollSession | null = null;
  private readonly bg: Phaser.GameObjects.Graphics;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly maskShape: Phaser.GameObjects.Graphics;
  private readonly mask: Phaser.Display.Masks.GeometryMask;
  private readonly onChange: () => void;
  private readonly isBusy: () => boolean;
  private destroyed = false;

  constructor(
    scene: Phaser.Scene,
    bounds: TrayBounds,
    isBusy: () => boolean,
    onChange: () => void,
  ) {
    this.scene = scene;
    this.bounds = bounds;
    this.onChange = onChange;
    this.isBusy = isBusy;

    this.bg = scene.add.graphics().setDepth(1100);
    this.drawBackground();

    this.maskShape = scene.make.graphics({}, false);
    this.maskShape.fillStyle(0xffffff, 1);
    this.maskShape.fillRoundedRect(bounds.x, bounds.y, bounds.w, bounds.h, 24);
    this.mask = this.maskShape.createGeometryMask();

    this.hint = scene.add
      .text(bounds.x + bounds.w / 2, bounds.y + bounds.h / 2, '从纸箱取出物品，左右滑动查看', {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5)
      .setDepth(1101)
      .setAlpha(0.85);

    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
    scene.input.on(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    scene.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onUp, this);
    window.addEventListener('pointercancel', this.onCancel);
    window.addEventListener('touchcancel', this.onCancel);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  get order(): string[] {
    return this.items.map((i) => i.def.id);
  }

  get scrollX(): number {
    return Math.round(this.scroll);
  }

  has(item: ItemView): boolean {
    return this.items.includes(item);
  }

  /** 内容是否超出窗口（可横向滑动） */
  canScroll(): boolean {
    return this.maxScroll() > 1;
  }

  /** 新物品入托：从当前位置滑到末尾，并自动滚入可见区 */
  add(item: ItemView): void {
    if (this.destroyed) return;
    if (!this.items.includes(item)) this.items.push(item);
    this.flying.delete(item);
    item.applyState('staged', item.x, item.y);
    item.setDepth(1200);
    this.measure();
    this.scroll = this.scrollForVisible(item);
    this.applyLayout(true);
    this.syncHint();
  }

  /** 移除物品（被摆进房间或被收回纸箱） */
  remove(item: ItemView): void {
    const index = this.items.indexOf(item);
    if (index >= 0) this.items.splice(index, 1);
    this.flying.delete(item);
    item.clearMask();
    item.setScale(item.baseScale);
    item.setInTray(false);
    this.measure();
    this.scroll = Phaser.Math.Clamp(this.scroll, 0, this.maxScroll());
    this.applyLayout(true);
    this.syncHint();
  }

  /** 拖拽开始：解开遮罩与托盘缩放，位置交给手指 */
  beginDrag(item: ItemView): void {
    if (!this.items.includes(item)) return;
    this.flying.add(item);
    item.clearMask();
    item.setScale(item.baseScale);
    item.setInTray(false);
  }

  /** 拖拽结束：放回托盘则恢复布局，否则交给调用方 remove */
  endDrag(item: ItemView, keep: boolean): void {
    this.flying.delete(item);
    if (keep && this.items.includes(item)) {
      this.measure();
      this.scroll = Phaser.Math.Clamp(this.scroll, 0, this.maxScroll());
      this.applyLayout(true);
    }
    this.syncHint();
  }

  /** 该点是否落在托盘窗口内 */
  hitsWindow(x: number, y: number): boolean {
    return this.inBounds(x, y);
  }

  /** 恢复存档时批量重建托盘（无动画） */
  restore(items: ItemView[], scroll: number): void {
    this.items = items.slice();
    this.flying.clear();
    this.measure();
    this.scroll = Phaser.Math.Clamp(Number(scroll) || 0, 0, this.maxScroll());
    this.applyLayout(false);
    this.syncHint();
  }

  /** 恢复存档时的滚动位置 */
  restoreScroll(value: number): void {
    this.measure();
    this.scroll = Phaser.Math.Clamp(Number(value) || 0, 0, this.maxScroll());
    this.applyLayout(false);
  }

  /** 由 DragManager 判定方向后接管：从这次按下开始横向滚动 */
  startScroll(pointer: Phaser.Input.Pointer): void {
    this.session = {
      pointerId: pointer.id,
      startX: pointer.x,
      startScroll: this.scroll,
      lastX: pointer.x,
      lastAt: performance.now(),
      velocity: 0,
      moved: false,
    };
  }

  private onDown(pointer: Phaser.Input.Pointer): void {
    if (this.session || this.destroyed) return;
    if (!this.inBounds(pointer.x, pointer.y)) return;
    // 点在物品上时由 DragManager 先接管待定，这里不抢
    if (this.isBusy()) return;
    this.startScroll(pointer);
  }

  private inBounds(x: number, y: number): boolean {
    const { x: bx, y: by, w, h } = this.bounds;
    return x >= bx && x <= bx + w && y >= by && y <= by + h;
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    const s = this.session;
    if (!s || pointer.id !== s.pointerId) return;
    if (!pointer.isDown) {
      this.onUp(pointer);
      return;
    }
    const dx = pointer.x - s.startX;
    if (!s.moved && Math.abs(dx) < 4) return;
    s.moved = true;

    const now = performance.now();
    const dt = Math.max(1, now - s.lastAt);
    s.velocity = (pointer.x - s.lastX) / dt;
    s.lastX = pointer.x;
    s.lastAt = now;

    this.scroll = this.rubber(s.startScroll - dx);
    this.applyLayout(false);
  }

  private onUp(pointer: Phaser.Input.Pointer): void {
    const s = this.session;
    if (!s || pointer.id !== s.pointerId) return;
    this.session = null;
    if (!s.moved) return;

    // 惯性：松手速度衰减后落到合法范围
    this.scroll = Phaser.Math.Clamp(this.scroll - s.velocity * 140, 0, this.maxScroll());
    this.applyLayout(true);
    this.onChange();
  }

  private onCancel = (): void => {
    if (!this.session) return;
    this.session = null;
    this.scroll = Phaser.Math.Clamp(this.scroll, 0, this.maxScroll());
    this.applyLayout(true);
  };

  private rubber(raw: number): number {
    const max = this.maxScroll();
    if (raw < 0) return raw * RUBBER;
    if (raw > max) return max + (raw - max) * RUBBER;
    return raw;
  }

  private maxScroll(): number {
    return this.metrics.maxScroll;
  }

  private measure(): void {
    this.metrics = measureTray(
      this.items.map((item) => item.def),
      this.bounds.w,
      this.bounds.h,
    );
  }

  private scaleOf(item: ItemView): number {
    return trayScale(item.def.h, this.bounds.h);
  }

  private widthOf(item: ItemView): number {
    return trayItemWidth(item.def.w, item.def.h, this.bounds.h);
  }

  /** scroll = 0 时该物品中心相对托盘左边缘的 x */
  private rawOffset(item: ItemView): number {
    const index = this.items.indexOf(item);
    return index < 0 ? 0 : (this.metrics.offsets[index] ?? 0);
  }

  private scrollForVisible(item: ItemView): number {
    return scrollToReveal(
      this.rawOffset(item),
      this.widthOf(item) / 2,
      this.scroll,
      this.bounds.w,
    );
  }

  private applyLayout(animate: boolean): void {
    this.scroll = Phaser.Math.Clamp(this.scroll, 0, this.maxScroll());
    const y = this.bounds.y + this.bounds.h / 2;
    for (const item of this.items) {
      if (this.flying.has(item)) continue;
      const targetX = this.bounds.x + this.rawOffset(item) - this.scroll;
      const scale = this.scaleOf(item);
      // 滚出窗口的物品必须关掉命中：mask 只影响绘制，不影响点击，
      // 否则它会悄悄盖住纸箱等底层按钮
      const halfW = (item.def.w * scale) / 2 + 10;
      if (item.input) item.input.enabled = isTrayVisible(targetX - this.bounds.x, halfW, this.bounds.w);
      item.setMask(this.mask);
      item.setInTray(true);
      if (animate) {
        this.scene.tweens.add({
          targets: item,
          x: targetX,
          y,
          scale,
          duration: 150,
          ease: 'Sine.easeOut',
        });
      } else {
        item.setPosition(targetX, y);
        item.setScale(scale);
      }
    }
  }

  private syncHint(): void {
    this.hint.setVisible(this.items.length === 0);
  }

  private drawBackground(): void {
    const { x, y, w, h } = this.bounds;
    this.bg.clear();
    this.bg.fillStyle(C.paper, 1);
    this.bg.fillRoundedRect(x, y, w, h, 24);
    this.bg.lineStyle(2, C.woodLight, 1);
    this.bg.strokeRoundedRect(x, y, w, h, 24);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scene.input.off(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
    this.scene.input.off(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
    this.scene.input.off(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    this.scene.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onUp, this);
    window.removeEventListener('pointercancel', this.onCancel);
    window.removeEventListener('touchcancel', this.onCancel);
    this.bg.destroy();
    this.hint.destroy();
    this.mask.destroy();
    this.maskShape.destroy();
  }
}
