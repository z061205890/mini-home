/**
 * 全局常量与布局基准
 * 逻辑画布固定 720×1280（手机竖屏优先），Scale.FIT 适配不同屏幕。
 */

export const GAME_WIDTH = 720;
export const GAME_HEIGHT = 1280;

/** 房间可视区域（逻辑坐标） */
export const ROOM = { x: 20, y: 248, w: 680, h: 732 };

/** 曾小咪安全区：所有物品落点必须避开，保证宠物不遮挡交互 */
export const PET_ZONE = { x: 540, y: 838, w: 160, h: 142 };
export const PET_HOME = { x: 620, y: 910 };

/** 底部纸箱/操作栏 */
export const DOCK = { x: 20, y: 992, w: 680, h: 268 };
export const BOX_HOME = { x: 150, y: 1120 };

/** 拖拽吸附容差（逻辑像素） */
export const SNAP_TOLERANCE = 56;

/** 每关免费提示次数 */
export const HINT_LIMIT = 3;
/** 快速连点防重复扣减间隔（毫秒） */
export const HINT_DEBOUNCE_MS = 750;

export const FONT_FAMILY =
  '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", "Hiragino Sans GB", sans-serif';

export const SAVE_KEY = 'minihome.save';
export const SAVE_VERSION = 2;

/** 调色板：奶油白 / 暖木 / 柔粉 / 薄荷 / 香芋紫 */
export const C = {
  cream: 0xfdf6ef,
  creamDeep: 0xf7e9db,
  paper: 0xfffaf5,
  wood: 0xd3a274,
  woodDeep: 0xa9784f,
  woodLight: 0xe8c8a4,
  pink: 0xf8ccd9,
  pinkDeep: 0xe89ab6,
  pinkSoft: 0xfde3ea,
  mint: 0xaddcc6,
  mintDeep: 0x7fbfa5,
  taro: 0xd2bce9,
  taroDeep: 0xa98bcb,
  taroSoft: 0xece1f7,
  sky: 0xa9d3f2,
  skyDeep: 0x7fb4dd,
  orange: 0xf6c9a0,
  ink: 0x6b5a52,
  inkSoft: 0xa08d80,
  inkLight: 0xc4b4a8,
  white: 0xffffff,
  star: 0xffc94d,
  starOff: 0xe6dcd2,
  danger: 0xe58c86,
  ok: 0x7fc8a9,
  shadow: 0x2a1d16,
  night: 0x4a3f6b,
} as const;

/** 占位资源统一标识色：一眼区分「调试占位」与正式美术 */
export const PLACEHOLDER_FLAG = '调试占位';

/** 是否显示占位物名称标签（接入正式美术后关闭） */
export const SHOW_PLACEHOLDER_LABELS = true;

/** 存档相关 */
export const ALBUM_MAX = 60;
export const IDLE_SLEEP_MS = 65_000;
export const BUBBLE_COOLDOWN_MS = 12_000;
