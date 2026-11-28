import { C } from '../core/constants.ts';
import { defineLevel } from './define.ts';

/** 03 好梦时光 · 香芋紫卧室 · 14 项 */
export default defineLevel({
  id: '03',
  index: 3,
  name: '好梦时光',
  subtitle: '香芋紫卧室 · 软装布置',
  previewColor: C.taro,
  theme: { wall: 0xeee2f8, floor: 0xe2c6a8, accent: C.taroDeep, rug: 0xe9dcf6 },
  fixtures: [
    { name: '床（占位）', kind: 'bed', x: 70, y: 440, w: 330, h: 280 },
    { name: '床头柜（占位）', kind: 'cabinet', x: 420, y: 555, w: 80, h: 105 },
    { name: '窗户（占位）', kind: 'window', x: 500, y: 296, w: 180, h: 190 },
    { name: '书架（占位）', kind: 'shelf', x: 60, y: 296, w: 240, h: 120 },
    { name: '地毯（占位）', kind: 'rug', x: 150, y: 745, w: 300, h: 110 },
  ],
  items: [
    ['pillow', '枕头', 150, 90, 'core', 'soft', 0xf3e6f7, [[175, 505]], '枕头放在床头，睡下去才舒服。'],
    ['pillowcase', '枕套', 110, 80, 'core', 'flat', 0xdcc6ee, [[300, 512]], '枕套铺在枕头旁边，配套最好看。'],
    ['plush', '玩偶熊', 110, 120, 'core', 'soft', 0xd8b08a, [[320, 748]], '小熊坐在地毯边上，也想陪着你呀。'],
    ['blanket', '毛毯', 170, 90, 'core', 'soft', 0xcbb6e6, [[200, 660]], '毛毯铺在床尾，随手一拉就暖。'],
    ['rug', '小地毯', 200, 120, 'main', 'flat', 0xf0dfea, [[300, 820]], '地毯铺在床前，下床就不冰脚了。'],
    ['diffuser', '香薰', 80, 110, 'main', 'tall', 0xe6d0b8, [[420, 780]], '香薰放在床边地面，睡前淡淡的一点就好。'],
    ['window', '窗边挂饰', 90, 110, 'main', 'flat', 0xf5d5e2, [[560, 430]], '挂饰挂在窗边，风一吹会轻轻响。'],
    ['book', '床头书', 100, 46, 'extra', 'flat', 0xb0c4de, [[470, 868]], '睡前书放在床边，翻两页就困啦。'],
    ['slippers', '拖鞋', 90, 50, 'extra', 'flat', 0xe8c6c0, [[430, 885]], '拖鞋摆在床边，方向朝里更好穿。'],
    ['basket', '收纳篮', 100, 80, 'extra', 'box', 0xd9c0a0, [[105, 880]], '收纳篮放床尾，睡衣丢进去就整齐了。'],
    ['lights', '星星灯', 120, 80, 'extra', 'flat', 0xffe1a8, [[250, 370]], '星星灯绕在书架上，光会变得很软。'],
    ['spray', '睡眠喷雾', 60, 110, 'extra', 'tall', 0xc7b9e0, [[500, 900]], '喷雾放在床边，睡前喷两下。'],
    ['bunny', '玩偶兔', 100, 110, 'extra', 'soft', 0xf0e2ea, [[220, 808]], '小兔子喜欢待在床尾，一抬头就看见。'],
    ['nightlight', '小夜灯', 70, 80, 'extra', 'round', 0xffd9a0, [[500, 470]], '夜灯放在窗台，起夜就不会黑。'],
  ],
  pet: { x: 620, y: 908 },
  box: { x: 150, y: 1120 },
});
