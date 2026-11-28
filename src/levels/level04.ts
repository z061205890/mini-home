import { C } from '../core/constants.ts';
import { defineLevel } from './define.ts';

/** 04 早餐厨房 · 薄荷绿厨房 · 16 项 */
export default defineLevel({
  id: '04',
  index: 4,
  name: '早餐厨房',
  subtitle: '薄荷绿厨房 · 餐具与食物',
  previewColor: C.mint,
  theme: { wall: 0xdff0e6, floor: 0xe4c9a4, accent: C.mintDeep, rug: 0xd6ece0 },
  fixtures: [
    { name: '橱柜（占位）', kind: 'cabinet', x: 50, y: 512, w: 430, h: 160 },
    { name: '冰箱（占位）', kind: 'other', x: 505, y: 380, w: 150, h: 300 },
    { name: '餐桌（占位）', kind: 'table', x: 160, y: 720, w: 320, h: 160 },
    { name: '搁架（占位）', kind: 'shelf', x: 60, y: 296, w: 300, h: 130 },
  ],
  items: [
    ['plate', '餐盘', 110, 40, 'core', 'flat', 0xf7f2e8, [[250, 745]], '餐盘摆在桌子中间，早餐就有样子了。'],
    ['cup', '杯子', 60, 70, 'core', 'round', 0xf3c9b6, [[360, 745]], '杯子放桌角，抬手就能拿到。'],
    ['cutlery', '刀叉', 90, 30, 'main', 'flat', 0xc3c8cc, [[195, 745]], '刀叉放盘子左边，摆整齐一点。'],
    ['toaster', '面包机', 120, 100, 'main', 'box', 0xe8d6bd, [[145, 505]], '面包机放在台面上，插电方便。'],
    ['toast', '吐司', 70, 60, 'extra', 'soft', 0xe8c48c, [[250, 690]], '吐司先放到盘子里，别掉地上啦。'],
    ['basket', '果篮', 120, 90, 'main', 'box', 0xd7b184, [[455, 505]], '果篮放台面右边，拿水果顺手。'],
    ['apple', '苹果', 56, 56, 'extra', 'round', 0xe89292, [[430, 565]], '苹果放进果篮旁边，圆圆的不会滚太远。'],
    ['milk', '牛奶', 60, 110, 'main', 'tall', 0xf7f4ee, [[505, 730]], '牛奶放桌上，早餐要喝的。'],
    ['spice1', '调料瓶', 50, 90, 'main', 'tall', 0xd8b48c, [[350, 505]], '调料瓶排整齐，做饭时一眼找到。'],
    ['spice2', '盐罐', 50, 80, 'extra', 'tall', 0xf0ece4, [[80, 505]], '盐罐放台面最左边，不挡手。'],
    ['spatula', '锅铲', 40, 110, 'extra', 'tall', 0xb8bcc4, [[420, 620]], '锅铲挂起来，台面就清爽了。'],
    ['cloth', '抹布', 90, 60, 'main', 'flat', 0xa9c8bd, [[300, 640]], '抹布叠好放台面角落。'],
    ['sponge', '洗碗海绵', 60, 50, 'extra', 'round', 0xf2d98c, [[160, 640]], '海绵放在水槽边，随时能擦。'],
    ['board', '砧板', 120, 80, 'main', 'flat', 0xd7b48e, [[280, 790]], '砧板立着靠墙放，别平放积水。'],
  ],
  chores: [
    ['oil', '台面油渍', 'stain', 'main', 385, 870, 48, '油渍用抹布来回擦几下就掉了。'],
    ['wet', '湿垃圾', 'trash', 'core', 475, 905, 34, '湿垃圾先收进垃圾袋，厨房才不招小虫。'],
  ],
  pet: { x: 620, y: 908 },
  box: { x: 150, y: 1120 },
});
