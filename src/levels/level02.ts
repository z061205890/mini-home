import { C } from '../core/constants.ts';
import { defineLevel } from './define.ts';

/** 02 午后书桌 · 暖木学习角 · 12 项 */
export default defineLevel({
  id: '02',
  index: 2,
  name: '午后书桌',
  subtitle: '暖木学习角 · 文具归位',
  previewColor: C.woodLight,
  theme: { wall: 0xf7e6cf, floor: 0xd8ab7c, accent: C.woodDeep, rug: 0xf3dcc0 },
  fixtures: [
    { name: '书架（占位）', kind: 'shelf', x: 60, y: 296, w: 260, h: 150 },
    { name: '书桌（占位）', kind: 'desk', x: 90, y: 535, w: 470, h: 150 },
    { name: '椅子（占位）', kind: 'other', x: 300, y: 730, w: 150, h: 140 },
    { name: '地毯（占位）', kind: 'rug', x: 120, y: 880, w: 320, h: 90 },
  ],
  items: [
    ['calendar', '台历', 90, 70, 'core', 'flat', 0xf0b9a8, [[105, 500]], '台历放在桌子左边，一抬头就能看见今天。'],
    ['penholder', '笔筒', 70, 90, 'core', 'tall', 0x9fc3d8, [[185, 495]], '笔筒要站在桌面上，别让它躺着。'],
    ['cup', '水杯', 60, 70, 'core', 'round', 0xf7c6b8, [[255, 500]], '水杯放桌角更安全，不容易碰倒。'],
    ['notebook', '笔记本', 120, 90, 'core', 'flat', 0xf6e2a8, [[335, 495]], '笔记本摊在桌子中间正合适。'],
    ['laptop', '笔记本电脑', 180, 120, 'core', 'box', 0xbfc7cf, [[455, 490]], '电脑摆正一点，屏幕对着椅子。'],
    ['pen', '钢笔', 90, 24, 'main', 'flat', 0x8a7f76, [[300, 545]], '钢笔小小一支，放在本子边上吧。'],
    ['sticky', '便签纸', 70, 70, 'main', 'flat', 0xf7d98c, [[120, 390]], '便签贴在书架上，好找又不乱。'],
    ['book2', '参考书', 120, 50, 'main', 'flat', 0xa8c6b0, [[220, 380]], '参考书排进书架，书脊朝外才好看。'],
    ['headset', '耳机', 90, 90, 'main', 'box', 0xb9a8d8, [[390, 640]], '耳机挂在椅背附近，线就不会缠住。'],
    ['storage', '收纳盒', 120, 80, 'extra', 'box', 0xd8b48f, [[200, 800]], '收纳盒放到桌下，桌面立刻空出来。'],
  ],
  chores: [
    ['eraser', '橡皮屑', 'stain', 'main', 330, 700, 46, '桌上的橡皮屑擦一擦就干净了。'],
    ['paper', '废纸团', 'trash', 'core', 480, 900, 34, '废纸团先捡起来，别让它滚到床底。'],
  ],
  pet: { x: 620, y: 908 },
  box: { x: 150, y: 1120 },
  tutorial: [
    {
      id: 't1',
      text: '先用纸箱把文具取出来，柜子会越来越空～',
      highlight: { kind: 'box' },
      advance: 'unbox',
    },
    {
      id: 't2',
      text: '把笔筒拖到桌面上的落点，它会自己吸附。',
      highlight: { kind: 'item', id: 'penholder' },
      advance: 'place',
      requireId: 'penholder',
    },
    {
      id: 't3',
      text: '橡皮屑用鼠标或手指来回擦掉。',
      highlight: { kind: 'chore', id: 'eraser' },
      advance: 'clean',
      requireId: 'eraser',
    },
  ],
});
