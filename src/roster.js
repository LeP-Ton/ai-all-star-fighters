'use strict';

// face 记录原画中双眼中心的百分比位置，选人卡和对战头像共用。
const fighters = [
  {
    id: 'gpt', signature: 'duet0', usage: '直线快弹', name: 'GPT', title: '星穹龙姬', type: '均衡型', emblem: 'star',
    color: '#b789ff', glow: '#6734d2', face: [60, 29], scale: 1,
    speed: 380, power: 1, melee: 1, skill: '星核脉冲', spell: 'orb', ultimate: '万象 · 星河裁决',
    nova: { speed:44, radius:178, gap:5, push:28, lift:12, hits:[50,50,50,50,140], tip:'五段高速星轨，远近皆宜' },
    tip: '直线星核飞行速度快。用轻击推开对手，再接星核追击。'
  },
  {
    id: 'claude', signature: 'duet0', usage: '预判落点', name: 'Claude', title: '绯焰贤者', type: '强攻型', emblem: 'sun',
    color: '#ff9a4b', glow: '#e83728', face: [46, 27], scale: 1,
    speed: 340, power: 1.016, melee: 1, skill: '炽焰刻印', spell: 'pillar', ultimate: '终章 · 焚天之书',
    nova: { speed:34, radius:184, gap:10, push:22, lift:16, hits:[75,84,129], tip:'三次重燃，末段挑空' },
    tip: '在对方脚下标记一座火柱。看准对方落地或出招的时机施放。'
  },
  {
    id: 'gemini', signature: 'duet1', usage: '双弹压制', name: 'Gemini', title: '双星幻猫', type: '连击型', emblem: 'twins',
    color: '#e29aff', glow: '#7747f3', face: [65, 28], scale: 1,
    speed: 430, power: 0.96, melee: 1.09, skill: '双子流光', spell: 'twin', ultimate: '双星 · 幻夜交响',
    nova: { speed:43, radius:153, gap:4, push:18, lift:8, hits:[41,49,41,49,41,102], tip:'双星交替，六段连击' },
    tip: '连续放出两颗速度不同的光弹。跟在光弹身后接近对手。'
  },
  {
    id: 'grok', signature: 'duet1', usage: '近身突袭', name: 'Grok', title: '暗夜蔷薇', type: '突进型', emblem: 'bat',
    color: '#ff608e', glow: '#bd164b', face: [43, 28], scale: 1,
    speed: 400, power: 1.03, melee: 1, skill: '夜翼突袭', spell: 'dash', ultimate: '血月 · 永夜盛宴',
    nova: { speed:49, radius:132, gap:6, push:31, lift:6, hits:[69,79,136], tip:'三段急袭，将对手推向墙角' },
    tip: '高速突进并在近身时发动打击，起手能短暂躲避攻击。'
  },
  {
    id: 'deepseek', signature: 'duet2', usage: '远距击退', name: 'DeepSeek', title: '深海鲸歌', type: '远程型', emblem: 'wave',
    color: '#5cceff', glow: '#245bea', face: [63, 31], scale: 1,
    speed: 355, power: 1.02, melee: 1.015, skill: '鲸落潮汐', spell: 'wave', ultimate: '溟渊 · 苍蓝鲸落',
    nova: { speed:36, radius:197, gap:7, push:42, lift:8, hits:[59,59,62,126], tip:'四重巨浪，远距击退' },
    tip: '宽阔的浪潮沿地面推进，击退距离远。小心对手跳过浪潮。'
  },
  {
    id: 'glm', signature: 'duet2', usage: '结界反击', name: 'GLM', title: '墨影灵猫', type: '反击型', emblem: 'book',
    color: '#e6c5ff', glow: '#8234b5', face: [42, 32], scale: 1,
    speed: 385, power: 1.03, melee: 1, skill: '墨影反咒', spell: 'counter', ultimate: '秘典 · 黑曜禁域',
    nova: { speed:39, radius:164, gap:7, push:24, lift:9, hits:[53,55,62,121], tip:'四重封印，末段延长硬直' },
    tip: '张开短暂的反击结界，拦截攻击并回敬冲击。未受到攻击时放出小型墨弹。'
  },
  {
    id: 'qwen', signature: 'duet3', usage: '飞扇折返', name: 'Qwen', title: '流风扇姬', type: '牵制型', emblem: 'fan',
    color: '#91bdff', glow: '#3a52cd', face: [70, 28], scale: 1,
    speed: 380, power: 0.97, melee: 1, skill: '回风流扇', spell: 'fan', ultimate: '天问 · 千风归一',
    nova: { speed:43, radius:160, gap:9, push:21, lift:10, hits:[82,86,125], tip:'三道风刃分时掠过' },
    tip: '飞扇在中距离折返，来回均可命中。把对方留在折返点附近。'
  },
  {
    id: 'kimi', signature: 'duet3', usage: '对空挑起', name: 'Kimi', title: '月华织梦', type: '浮空型', emblem: 'moon',
    color: '#ceb7ff', glow: '#7e57e5', face: [33, 28], scale: 1,
    speed: 365, power: 1.002, melee: 1.03, skill: '弦月升华', spell: 'moon', ultimate: '长夜 · 月蚀梦境',
    nova: { speed:38, radius:175, gap:5, push:20, lift:20, hits:[48,52,55,50,108], tip:'月环五连，向上抛飞' },
    tip: '月牙向斜上方升起，能把近处的对手挑向空中，也可以用来迎击跳跃。'
  },
  {
    id: 'wenxin', signature: 'duet4', usage: '布阵定身', name: '文心一言', title: '青岚墨客', type: '控场型', emblem: 'feather',
    color: '#56f1d8', glow: '#0099a2', face: [69, 33], scale: 1,
    speed: 360, power: 0.985, melee: 1, skill: '落笔生花', spell: 'trap', ultimate: '千卷 · 山河入画',
    nova: { speed:40, radius:151, gap:10, push:15, lift:5, hits:[78,80,128], tip:'三段墨印，末段定身' },
    tip: '在身前留下一枚持续生效的墨印。引诱对方靠近，命中后能长时间定身。'
  },
  {
    id: 'seed', signature: 'duet4', usage: '三发连射', name: 'SEED', title: '霓光音律', type: '速攻型', emblem: 'bolt',
    color: '#48f2ff', glow: '#6452f3', face: [48, 32], scale: 1,
    speed: 450, power: 0.958, melee: 1.13, skill: '超频节拍', spell: 'burst', ultimate: '超载 · 极光派对',
    nova: { speed:48, radius:151, gap:3, push:21, lift:7, hits:[36,38,36,38,36,38,100], tip:'七拍速射，短间隔压制' },
    tip: '迅速发射三枚音符，单发伤害较低，适合压制和衔接连击。'
  }
];
const stages = [
  { id: 'sky', name: '星穹圣殿', particle: '#b3daff' },
  { id: 'garden', name: '樱落天阁', particle: '#ffb4db' },
  { id: 'city', name: '霓虹之巅', particle: '#71faff' }
];
const difficulties = ['简单', '普通', '困难'];
const modes = ['人机对战', '双人对战', '训练模式'];

if (typeof module !== 'undefined') module.exports = { fighters, stages };
