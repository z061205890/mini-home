import { C } from '../core/constants.ts';
import { defineLevel } from './define.ts';

/** 05 小咪的家 · 奶油橘宠物房 · 18 项 · 通关后小咪进猫窝休息 */
export default defineLevel({
  id: '05',
  index: 5,
  name: '小咪的家',
  subtitle: '奶油橘宠物房 · 小窝布置',
  previewColor: C.orange,
  theme: { wall: 0xfbe8d6, floor: 0xe6c39c, accent: 0xe0a878, rug: 0xf7dfc9 },
  fixtures: [
    { name: '猫窝（占位）', kind: 'bed', x: 120, y: 700, w: 230, h: 180 },
    { name: '猫爬架（占位）', kind: 'other', x: 470, y: 320, w: 190, h: 380 },
    { name: '置物架（占位）', kind: 'shelf', x: 60, y: 296, w: 320, h: 140 },
    { name: '软垫（占位）', kind: 'rug', x: 250, y: 870, w: 220, h: 90 },
  ],
  items: [
    ['catbed', '猫窝垫', 160, 110, 'core', 'soft', 0xf3d6bc, [[235, 780]], '猫窝垫铺进猫窝里，小咪才会躺。'],
    ['scratcher', '猫抓板', 140, 50, 'core', 'flat', 0xd8b48e, [[150, 645]], '猫抓板放平，小咪磨爪才不会抓沙发。'],
    ['foodbowl', '食碗', 70, 60, 'core', 'round', 0xe8b48c, [[120, 900]], '食碗放左边，吃饭要专心。'],
    ['waterbowl', '水碗', 70, 60, 'core', 'round', 0x9fc8dd, [[220, 900]], '水碗离食碗远一点，喝水更干净。'],
    ['yarn', '毛线球', 60, 60, 'core', 'round', 0xe8a0b4, [[330, 885]], '毛线球放在软垫边上，滚起来才好玩。'],
    ['teaser', '逗猫棒', 40, 120, 'main', 'tall', 0xd8b0c8, [[430, 860]], '逗猫棒靠在墙边，收好别绊脚。'],
    ['blanket', '小毯子', 140, 90, 'main', 'soft', 0xf0dcc0, [[300, 760]], '小毯子叠在猫窝旁边，冷了能盖。'],
    ['storage', '收纳箱', 120, 90, 'main', 'box', 0xd9bfa0, [[430, 700]], '猫粮罐头收进箱子，房间才不乱。'],
    ['fish', '玩具鱼', 90, 50, 'extra', 'soft', 0xa8c6d8, [[350, 640]], '小鱼玩具放猫爬架下面，随手就能扑。'],
    ['catnip', '猫薄荷', 60, 100, 'extra', 'tall', 0x9dc4a8, [[280, 545]], '猫薄荷收在架子上，别让小咪全扒下来。'],
    ['mat', '小垫子', 120, 70, 'extra', 'flat', 0xe8d4bc, [[400, 780]], '垫子铺在猫窝前，出来脚不凉。'],
    ['bell', '小铃铛', 50, 50, 'extra', 'round', 0xf2d18c, [[180, 545]], '小铃铛挂在架子边，声音轻轻的。'],
    ['comb', '猫梳', 90, 30, 'extra', 'flat', 0xc8b0d8, [[380, 545]], '猫梳放在架子层板上，梳毛方便拿。'],
    ['litter', '猫砂盆', 130, 90, 'extra', 'box', 0xdcd4c8, [[95, 760]], '猫砂盆放角落，离饭盆远一点。'],
    ['chew', '磨牙棒', 80, 30, 'extra', 'flat', 0xd8c0a8, [[450, 545]], '磨牙棒收进收纳盒旁边。'],
    ['pillow', '小枕头', 90, 70, 'extra', 'soft', 0xf7e2d0, [[330, 700]], '小枕头放进猫窝，睡起来更舒服。'],
    ['cushion', '猫窝边垫', 90, 70, 'extra', 'soft', 0xf0d8c4, [[210, 730]], '边垫垫在猫窝前沿，刚好一层。'],
  ],
  chores: [
    ['fur', '地毯上的猫毛', 'stain', 'main', 300, 930, 46, '猫毛用梳子或手来回擦掉就行。'],
  ],
  pet: { x: 620, y: 908 },
  box: { x: 150, y: 1120 },
});
