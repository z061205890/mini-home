import Phaser from 'phaser';
import { C, FONT_FAMILY, PET_ZONE, ROOM } from '../core/constants.ts';
import { album, audio, save } from '../core/services.ts';
import type { ActiveChallenge, StagedItem } from '../systems/SaveSystem.ts';
import type { MusicMood } from '../systems/AudioSystem.ts';
import type { ItemDef, LevelDef, StarEvaluation } from '../core/types.ts';
import { BoxView } from '../entities/BoxView.ts';
import { ChoreView } from '../entities/ChoreView.ts';
import { DragManager } from '../entities/DragManager.ts';
import { ItemView } from '../entities/ItemView.ts';
import { PetView } from '../entities/PetView.ts';
import { RoomView } from '../entities/RoomView.ts';
import { StagingTray } from '../entities/StagingTray.ts';
import { getLevel } from '../levels/index.ts';
import { ART_KEYS, ITEM_BOUNDS_KEY, itemArtFile, itemBounds, roomArtFile } from '../systems/ArtManifest.ts';
import { HintBudget, pickHintTarget } from '../systems/HintSystem.ts';
import { evaluate } from '../systems/Scoring.ts';
import { TutorialRunner } from '../systems/TutorialRunner.ts';
import { HUD } from '../ui/HUD.ts';
import {
  UIButton,
  confirmDialog,
  formatDuration,
  roundedPanel,
  toast,
} from '../ui/Widgets.ts';

interface GameData {
  levelId: string;
  restart?: boolean;
}

/** 暂存托盘可视窗口：位于纸箱右侧、结算按钮上方的空白区 */
const TRAY_BOUNDS = { x: 246, y: 1002, w: 460, h: 116 };

export class GameScene extends Phaser.Scene {
  private level!: LevelDef;
  private runtime!: ActiveChallenge;
  private items = new Map<string, ItemView>();
  private itemDefs = new Map<string, ItemDef>();
  private pickupSnapshot: {
    id: string;
    state: ItemView['state'];
    x: number;
    y: number;
    anchorIndex: number;
  } | null = null;
  private chores = new Map<string, ChoreView>();
  private placed = new Set<string>();
  private cleaned = new Set<string>();
  private slots = new Map<string, number>();
  private drag!: DragManager;
  private pet!: PetView;
  private hud!: HUD;
  private box!: BoxView;
  private room!: RoomView;
  private tray!: StagingTray;
  private budget!: HintBudget;
  private tutorial!: TutorialRunner;
  private elapsedMs = 0;
  private mistakes = 0;
  private dragging = false;
  private settling = false;
  private gamePaused = false;
  private pauseLayer?: Phaser.GameObjects.Container;
  private tutorialLayer?: Phaser.GameObjects.Container;
  private hintFx: Phaser.GameObjects.GameObject[] = [];
  private lastStars = 0;
  private coreAnnounced = false;
  private idleTipAt = 0;
  private restartFlag = false;

  constructor() {
    super('Game');
  }

  init(data: GameData): void {
    const level = getLevel(data.levelId);
    if (!level) throw new Error(`未知关卡：${data.levelId}`);
    this.level = level;
    this.placed = new Set();
    this.cleaned = new Set();
    this.slots = new Map();
    this.items = new Map();
    this.itemDefs = new Map(this.level.items.map((def) => [def.id, def]));
    this.pickupSnapshot = null;
    this.chores = new Map();
    this.elapsedMs = 0;
    this.mistakes = 0;
    this.dragging = false;
    this.settling = false;
    this.gamePaused = false;
    this.lastStars = 0;
    this.coreAnnounced = false;
    this.hintFx = [];
    this.restartFlag = !!data.restart;
  }

  create(): void {
    this.scene.bringToTop();
    this.cameras.main.setBackgroundColor(`#${C.cream.toString(16)}`);

    this.runtime = save.beginChallenge(this.level.id, this.level.index, this.restartFlag);
    this.placed = new Set(this.runtime.placed);
    this.cleaned = new Set(this.runtime.cleaned);
    this.elapsedMs = this.runtime.elapsedMs;
    this.mistakes = this.runtime.mistakes;
    this.budget = new HintBudget(this.runtime.hintsUsed);
    for (const [id, idx] of Object.entries(this.runtime.slots ?? {})) this.slots.set(id, idx);

    this.cameras.main.fadeIn(180, 253, 246, 239);

    this.room = new RoomView(this, this.level);
    this.buildDrag();
    this.buildTray();
    this.buildItems();
    this.buildChores();
    this.buildBox();
    this.buildHud();
    this.buildPet();
    this.buildTutorial();

    this.refreshAll();
    this.persist();

    this.time.addEvent({
      delay: 5000,
      loop: true,
      callback: () => {
        if (!this.settling) this.persist();
      },
    });

    this.game.events.on(Phaser.Core.Events.HIDDEN, this.onHidden, this);
    this.game.events.on(Phaser.Core.Events.VISIBLE, this.onVisible, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.onShutdown, this);

    this.input.once('pointerdown', () => audio.unlock());
    if (this.runtime.hintsUsed > 0) this.hud.setHints(this.budget.remaining);

    audio.setMood(this.musicMood());
    this.loadRoomArt();
  }

  /** 关卡对应的音乐氛围 */
  private musicMood(): MusicMood {
    const id = this.level.id;
    if (id === '03' || id === '05') return 'cozy';
    if (id === '06' || id === '10') return 'lively';
    return 'home';
  }

  /**
   * 房间背景懒加载：先让房间用占位图立即可玩，
   * 图片到位后再盖上正式背景。加载失败保持占位，绝不阻塞启动。
   */
  private loadRoomArt(): void {
    const levelId = this.level.id;
    const roomKey = ART_KEYS.room(levelId);
    const hi = this.prefersHiDpi();
    const jobs: { key: string; file: string }[] = [];

    if (!this.textures.exists(roomKey)) {
      const file = roomArtFile(this, levelId);
      if (file) jobs.push({ key: roomKey, file });
    }

    // 本关物品素材按「关卡 + 物品 ID」加载；已在缓存里的（比如刚切回来的关卡）跳过
    for (const id of this.items.keys()) {
      const base = ART_KEYS.item(levelId, id);
      if (this.textures.exists(base) || this.textures.exists(`${base}_2x`)) continue;
      const key = hi ? `${base}_2x` : base;
      const file = itemArtFile(this, levelId, id, hi);
      if (file) jobs.push({ key, file });
    }

    const finish = () => {
      if (this.textures.exists(roomKey)) this.room.refreshOfficialBackground();
      this.applyItemArt();
    };

    if (!jobs.length) {
      finish();
      return;
    }

    const keys = new Set(jobs.map((j) => j.key));
    const onError = (failed: Phaser.Loader.File) => {
      if (!failed || !keys.has(failed.key)) return;
      console.warn('[MiniHome] 素材加载失败，保留调试占位：', failed.key);
    };
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, onError);
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, onError);
      finish();
    });
    // 留白表只加载一次，用来把点击区收进真实轮廓
    if (!this.cache.json.exists(ITEM_BOUNDS_KEY)) {
      this.load.json(ITEM_BOUNDS_KEY, 'assets/art/item-bounds.json');
    }
    for (const j of jobs) this.load.image(j.key, `assets/${j.file}`);
    this.load.start();
  }

  /** 把已加载的正式物品贴图换到对应物品上；缺失的继续用占位 */
  private applyItemArt(): void {
    const levelId = this.level.id;
    for (const [id, item] of this.items) {
      const base = ART_KEYS.item(levelId, id);
      const pad = itemBounds(this, levelId, id);
      if (this.textures.exists(base)) item.setOfficialArt(base, pad);
      else if (this.textures.exists(`${base}_2x`)) item.setOfficialArt(`${base}_2x`, pad);
    }
  }

  /**
   * 高 DPI 屏才用 2x 素材（缩小显示等于超采样，边缘更干净）。
   * 逻辑画布固定 720×1280，低 DPR 设备用 2x 只是白占显存。
   */
  private prefersHiDpi(): boolean {
    try {
      return (window.devicePixelRatio || 1) >= 1.5;
    } catch {
      return false;
    }
  }

  // ---------- 构建 ----------

  private buildDrag(): void {
    this.drag = new DragManager(this, {
      canPlace: (item, anchorIndex) => this.canPlace(item, anchorIndex),
      onPickup: (item) => this.onPickup(item),
      onDrop: (item, anchorIndex, fromX, fromY) => this.onDrop(item, anchorIndex, fromX, fromY),
      onCancel: () => this.restorePickup(),
      onDragStateChange: (dragging) => {
        this.dragging = dragging;
        this.pet?.setDragSuppressed(dragging);
      },
      onMistake: () => {
        this.mistakes += 1;
      },
      // 托盘里的物品：先等方向判定，横向滑动滚托盘，否则拖物品
      canBegin: (item, pointer) =>
        !(item.state === 'staged' && this.tray.has(item)) ||
        this.tray.hitsWindow(pointer.x, pointer.y),
      deferDrag: (item) => item.state === 'staged' && this.tray.has(item),
      resolveIntent: (_item, dx, dy) => {
        const horizontal = Math.abs(dx) > Math.abs(dy) * 1.15;
        return horizontal && this.tray.canScroll() ? 'scroll' : 'drag';
      },
      onTrayScroll: (_item, pointer) => this.tray.startScroll(pointer),
    });
  }

  private buildTray(): void {
    this.tray = new StagingTray(
      this,
      TRAY_BOUNDS,
      () => this.drag.busy,
      () => this.persist(),
    );
  }

  private buildItems(): void {
    const density = this.itemVisualScale();
    const stagedItems: ItemView[] = [];
    for (const def of this.level.items) {
      const iv = new ItemView(this, def, this.level.box.x, this.level.box.y, this.level.id);
      iv.baseScale = density;
      iv.setScale(density);
      this.items.set(def.id, iv);
      this.drag.attach(iv);

      const placedIdx = this.slots.get(def.id);
      if (this.placed.has(def.id) && placedIdx !== undefined) {
        const a = def.anchors[placedIdx] ?? def.anchors[0];
        iv.applyState('placed', a.x, a.y, placedIdx);
      } else if (this.placed.has(def.id)) {
        const a = def.anchors[0];
        this.slots.set(def.id, 0);
        iv.applyState('placed', a.x, a.y, 0);
      } else {
        const staged = (this.runtime.staged ?? []).find((s: StagedItem) => s.id === def.id);
        if (staged) {
          iv.applyState('staged', this.level.box.x, this.level.box.y);
          stagedItems.push(iv);
        } else {
          iv.applyState('box', this.level.box.x, this.level.box.y);
        }
      }
    }
    this.restoreTray(stagedItems);
  }

  /** 按物品占房间的比例决定统一缩放：第 1 关 7 件保持原大，30 件的梦想小窝整体缩小 */
  private itemVisualScale(): number {
    const area = this.level.items.reduce((sum, it) => sum + it.w * it.h, 0);
    if (area <= 0) return 1;
    const raw = Math.sqrt((ROOM.w * ROOM.h * 0.25) / area);
    return Math.max(0.6, Math.min(1, raw));
  }

  /** 按存档顺序重排托盘，避免刷新后物品顺序错乱 */
  private restoreTray(stagedItems: ItemView[]): void {
    if (stagedItems.length === 0) return;
    const order = this.runtime.tray?.order ?? [];
    if (order.length > 0) {
      stagedItems.sort((a, b) => {
        const ia = order.indexOf(a.def.id);
        const ib = order.indexOf(b.def.id);
        return (ia < 0 ? Number.MAX_SAFE_INTEGER : ia) - (ib < 0 ? Number.MAX_SAFE_INTEGER : ib);
      });
    }
    this.tray.restore(stagedItems, this.runtime.tray?.scroll ?? 0);
  }

  private buildChores(): void {
    for (const def of this.level.chores) {
      const cv = new ChoreView(this, def, (chore) => this.onChoreDone(chore.id));
      this.chores.set(def.id, cv);
      if (this.cleaned.has(def.id)) cv.setDoneImmediately();
    }
  }

  private buildBox(): void {
    this.box = new BoxView(this, this.level.box.x, this.level.box.y);
    this.box.setRemaining(this.countBox());
    this.box.setTapHandler((pointer) => this.popFromBox(pointer));
  }

  private buildHud(): void {
    this.hud = new HUD(this, this.level, {
      onBack: () => this.openPause(),
      onHint: () => this.requestHint(),
      onSettle: () => void this.settle(),
    });
    this.hud.setHints(this.budget.remaining);
    this.hud.setStars(evaluate(this.level, this.progress()).stars);
  }

  private buildPet(): void {
    this.pet = new PetView(this, this.level.pet.x, this.level.pet.y, {
      chatter: save.data.settings.chatter,
    });
  }

  private buildTutorial(): void {
    this.tutorial = new TutorialRunner(this.level.tutorial, this.runtime.tutorialStep);
    if (this.level.tutorial.length === 0) return;
    if (save.data.tutorialDone) this.tutorial.skip();
    this.renderTutorial();
  }

  // ---------- 状态 ----------

  private progress() {
    return { placed: this.placed, cleaned: this.cleaned };
  }

  private countBox(): number {
    let n = 0;
    for (const item of this.items.values()) if (item.state === 'box') n += 1;
    return n;
  }

  private anchorKey(pos: { x: number; y: number }): string {
    return `${Math.round(pos.x)}:${Math.round(pos.y)}`;
  }

  /** 落点是否完整落在房间里，且不压到曾小咪的活动区 */
  private isAnchorInside(def: ItemDef, a: { x: number; y: number }): boolean {
    const halfW = def.w / 2;
    const halfH = def.h / 2;
    if (a.x - halfW < ROOM.x - 6 || a.x + halfW > ROOM.x + ROOM.w + 6) return false;
    if (a.y - halfH < ROOM.y - 6 || a.y + halfH > ROOM.y + ROOM.h + 6) return false;
    const hitPet =
      a.x + halfW > PET_ZONE.x &&
      a.x - halfW < PET_ZONE.x + PET_ZONE.w &&
      a.y + halfH > PET_ZONE.y &&
      a.y - halfH < PET_ZONE.y + PET_ZONE.h;
    return !hitPet;
  }

  /** 已被占用的落点（按坐标），value 是占用它的物品 id */
  private occupiedKeys(exceptId?: string): Map<string, string> {
    const map = new Map<string, string>();
    for (const [id, idx] of this.slots) {
      if (id === exceptId) continue;
      const def = this.itemDefs.get(id);
      const a = def?.anchors[idx];
      if (def && a) map.set(this.anchorKey(a), id);
    }
    return map;
  }

  /**
   * 容量 + 尺寸 + 遮挡 + 死局检查。
   * 摆下之后，每一件还没归位的物品都必须仍有一个可用的空落点，
   * 否则就是死局，直接拒绝这次摆放（不扣星、不惩罚）。
   */
  private wouldDeadlock(occupied: Map<string, string>, placingId: string): boolean {
    for (const def of this.level.items) {
      if (def.id === placingId) continue;
      if (this.placed.has(def.id)) continue;
      const alive = def.anchors.some(
        (a) => !occupied.has(this.anchorKey(a)) && this.isAnchorInside(def, a),
      );
      if (!alive) return true;
    }
    return false;
  }

  private canPlace(item: ItemView, anchorIndex: number): boolean {
    const a = item.def.anchors[anchorIndex];
    if (!a) return false;
    if (!this.isAnchorInside(item.def, a)) return false;
    const occupied = this.occupiedKeys(item.def.id);
    if (occupied.has(this.anchorKey(a))) return false;
    occupied.set(this.anchorKey(a), item.def.id);
    return !this.wouldDeadlock(occupied, item.def.id);
  }

  private onPickup(item: ItemView): void {
    this.pet?.setDragSuppressed(true);
    this.pickupSnapshot = {
      id: item.def.id,
      state: item.state,
      x: item.x,
      y: item.y,
      anchorIndex: this.slots.get(item.def.id) ?? 0,
    };
    if (this.tray.has(item)) this.tray.beginDrag(item);
    if (item.state === 'placed') {
      this.placed.delete(item.def.id);
      this.slots.delete(item.def.id);
      item.state = 'staged';
      this.refreshProgressOnly();
    }
    audio.sfx('pick');
  }

  /** 轻点 / 取消拖拽：回到拿起之前的样子，不算操作失误 */
  private restorePickup(): void {
    const snap = this.pickupSnapshot;
    this.pickupSnapshot = null;
    if (!snap) return;
    if (this.dragging) return;
    const item = this.items.get(snap.id);
    if (!item) return;
    if (snap.state === 'placed') {
      const idx = item.def.anchors[snap.anchorIndex] ? snap.anchorIndex : 0;
      const a = item.def.anchors[idx];
      item.applyState('placed', a.x, a.y, idx);
      this.placed.add(item.def.id);
      this.slots.set(item.def.id, idx);
      this.refreshProgressOnly();
    } else {
      this.tray.endDrag(item, true);
    }
  }

  private onDrop(item: ItemView, anchorIndex: number | null, fromX: number, fromY: number): void {
    const snap = this.pickupSnapshot;
    const fromPlaced = snap?.id === item.def.id && snap.state === 'placed';

    if (anchorIndex === -1) {
      // 轻点：不算移动，回到拿起前的位置（已归位的不该被扔进暂存位）
      this.restorePickup();
      return;
    }

    if (anchorIndex === null) {
      if (this.isOverBox(item.x, item.y)) {
        audio.sfx('reject');
        this.pickupSnapshot = null;
        this.returnToBox(item);
        return;
      }
      audio.sfx('reject');
      if (fromPlaced) {
        // 放到不合法的地方：原样放回原位，不扣星、不失败
        this.restorePickup();
        return;
      }
      this.pickupSnapshot = null;
      if (item.state === 'staged') this.moveToStaging(item);
      else this.tweenBack(item, fromX, fromY);
      return;
    }

    this.pickupSnapshot = null;
    this.tray.remove(item);
    const anchor = item.def.anchors[anchorIndex];
    item.applyState('placed', anchor.x, anchor.y, anchorIndex);
    this.placed.add(item.def.id);
    this.slots.set(item.def.id, anchorIndex);
    this.tweens.add({
      targets: item,
      x: anchor.x,
      y: anchor.y,
      duration: 130,
      ease: 'Back.easeOut',
    });
    audio.sfx('snap');
    audio.sfxForShape(item.def.shape);
    this.tutorial?.handle({ type: 'place', id: item.def.id });
    this.renderTutorial();
    this.onProgressChanged();
  }

  private tweenBack(item: ItemView, fromX: number, fromY: number): void {
    this.tweens.add({ targets: item, x: fromX, y: fromY, duration: 180, ease: 'Sine.easeOut' });
  }

  private moveToStaging(item: ItemView): void {
    this.tray.add(item);
    this.persist();
  }

  private isOverBox(x: number, y: number): boolean {
    return Math.abs(x - this.level.box.x) < 110 && Math.abs(y - this.level.box.y) < 90;
  }

  private returnToBox(item: ItemView): void {
    this.tray.remove(item);
    item.applyState('box', this.level.box.x, this.level.box.y);
    item.setVisible(false);
    this.box.setRemaining(this.countBox());
    this.persist();
  }

  private popFromBox(_pointer: Phaser.Input.Pointer): void {
    if (this.settling || this.gamePaused) return;
    const next = [...this.items.values()].find((i) => i.state === 'box');
    if (!next) {
      audio.sfx('reject');
      toast(this, '箱子已经空啦～', 700);
      return;
    }
    // 取出的物品飞进托盘末尾；托盘负责排列与自动滚入可见区
    next.applyState('staged', this.level.box.x, this.level.box.y - 40);
    next.setDepth(1200);
    next.fadeIn();
    this.tray.add(next);
    this.box.setRemaining(this.countBox());
    this.box.bump();
    audio.sfx('take');
    audio.sfx('openBox');
    this.pet?.spawnHearts(1);
    this.tutorial?.handle({ type: 'unbox' });
    this.renderTutorial();
    this.persist();
  }

  private onChoreDone(choreId: string): void {
    if (this.cleaned.has(choreId)) return;
    this.cleaned.add(choreId);
    audio.sfx('clean');
    this.pet?.spawnHearts(1);
    this.tutorial?.handle({ type: 'clean', id: choreId });
    this.renderTutorial();
    this.onProgressChanged();
  }

  // ---------- 进度 / 存档 ----------

  private refreshProgressOnly(): void {
    const ev = evaluate(this.level, this.progress());
    this.hud.setProgress(`已归位 ${ev.placedAll}/${ev.totalAll}`);
    this.hud.setSettleEnabled(ev.stars >= 1);
  }

  private refreshAll(): void {
    const ev = evaluate(this.level, this.progress());
    this.hud.setProgress(`已归位 ${ev.placedAll}/${ev.totalAll}`);
    this.hud.setStars(ev.stars);
    this.hud.setHints(this.budget.remaining);
    this.hud.setSettleEnabled(ev.stars >= 1);
    this.lastStars = ev.stars;
    this.room.applyWarmth(ev.placedAll / Math.max(1, ev.totalAll));
    this.coreAnnounced = ev.coreDone;
  }

  private onProgressChanged(): void {
    const ev = evaluate(this.level, this.progress());
    this.hud.setProgress(`已归位 ${ev.placedAll}/${ev.totalAll}`);
    this.hud.setSettleEnabled(ev.stars >= 1);
    this.room.applyWarmth(ev.placedAll / Math.max(1, ev.totalAll));

    if (ev.stars > this.lastStars) {
      this.lastStars = ev.stars;
      this.hud.setStars(ev.stars);
      audio.sfx('star');
      this.pet?.spawnHearts(ev.stars + 1);
      if (ev.stars === 3) toast(this, '三星达成！这个房间被整理得刚刚好～', 720, 2200);
      else if (ev.stars === 1) toast(this, '核心目标完成！可以结算，也可以继续整理冲三星', 720, 2400);
    }

    if (!this.coreAnnounced && ev.coreDone) {
      this.coreAnnounced = true;
      this.pet?.say('核心任务完成啦，要不要继续收拾得更漂亮一点？');
    }
    this.persist();
  }

  private persist(): void {
    if (this.settling) return;
    const order = this.tray?.order ?? [];
    const staged = [...this.items.values()]
      .filter((i) => i.state === 'staged')
      .sort((a, b) => {
        const ia = order.indexOf(a.def.id);
        const ib = order.indexOf(b.def.id);
        return (ia < 0 ? Number.MAX_SAFE_INTEGER : ia) - (ib < 0 ? Number.MAX_SAFE_INTEGER : ib);
      })
      .map((i) => ({ id: i.def.id, x: Math.round(i.x), y: Math.round(i.y) }));
    save.updateActive({
      placed: [...this.placed],
      cleaned: [...this.cleaned],
      staged,
      tray: { order: staged.map((s) => s.id), scroll: this.tray?.scrollX ?? 0 },
      slots: Object.fromEntries(this.slots),
      hintsUsed: this.budget?.used ?? this.runtime.hintsUsed,
      tutorialStep: this.tutorial?.index ?? this.runtime.tutorialStep,
      elapsedMs: this.elapsedMs,
      mistakes: this.mistakes,
    });
  }

  // ---------- 提示 ----------

  private clearHintFx(): void {
    for (const fx of this.hintFx) fx.destroy();
    this.hintFx = [];
  }

  private requestHint(): void {
    if (this.settling || this.gamePaused) return;
    if (this.dragging) return;
    const target = pickHintTarget(this.level, this.progress());
    const result = this.budget.request(this.time.now, target);

    if (result.status === 'cooldown') return;
    if (result.status === 'exhausted') {
      toast(this, '本关 3 次提示都用完了，重开整关才会重置哦～', 700, 2000);
      return;
    }
    if (result.status === 'empty') {
      toast(this, '现在没有需要提示的目标，先随便整理一下试试～', 700, 2000);
      return;
    }

    // 真正展示后才扣次数，并立即持久化
    save.markHintUsed();
    audio.sfx('hint');
    this.hud.setHints(this.budget.remaining);
    const t = result.target!;
    this.pet.hintNow(t.hint);
    this.clearHintFx();

    if (result.step === 1) {
      toast(this, t.hint, 700, 2600);
    } else if (result.step === 2) {
      this.showZoneHighlight(t.id, t.kind);
      toast(this, `看看这里：${t.name} 的落点还空着`, 700, 2200);
    } else {
      this.showTrajectory(t.id, t.kind);
      toast(this, `小咪示范一下：把「${t.name}」拖到亮起来的位置`, 700, 2600);
    }
    this.persist();
  }

  private showZoneHighlight(id: string, kind: 'item' | 'chore'): void {
    if (kind === 'chore') {
      this.chores.get(id)?.highlight();
      return;
    }
    const item = this.items.get(id);
    if (!item) return;
    item.pulseHint();
    for (const a of item.def.anchors) {
      const ring = this.add.graphics().setDepth(2400);
      ring.lineStyle(4, C.ok, 0.9);
      ring.strokeCircle(a.x, a.y, Math.max(30, Math.min(item.def.w, item.def.h) * 0.55));
      ring.lineStyle(2, C.white, 0.9);
      ring.strokeCircle(a.x, a.y, Math.max(30, Math.min(item.def.w, item.def.h) * 0.55) + 6);
      this.hintFx.push(ring);
      this.tweens.add({
        targets: ring,
        alpha: { from: 1, to: 0.12 },
        duration: 520,
        yoyo: true,
        repeat: 4,
        onComplete: () => ring.destroy(),
      });
    }
  }

  private showTrajectory(id: string, kind: 'item' | 'chore'): void {
    if (kind === 'chore') {
      this.showZoneHighlight(id, kind);
      return;
    }
    const item = this.items.get(id);
    if (!item) return;
    const anchor = item.def.anchors[item.state === 'placed' ? item.anchorIndex : 0] ?? item.def.anchors[0];
    const start = { x: item.x, y: item.y };
    this.showZoneHighlight(id, 'item');

    const ghost = this.add.image(start.x, start.y, item.img.texture.key);
    ghost.setDisplaySize(item.def.w + 16, item.def.h + 16);
    ghost.setAlpha(0.55).setDepth(2800);
    this.hintFx.push(ghost);

    const curve = new Phaser.Curves.QuadraticBezier(
      new Phaser.Math.Vector2(start.x, start.y),
      new Phaser.Math.Vector2((start.x + anchor.x) / 2 + 40, Math.min(start.y, anchor.y) - 90),
      new Phaser.Math.Vector2(anchor.x, anchor.y),
    );
    const follower = { t: 0 };
    const point = new Phaser.Math.Vector2();
    this.tweens.add({
      targets: follower,
      t: 1,
      duration: 900,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        curve.getPoint(follower.t, point);
        ghost.setPosition(point.x, point.y);
      },
      onComplete: () => {
        this.tweens.add({
          targets: ghost,
          alpha: 0,
          duration: 320,
          onComplete: () => ghost.destroy(),
        });
      },
    });
  }

  // ---------- 教程 ----------

  private renderTutorial(): void {
    this.tutorialLayer?.destroy(true);
    this.tutorialLayer = undefined;
    const step = this.tutorial?.current;
    if (!step || this.settling) return;

    const layer = this.add.container(0, 0).setDepth(7200);
    const panel = roundedPanel(this, 30, 214, 660, 108, C.paper, 22, 7201);
    layer.add(panel);

    const text = this.add
      .text(52, 238, step.text, {
        fontFamily: FONT_FAMILY,
        fontSize: '17px',
        color: `#${C.ink.toString(16)}`,
        wordWrap: { width: 520 },
      })
      .setOrigin(0, 0)
      .setDepth(7202);
    layer.add(text);

    const skip = new UIButton(this, {
      x: 606,
      y: 268,
      width: 108,
      height: 46,
      label: '跳过',
      fontSize: 15,
      color: C.creamDeep,
      depth: 7203,
      onClick: () => {
        this.tutorial.skip();
        save.setTutorialDone(true);
        this.renderTutorial();
        this.persist();
      },
    });
    layer.add(skip);

    // 目标高亮
    const hl = step.highlight;
    if (hl?.kind === 'box') {
      const ring = this.add.graphics().setDepth(2400);
      ring.lineStyle(4, C.ok, 0.85);
      ring.strokeRoundedRect(this.level.box.x - 100, this.level.box.y - 76, 200, 152, 14);
      layer.add(ring);
      this.tweens.add({ targets: ring, alpha: { from: 1, to: 0.2 }, duration: 600, yoyo: true, repeat: -1 });
    } else if (hl?.kind === 'item' && hl.id) {
      this.items.get(hl.id)?.pulseHint();
    } else if (hl?.kind === 'chore' && hl.id) {
      this.chores.get(hl.id)?.highlight();
    }

    this.tutorialLayer = layer;
  }

  // ---------- 暂停 ----------

  private openPause(): void {
    if (this.gamePaused || this.settling) return;
    this.gamePaused = true;
    this.drag.cancel();
    this.persist();

    const layer = this.add.container(0, 0).setDepth(8600);
    const blocker = this.add.rectangle(360, 640, 720, 1280, C.shadow, 0.5).setInteractive();
    layer.add(blocker);
    const panel = roundedPanel(this, 130, 350, 460, 560, C.paper, 30, 8601);
    layer.add(panel);
    const title = this.add
      .text(360, 416, '暂停一下', {
        fontFamily: FONT_FAMILY,
        fontSize: '30px',
        color: `#${C.ink.toString(16)}`,
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(8602);
    layer.add(title);
    const info = this.add
      .text(360, 462, `${this.level.name} · 用时 ${formatDuration(this.elapsedMs)}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '15px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5)
      .setDepth(8602);
    layer.add(info);

    const close = () => {
      this.gamePaused = false;
      layer.destroy(true);
      this.pauseLayer = undefined;
    };

    const btn = (
      y: number,
      label: string,
      color: number,
      onClick: () => void,
      textColor: number = C.ink,
    ) => {
      const b = new UIButton(this, {
        x: 360,
        y,
        width: 320,
        height: 74,
        label,
        color,
        textColor,
        fontSize: 22,
        depth: 8603,
        onClick,
      });
      layer.add(b);
    };

    btn(556, '继续游戏', C.mintDeep, () => { close(); }, C.white);
    btn(646, '重开整关', C.taro, () => {
      void confirmDialog(this, {
        title: '重开整关？',
        text: '提示次数会恢复为 3 次，本关当前进度会清空。',
        confirmLabel: '重开',
        danger: true,
      }).then((ok) => {
        if (!ok) return;
        save.beginChallenge(this.level.id, this.level.index, true);
        this.scene.restart({ levelId: this.level.id, restart: true });
      });
    });
    btn(736, '返回首页', C.creamDeep, () => {
      void confirmDialog(this, {
        title: '返回首页？',
        text: '当前进度会保存，下次可以从首页「继续整理」进入。',
        confirmLabel: '返回',
      }).then((ok) => {
        if (!ok) return;
        this.persist();
        this.scene.start('Home');
      });
    });
    btn(826, '声音设置', C.creamDeep, () => {
      this.scene.launch('Settings', { from: 'Game', overlay: true });
      this.scene.pause();
      this.pauseLayer = layer;
    });

    this.pauseLayer = layer;
  }

  private onHidden(): void {
    this.drag?.cancel();
    this.persist();
    audio.suspend();
  }

  private onVisible(): void {
    audio.resume();
  }

  private onShutdown(): void {
    this.game.events.off(Phaser.Core.Events.HIDDEN, this.onHidden, this);
    this.game.events.off(Phaser.Core.Events.VISIBLE, this.onVisible, this);
    this.drag?.destroy();
    this.hud?.destroy();
    this.pet?.destroy();
    this.room?.destroy();
    this.pauseLayer?.destroy(true);
    this.tutorialLayer?.destroy(true);
    this.clearHintFx();
    this.releaseStaleRoomArt();
  }

  /** 只保留当前关的房间背景与物品纹理，其余释放（背景单张约 8MB 显存） */
  private releaseStaleRoomArt(): void {
    const levelId = this.level.id;
    const keepRoom = ART_KEYS.room(levelId);
    const keepItemPrefix = `item_${levelId}_`;
    const keepDirtPrefix = `dirt_${levelId}_`;
    for (const key of this.textures.getTextureKeys()) {
      if (key.startsWith('room_') && key !== keepRoom) this.textures.remove(key);
      if (key.startsWith('item_') && !key.startsWith(keepItemPrefix)) this.textures.remove(key);
      if (key.startsWith('dirt_') && !key.startsWith(keepDirtPrefix)) this.textures.remove(key);
    }
  }

  // ---------- 结算 ----------

  private async settle(): Promise<void> {
    if (this.settling) return;
    const ev = evaluate(this.level, this.progress());
    if (ev.stars < 1) {
      toast(this, '核心目标还没完成，先把必要的物品归位吧～', 700, 2200);
      return;
    }
    const ok = await confirmDialog(this, {
      title: `结算 · ★${ev.stars}`,
      text: `用时 ${formatDuration(this.elapsedMs)}\n结算后本次挑战结束，提示次数不会恢复。\n也可以继续整理，冲击三星。`,
      confirmLabel: '完成结算',
      cancelLabel: '继续整理',
    });
    if (!ok) return;

    this.settling = true;
    this.drag.setEnabled(false);
    if (this.tutorial?.active) {
      this.tutorial.skip();
      save.setTutorialDone(true);
    }
    const prevBest = save.getRecord(this.level.id).best;
    save.finishChallenge(this.level.id, this.level.index, ev.stars);
    this.hud.setSettleEnabled(false);

    audio.sfx('star');
    audio.sfx('levelDone');
    if (this.level.id === '05') this.pet.restInBed();
    else this.pet.cheer();

    const photo = await this.captureSnapshot(ev.stars);

    this.time.delayedCall(520, () => {
      this.scene.start('Result', {
        levelId: this.level.id,
        stars: ev.stars,
        elapsedMs: this.elapsedMs,
        hintsUsed: this.budget.used,
        mistakes: this.mistakes,
        placedAll: ev.placedAll,
        totalAll: ev.totalAll,
        isNewBest: ev.stars > prevBest,
        hasPhoto: !!photo,
      });
    });
  }

  private async captureSnapshot(stars: number): Promise<string | null> {
    const dataUrl = await new Promise<string | null>((resolve) => {
      let settled = false;
      const done = (value: string | null) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      try {
        this.game.renderer.snapshotArea(
          ROOM.x,
          ROOM.y,
          ROOM.w,
          ROOM.h,
          (image: HTMLImageElement | Phaser.Display.Color) => {
            try {
              if (!(image instanceof HTMLImageElement)) return done(null);
              const canvas = document.createElement('canvas');
              canvas.width = ROOM.w;
              canvas.height = ROOM.h;
              const ctx = canvas.getContext('2d');
              if (!ctx) return done(null);
              ctx.drawImage(image, 0, 0, ROOM.w, ROOM.h);
              done(canvas.toDataURL('image/jpeg', 0.72));
            } catch {
              done(null);
            }
          },
          'image/jpeg',
          0.8,
        );
      } catch {
        done(null);
      }
      this.time.delayedCall(1500, () => done(null));
    });

    if (!dataUrl) return null;
    try {
      const entry = await album.add({
        levelId: this.level.id,
        levelName: this.level.name,
        stars,
        dataUrl,
        width: ROOM.w,
        height: ROOM.h,
      });
      const list = await album.list();
      save.setAlbumCount(list.length);
      if (!entry) return null;
      return dataUrl;
    } catch {
      return null;
    }
  }

  // ---------- 主循环 ----------

  update(time: number, delta: number): void {
    if (this.gamePaused || this.settling) return;
    this.elapsedMs += delta;
    this.pet?.updatePet(time, this.dragging);

    if (
      !this.dragging &&
      time - this.idleTipAt > 26_000 &&
      this.pet &&
      this.pet.brain.canSpeak(time)
    ) {
      this.idleTipAt = time;
      const ev = evaluate(this.level, this.progress());
      if (ev.remaining.length > 0) {
        this.pet.say(this.tipLine(ev));
      }
    }
  }

  private tipLine(ev: StarEvaluation): string {
    const next = ev.remaining[0];
    if (!next) return '都整理好啦，点右下角结算吧～';
    if (next.tier === 'core') return `还有「${next.name}」没归位，点我或提示看看～`;
    return '基础整理完成啦，要不要再收拾得漂亮一点？';
  }
}
