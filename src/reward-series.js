const animals = [
  ['chicken', '鸡', 'bird'], ['pig', '猪', 'tail-wag'], ['sheep', '绵羊', 'graze'], ['cow', '牛', 'tail-wag'],
  ['rabbit', '兔子', 'hop'], ['cat', '猫', 'tail-wag'], ['wolf', '狼', 'pounce'], ['fox', '狐狸', 'pounce'],
  ['horse', '马', 'trot'], ['donkey', '驴', 'trot'], ['mule', '骡', 'trot'], ['camel', '骆驼', 'trot'],
  ['llama', '羊驼', 'trot'], ['trader-llama', '行商羊驼', 'trot'], ['panda', '熊猫', 'roll'], ['bee', '蜜蜂', 'fly'],
  ['parrot', '鹦鹉', 'bird'], ['ocelot', '豹猫', 'pounce'], ['polar-bear', '北极熊', 'graze'], ['goat', '山羊', 'hop'],
  ['armadillo', '犰狳', 'roll'], ['bat', '蝙蝠', 'fly'], ['mooshroom', '哞菇', 'graze'], ['sniffer', '嗅探兽', 'graze'],
  ['turtle', '海龟', 'swim'], ['dolphin', '海豚', 'leap'], ['axolotl', '美西螈', 'swim'], ['frog', '青蛙', 'hop'],
  ['tadpole', '蝌蚪', 'swim'], ['cod', '鳕鱼', 'swim'], ['salmon', '鲑鱼', 'swim'], ['tropical-fish', '热带鱼', 'swim'],
  ['pufferfish', '河豚', 'puff'], ['squid', '鱿鱼', 'swim'], ['glow-squid', '发光鱿鱼', 'swim'], ['nautilus', '鹦鹉螺', 'leap'],
  ['strider', '炽足兽', 'trot'], ['happy-ghast', '快乐恶魂', 'fly'], ['allay', '悦灵', 'fly'], ['iron-golem', '铁傀儡', 'golem-strike'],
  ['snow-golem', '雪傀儡', 'throw'], ['copper-golem', '铜傀儡', 'golem-strike'], ['villager', '村民', 'nod'], ['trader', '流浪商人', 'nod'],
];
const monsters = [
  ['slime', '史莱姆', 'squash'], ['creeper', '苦力怕', 'fuse'], ['enderman', '末影人', 'blink'], ['zombie', '僵尸', 'trot'],
  ['skeleton', '骷髅', 'shoot'], ['spider', '蜘蛛', 'pounce'], ['ender-dragon', '末影龙', 'dragon-flight'], ['witch', '女巫', 'drink'],
  ['husk', '尸壳', 'trot'], ['drowned', '溺尸', 'trident-throw'], ['zombie-villager', '僵尸村民', 'trot'], ['stray', '流浪者', 'shoot'],
  ['bogged', '沼骸', 'draw'], ['parched', '焦骸', 'draw'], ['phantom', '幻翼', 'leap'], ['silverfish', '蠹虫', 'pounce'],
  ['endermite', '末影螨', 'pounce'], ['guardian', '守卫者', 'swim'], ['elder-guardian', '远古守卫者', 'swim'],
  ['pillager', '掠夺者', 'draw'], ['vindicator', '卫道士', 'axe-swing'], ['evoker', '唤魔者', 'throw'], ['vex', '恼鬼', 'fly'],
  ['ravager', '劫掠兽', 'trot'], ['blaze', '烈焰人', 'flame-orbit'], ['ghast', '恶魂', 'fireball'], ['magma-cube', '岩浆怪', 'squash'],
  ['piglin', '猪灵', 'trot'], ['piglin-brute', '猪灵蛮兵', 'axe-swing'], ['zombified-piglin', '僵尸猪灵', 'trot'],
  ['hoglin', '疣猪兽', 'pounce'], ['zoglin', '僵尸疣猪兽', 'pounce'], ['wither-skeleton', '凋灵骷髅', 'swing'],
  ['shulker', '潜影贝', 'shell'], ['breeze', '旋风人', 'wind-shot'], ['creaking', '嗞嘎', 'trot'], ['sulfur-cube', '硫方怪', 'squash'],
  ['skeleton-horse', '骷髅马', 'trot'], ['zombie-horse', '僵尸马', 'trot'], ['camel-husk', '骆驼尸壳', 'trot'],
  ['zombie-nautilus', '僵尸鹦鹉螺', 'swim'], ['warden', '监守者', 'sonic'], ['wither', '凋灵', 'fly'],
  ['cave-spider', '洞穴蜘蛛', 'pounce'], ['giant', '巨人', 'trot'], ['illusioner', '幻术师', 'blink'],
];
const weapons = [
  'wood-sword', 'bow', 'stone-sword', 'wood-spear', 'wood-axe', 'copper-sword', 'crossbow', 'iron-sword',
  'stone-spear', 'stone-axe', 'gold-sword', 'trident', 'diamond-sword', 'copper-spear', 'copper-axe', 'mace',
  'iron-spear', 'iron-axe', 'gold-spear', 'gold-axe', 'diamond-spear', 'diamond-axe',
  'netherite-sword', 'netherite-spear', 'netherite-axe', 'diamond-pickaxe',
];
const materials = { wood: '木', stone: '石', copper: '铜', iron: '铁', gold: '金', diamond: '钻石', netherite: '下界合金' };
const equipment = { sword: '剑', spear: '矛', axe: '斧', bow: '弓', crossbow: '弩', trident: '三叉戟', mace: '重锤', pickaxe: '镐' };
const weaponActions = { sword: 'sweep', spear: 'thrust', bow: 'draw', crossbow: 'draw', trident: 'return', mace: 'smash', pickaxe: 'mine' };

export const weaponQuestionsPerReward = 10;
export const dailySeriesRewardLimit = 5;
export const effectivePracticeAnswers = 5;
export const pairsPerMatchQuestion = 4;
export const effectivePracticeRule = `完成一轮且实际作答至少 ${effectivePracticeAnswers} 题，系统自动结算。答错也算作答，跳过不算。`;

export const rewardSeries = {
  animals: {
    name: '动物与伙伴',
    rule: `每完成一次小节达标练习，获得下一件。每天最多发 ${dailySeriesRewardLimit} 件。`,
    paragraphs: [
      '一轮普通练习中，本小节至少有 5 道不同的题，首次答对率达到 80%，结算时获得下一件。题库不足 5 道时按全部题目计算，所需答对题数向上取整。',
      '跳过、看答案和当轮重试都不算首次答对。可以直接参加练习。综合练习按小节分别判定。',
      `按本机日期计算，同一小节每天计一次，每天最多发 ${dailySeriesRewardLimit} 件。达到上限后的达标次数不会结转。`,
    ],
  },
  monsters: {
    name: '怪物与亡灵',
    rule: '每天第一次完成有效练习时，获得下一件。',
    paragraphs: [
      effectivePracticeRule,
      '每天第一次完成有效练习时，同时获得下一件怪物与亡灵和 3 颗成长星。按本机日期计算，同一天跨学科只计一次，练习日可以间隔。',
    ],
  },
  weapons: {
    name: '武器',
    rule: `每累计答对 ${weaponQuestionsPerReward} 道符合条件的题，获得下一件。每天最多发 ${dailySeriesRewardLimit} 件。`,
    paragraphs: [
      `三科一起累计。最近 90 天内已答对过的同一道题不重复计入。重试答对可以计入，答错或跳过不计入。累计满 ${weaponQuestionsPerReward} 道时立即发下一件。`,
      `按本机日期计算，每天最多发 ${dailySeriesRewardLimit} 件。未满 ${weaponQuestionsPerReward} 道的进度可以跨天累计。达到当天上限后，多答对的题不会计入武器进度。`,
    ],
  },
};

const creature = (series, [key, name, motion]) => ({
  id: `world-${key}`, type: series === 'animals' ? 'decoration' : 'sticker', series, name, motion,
  art: `world-${key}`, description: '方块世界收藏',
});

export const seriesRewards = [
  ...animals.map(item => creature('animals', item)),
  ...monsters.map(item => creature('monsters', item)),
  ...weapons.map(key => {
    const [first, second] = key.split('-');
    const shape = second || first;
    return {
      id: `world-${key}`, type: 'sticker', series: 'weapons', art: `world-${key}`, shape, material: second ? first : '',
      name: `${second ? materials[first] : ''}${equipment[shape]}`, motion: weaponActions[shape] || 'swing',
      description: '方块世界展示架收藏',
    };
  }),
];
