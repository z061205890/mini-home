/**
 * 暂存托盘的纯排版计算。
 *
 * 放在独立模块里，是为了让「物品不重叠、新物品滚进可见区、命中开关」
 * 这些规则能在不启动 Phaser 的情况下被单元测试覆盖。
 */

export const TRAY_PAD = 12;
export const TRAY_GAP = 12;

export interface TrayItemSize {
  w: number;
  h: number;
}

export interface TrayMetrics {
  /** 所有物品首尾相接的总宽度（不含两侧留白） */
  contentWidth: number;
  /** 可滚动的最大距离；为 0 表示一屏放得下 */
  maxScroll: number;
  /** scroll = 0 时，每个物品中心相对托盘左边缘的 x */
  offsets: number[];
  /** 每个物品在托盘里的等比缩放 */
  scales: number[];
}

/** 高物品等比缩小到托盘高度以内，最多保持原尺寸 */
export function trayScale(itemH: number, trayH: number): number {
  return Math.min(1, (trayH - 4) / Math.max(1, itemH));
}

/** 物品在托盘里占的横向宽度（含左右各 5px 呼吸位） */
export function trayItemWidth(itemW: number, itemH: number, trayH: number): number {
  return itemW * trayScale(itemH, trayH) + 10;
}

/**
 * 测量托盘：返回总宽、最大滚动量、每件物品的中心偏移。
 * 内容比窗口窄时整体居中。
 */
export function measureTray(
  sizes: readonly TrayItemSize[],
  trayW: number,
  trayH: number,
): TrayMetrics {
  const widths = sizes.map((s) => trayItemWidth(s.w, s.h, trayH));
  const scales = sizes.map((s) => trayScale(s.h, trayH));
  if (widths.length === 0) {
    return { contentWidth: 0, maxScroll: 0, offsets: [], scales: [] };
  }
  const contentWidth =
    widths.reduce((sum, w) => sum + w, 0) + TRAY_GAP * (widths.length - 1);
  const start = Math.max(TRAY_PAD, (trayW - contentWidth) / 2);
  const offsets: number[] = [];
  let cursor = start;
  for (const w of widths) {
    offsets.push(cursor + w / 2);
    cursor += w + TRAY_GAP;
  }
  return {
    contentWidth,
    maxScroll: Math.max(0, contentWidth + TRAY_PAD * 2 - trayW),
    offsets,
    scales,
  };
}

/**
 * 让某件物品完整出现在窗口里需要的 scroll 值。
 * 已经可见时原样返回，避免滚动量被重复累加。
 */
export function scrollToReveal(
  center: number,
  halfWidth: number,
  scroll: number,
  trayW: number,
): number {
  const left = TRAY_PAD;
  const right = trayW - TRAY_PAD;
  const current = center - scroll;
  if (current + halfWidth > right) return scroll + (current + halfWidth - right);
  if (current - halfWidth < left) return scroll - (left - (current - halfWidth));
  return scroll;
}

/**
 * 物品是否与托盘窗口有交集。
 * 用中心相对托盘左边缘的 x 判断，窗口范围是 [0, trayW]。
 */
export function isTrayVisible(
  center: number,
  halfWidth: number,
  trayW: number,
): boolean {
  return center + halfWidth > 0 && center - halfWidth < trayW;
}
