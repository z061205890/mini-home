import { C } from '../core/constants.ts';
import { defineLevel } from './define.ts';

/** 06 梦幻电竞角 · 柔紫电竞房 · 20 项 · 完成后点亮柔和灯带 */
export default defineLevel({
  id: '06',
  index: 6,
  name: '梦幻电竞角',
  subtitle: '柔紫电竞房 · 桌搭整理',
  previewColor: C.taro,
  theme: { wall: 0xe6ddf5, floor: 0xd6c2ab, accent: 0x9b7fd0, rug: 0xdcd0f0 },
  fixtures: [
    { name: '书桌（占位）', kind: 'desk', x: 60, y: 512, w: 430, h: 165 },
    { name: '置物架（占位）', kind: 'shelf', x: 60, y: 296, w: 300, h: 140 },
    { name: '电竞椅（占位）', kind: 'other', x: 300, y: 725, w: 180, h: 190 },
    { name: '灯带（占位）', kind: 'other', x: 60, y: 292, w: 540, h: 14 },
  ],
  items: [
    ['keyboard', '键盘', 200, 70, 'core', 'box', 0xc9c9d8, [[250, 505]], '键盘摆在桌子正中间，手放上去刚好。'],
    ['mouse', '鼠标', 60, 80, 'core', 'round', 0xb0a8c8, [[400, 505]], '鼠标放在键盘右边，手腕才不别扭。'],
    ['mousepad', '鼠标垫', 220, 60, 'core', 'flat', 0xb9a8d8, [[250, 560]], '鼠标垫铺在键盘下面，边角对齐。'],
    ['headset', '耳机', 100, 110, 'main', 'box', 0x9fa8c0, [[470, 505]], '耳机挂在桌边或者耳机架上。'],
    ['gamepad', '手柄', 110, 70, 'main', 'box', 0xa8b0c8, [[120, 505]], '手柄放在桌角，线别拉太长。'],
    ['console', '主机', 110, 180, 'main', 'box', 0x8f96a8, [[500, 730]], '主机放桌下，通风口别堵住。'],
    ['monitor', '显示器', 260, 170, 'main', 'box', 0x7f8ba0, [[250, 430]], '显示器摆正，玩游戏才不歪头。'],
    ['monitorlight', '屏幕挂灯', 200, 30, 'extra', 'flat', 0xf0e0b8, [[250, 340]], '挂灯卡在屏幕上沿，光往下打。'],
    ['figure', '手办', 70, 110, 'extra', 'tall', 0xe0b8c8, [[110, 380]], '手办摆在架子最上层，别挡住屏幕。'],
    ['decor', '桌面摆件', 80, 70, 'extra', 'soft', 0xf0c8a0, [[200, 380]], '小摆件放在架子中间，看着心情好。'],
    ['cup', '水杯', 60, 70, 'extra', 'round', 0xd8c8e8, [[330, 560]], '水杯放远离键盘的一侧，防打翻。'],
    ['snack', '零食袋', 80, 70, 'extra', 'soft', 0xf2d8a0, [[400, 620]], '零食收进抽屉，桌面才干净。'],
    ['cushion', '靠垫', 100, 80, 'extra', 'soft', 0xd8c0e0, [[150, 800]], '靠垫放在椅背上，坐久了不累。'],
    ['rug', '小地毯', 180, 80, 'extra', 'flat', 0xcfc0e8, [[300, 870]], '地毯铺在椅子下面，脚感更好。'],
    ['cable', '线材收纳盒', 100, 70, 'extra', 'box', 0xc8c0b0, [[430, 650]], '线材收进盒子，地上就不会绊脚。'],
    ['diffuser', '香薰', 60, 90, 'extra', 'tall', 0xe8d0b8, [[60, 650]], '香薰放角落，别靠近主机风口。'],
    ['poster', '海报', 90, 110, 'extra', 'flat', 0xe0c8d8, [[420, 380]], '海报贴在墙上，边角压平。'],
    ['wrist', '腕托', 160, 40, 'extra', 'flat', 0xd0c8b8, [[250, 610]], '腕托垫在键盘前面，打字更舒服。'],
  ],
  chores: [
    ['dust', '地上的灰', 'stain', 'main', 350, 930, 46, '地上有点灰，来回擦两下就好。'],
    ['box', '快递纸盒', 'trash', 'core', 455, 900, 34, '快递盒拆平收起来，走廊就宽了。'],
  ],
  pet: { x: 620, y: 908 },
  box: { x: 150, y: 1120 },
});
