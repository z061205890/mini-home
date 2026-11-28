import { C } from '../core/constants.ts';
import { defineLevel } from './define.ts';

/** 01 初入小窝 · 奶油粉卧室 · 8 项 · 教学关 */
export default defineLevel({
  id: '01',
  index: 1,
  name: '初入小窝',
  subtitle: '奶油粉卧室 · 收纳第一课',
  previewColor: C.pink,
  theme: { wall: 0xfbe3e9, floor: 0xe9c39b, accent: C.pinkDeep, rug: 0xf8d9e3 },
  fixtures: [
    { name: '床（占位）', kind: 'bed', x: 80, y: 455, w: 320, h: 250 },
    { name: '床头柜（占位）', kind: 'cabinet', x: 400, y: 545, w: 80, h: 115 },
    { name: '窗户（占位）', kind: 'window', x: 470, y: 296, w: 180, h: 200 },
    { name: '地毯（占位）', kind: 'rug', x: 150, y: 730, w: 280, h: 120 },
  ],
  items: [
    ['pillow', '抱枕', 150, 90, 'core', 'soft', C.pinkDeep, [[165, 658]], '抱枕放在床尾软软的地方，看着就想躺～'],
    ['bear', '小熊', 110, 120, 'core', 'soft', 0xd9a679, [[215, 548]], '小熊想坐在床上，挨着枕头好不好嘛～'],
    ['lamp', '台灯', 76, 130, 'core', 'tall', 0xf2c88d, [[315, 420]], '台灯要放在床头柜上，晚上才亮得刚刚好。'],
    ['mug', '马克杯', 56, 56, 'main', 'round', 0xf6b7c6, [[470, 518]], '杯子放窗台上，喝口水看看窗外吧。'],
    ['book', '书本', 110, 46, 'main', 'flat', 0xb9cbe8, [[95, 808]], '书本先平放在地板边，一伸手就能拿。'],
    ['frame', '相框', 90, 100, 'extra', 'flat', 0xe7c7a0, [[150, 360]], '相框挂在床头上方，睁眼就能看见。'],
    ['plant', '盆栽', 100, 140, 'extra', 'tall', C.mintDeep, [[450, 848]], '小盆栽放在地毯边上，晒得到太阳。'],
  ],
  chores: [
    ['trash', '地上的纸团', 'trash', 'core', 115, 888, 34, '先把地上的纸团捡掉，房间马上就清爽了！'],
  ],
  pet: { x: 620, y: 908 },
  box: { x: 150, y: 1120 },
  tutorial: [
    {
      id: 't1',
      text: '先点一下纸箱，把里面的东西一件件取出来～',
      highlight: { kind: 'box' },
      advance: 'unbox',
    },
    {
      id: 't2',
      text: '按住抱枕，把它拖到床尾的落点上。',
      highlight: { kind: 'item', id: 'pillow' },
      advance: 'place',
      requireId: 'pillow',
    },
    {
      id: 't3',
      text: '地上的纸团点一下就干净啦，试试看。',
      highlight: { kind: 'chore', id: 'trash' },
      advance: 'clean',
      requireId: 'trash',
    },
  ],
});
