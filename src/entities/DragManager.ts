import Phaser from 'phaser';
import { C, ROOM, SNAP_TOLERANCE } from '../core/constants.ts';
import type { Vec } from '../core/types.ts';
import type { ItemView } from './ItemView.ts';

export interface DropCheck {
  /** 该落点是否可用（占用 / 容量 / 剩余物品可摆放） */
  canPlace: (item: ItemView, anchorIndex: number) => boolean;
  onPickup: (item: ItemView) => void;
  onDrop: (item: ItemView, anchorIndex: number | null, fromX: number, fromY: number) => void;
  /** 拖拽被系统取消（失焦 / 触摸取消 / 切后台），用于把物品还原到拿起前的位置 */
  onCancel?: (item: ItemView) => void;
  onDragStateChange: (dragging: boolean) => void;
  onMistake: () => void;
  /** 返回 true 时，按下先不进入拖拽，等移动方向判定（托盘内的水平滑动） */
  deferDrag?: (item: ItemView, pointer: Phaser.Input.Pointer) => boolean;
  /** 返回 false 时忽略这次按下（滚出托盘的物品不响应，避免和纸箱点击区冲突） */
  canBegin?: (item: ItemView, pointer: Phaser.Input.Pointer) => boolean;
  /** 待定阶段的移动方向判定：'scroll' 交给托盘滚动，'drag' 继续拖物品 */
  resolveIntent?: (
    item: ItemView,
    dx: number,
    dy: number,
  ) => 'scroll' | 'drag';
  /** 判定为滚动后，由托盘接管这次手势 */
  onTrayScroll?: (item: ItemView | null, pointer: Phaser.Input.Pointer) => void;
}

interface DragSession {
  item: ItemView;
  pointerId: number;
  offsetX: number;
  offsetY: number;
  originX: number;
  originY: number;
  moved: boolean;
  nearest: number | null;
  /** 按下后尚未决定是拖物品还是滚托盘 */
  pending: boolean;
  downX: number;
  downY: number;
}

/** 方向判定阈值（逻辑像素） */
const INTENT_THRESHOLD = 8;

/**
 * 统一鼠标 / 触控拖拽：
 * - 拾起时轻微放大、抬高层级，跟随手指
 * - 实时判断最近合法落点，显示高亮环
 * - 松手吸附 / 回弹；支持重新移动已归位物品
 * - 触摸取消、失焦、页面隐藏都会安全回退
 */
export class DragManager {
  private scene: Phaser.Scene;
  private hooks: DropCheck;
  private session: DragSession | null = null;
  private ring: Phaser.GameObjects.Graphics;
  private anchorsLayer: Phaser.GameObjects.Graphics;
  private enabled = true;
  private onPointerCancel = (): void => this.cancel();

  constructor(scene: Phaser.Scene, hooks: DropCheck) {
    this.scene = scene;
    this.hooks = hooks;
    this.ring = scene.add.graphics().setDepth(2500).setVisible(false);
    this.anchorsLayer = scene.add.graphics().setDepth(2).setVisible(false);

    scene.input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
    scene.input.on(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    scene.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onUp, this);
    scene.game.events.on(Phaser.Core.Events.BLUR, this.cancel, this);
    window.addEventListener('pointercancel', this.onPointerCancel);
    window.addEventListener('touchcancel', this.onPointerCancel);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.cancel();
  }

  attach(item: ItemView): void {
    item.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => this.begin(item, pointer));
  }

  /** 供纸箱直接拖出使用：外部指定起始位置后可立即进入拖拽 */
  startDrag(item: ItemView, pointer: Phaser.Input.Pointer): void {
    this.begin(item, pointer);
  }

  get dragging(): boolean {
    return this.session !== null;
  }

  private begin(item: ItemView, pointer: Phaser.Input.Pointer): void {
    if (!this.enabled || this.session) return;
    if (item.state === 'box') return;
    if (this.hooks.canBegin && !this.hooks.canBegin(item, pointer)) return;
    const session: DragSession = {
      item,
      pointerId: pointer.id,
      offsetX: item.x - pointer.worldX,
      offsetY: item.y - pointer.worldY,
      originX: item.x,
      originY: item.y,
      moved: false,
      nearest: null,
      pending: false,
      downX: pointer.x,
      downY: pointer.y,
    };
    this.session = session;
    if (this.hooks.deferDrag?.(item, pointer)) {
      session.pending = true;
      return;
    }
    this.launch(session);
  }

  /** 真正开始拖拽：拾起钩子、抬高层级、画出可落点 */
  private launch(session: DragSession): void {
    const { item } = session;
    session.pending = false;
    this.hooks.onPickup(item);
    item.setDragging(true);
    this.drawAnchors(item);
    this.hooks.onDragStateChange(true);
  }

  /** 是否有手势正在处理（含待定） */
  get busy(): boolean {
    return this.session !== null;
  }

  private drawAnchors(item: ItemView): void {
    this.anchorsLayer.clear();
    this.anchorsLayer.setVisible(true);
    for (const a of item.def.anchors) {
      this.anchorsLayer.lineStyle(2, C.ok, 0.35);
      this.anchorsLayer.strokeCircle(a.x, a.y, Math.max(26, Math.min(item.def.w, item.def.h) * 0.5));
      this.anchorsLayer.fillStyle(C.ok, 0.06);
      this.anchorsLayer.fillCircle(a.x, a.y, Math.max(26, Math.min(item.def.w, item.def.h) * 0.5));
    }
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    const s = this.session;
    if (!s || pointer.id !== s.pointerId) return;
    if (!pointer.isDown) {
      this.onUp(pointer);
      return;
    }
    if (s.pending) {
      const dx = pointer.x - s.downX;
      const dy = pointer.y - s.downY;
      if (Math.hypot(dx, dy) < INTENT_THRESHOLD) return;
      const intent = this.hooks.resolveIntent?.(s.item, dx, dy) ?? 'drag';
      if (intent === 'scroll') {
        this.session = null;
        this.hooks.onTrayScroll?.(s.item, pointer);
        return;
      }
      this.launch(s);
    }
    const nextX = Phaser.Math.Clamp(pointer.worldX + s.offsetX, ROOM.x + 12, ROOM.x + ROOM.w - 12);
    const nextY = Phaser.Math.Clamp(pointer.worldY + s.offsetY, ROOM.y + 12, 1220);
    s.item.setPosition(nextX, nextY);
    if (Math.hypot(nextX - s.originX, nextY - s.originY) > 4) s.moved = true;

    const nearest = this.findNearest(s.item);
    s.nearest = nearest;
    this.updateRing(s.item, nearest);
  }

  private findNearest(item: ItemView): number | null {
    let best: number | null = null;
    let bestDist = SNAP_TOLERANCE;
    item.def.anchors.forEach((a, i) => {
      const d = Phaser.Math.Distance.Between(item.x, item.y, a.x, a.y);
      if (d <= bestDist && this.hooks.canPlace(item, i)) {
        best = i;
        bestDist = d;
      }
    });
    return best;
  }

  private updateRing(item: ItemView, index: number | null): void {
    this.ring.clear();
    if (index === null) {
      this.ring.setVisible(false);
      return;
    }
    const a = item.def.anchors[index];
    const r = Math.max(30, Math.min(item.def.w, item.def.h) * 0.55);
    this.ring.setVisible(true);
    this.ring.lineStyle(4, C.ok, 0.85);
    this.ring.strokeCircle(a.x, a.y, r);
    this.ring.lineStyle(2, C.white, 0.9);
    this.ring.strokeCircle(a.x, a.y, r + 5);
  }

  private onUp(pointer: Phaser.Input.Pointer): void {
    const s = this.session;
    if (!s || pointer.id !== s.pointerId) return;
    // 待定状态下松手 = 轻点，不产生任何操作（托盘物品原地不动）
    if (s.pending) {
      this.session = null;
      return;
    }
    const { item } = s;
    const anchorIndex = s.moved ? this.findNearest(item) : null;
    const fromX = s.originX;
    const fromY = s.originY;
    const moved = s.moved;

    this.session = null;
    this.ring.setVisible(false);
    this.anchorsLayer.setVisible(false).clear();
    item.setDragging(false);
    this.hooks.onDragStateChange(false);

    if (!moved) {
      this.hooks.onDrop(item, -1, fromX, fromY);
      return;
    }
    if (anchorIndex === null) this.hooks.onMistake();
    this.hooks.onDrop(item, anchorIndex, fromX, fromY);
  }

  cancel(): void {
    const s = this.session;
    if (!s) return;
    this.session = null;
    this.ring.setVisible(false);
    this.anchorsLayer.setVisible(false).clear();
    s.item.setDragging(false);
    s.item.setPosition(s.originX, s.originY);
    this.hooks.onDragStateChange(false);
    this.hooks.onCancel?.(s.item);
  }

  destroy(): void {
    this.cancel();
    this.scene.input.off(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
    this.scene.input.off(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    this.scene.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onUp, this);
    this.scene.game.events.off(Phaser.Core.Events.BLUR, this.cancel, this);
    window.removeEventListener('pointercancel', this.onPointerCancel);
    window.removeEventListener('touchcancel', this.onPointerCancel);
    this.ring.destroy();
    this.anchorsLayer.destroy();
  }
}

export function anchorOf(anchors: Vec[], index: number): Vec {
  return anchors[Phaser.Math.Clamp(index, 0, anchors.length - 1)];
}
