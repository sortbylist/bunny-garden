const animals = [
  ['chicken', '鸡', 'bird'], ['pig', '猪', 'graze'], ['sheep', '绵羊', 'graze'], ['cow', '牛', 'graze'],
  ['rabbit', '兔子', 'hop'], ['cat', '猫', 'pounce'], ['wolf', '狼', 'pounce'], ['fox', '狐狸', 'pounce'],
  ['horse', '马', 'trot'], ['donkey', '驴', 'trot'], ['mule', '骡', 'trot'], ['camel', '骆驼', 'trot'],
  ['llama', '羊驼', 'trot'], ['trader-llama', '行商羊驼', 'trot'], ['panda', '熊猫', 'roll'], ['bee', '蜜蜂', 'fly'],
  ['parrot', '鹦鹉', 'bird'], ['ocelot', '豹猫', 'pounce'], ['polar-bear', '北极熊', 'graze'], ['goat', '山羊', 'hop'],
  ['armadillo', '犰狳', 'roll'], ['bat', '蝙蝠', 'fly'], ['mooshroom', '哞菇', 'graze'], ['sniffer', '嗅探兽', 'graze'],
  ['turtle', '海龟', 'swim'], ['dolphin', '海豚', 'leap'], ['axolotl', '美西螈', 'swim'], ['frog', '青蛙', 'hop'],
  ['tadpole', '蝌蚪', 'swim'], ['cod', '鳕鱼', 'swim'], ['salmon', '鲑鱼', 'swim'], ['tropical-fish', '热带鱼', 'swim'],
  ['pufferfish', '河豚', 'puff'], ['squid', '鱿鱼', 'swim'], ['glow-squid', '发光鱿鱼', 'swim'], ['nautilus', '鹦鹉螺', 'leap'],
  ['strider', '炽足兽', 'trot'], ['happy-ghast', '快乐恶魂', 'fly'], ['allay', '悦灵', 'fly'], ['iron-golem', '铁傀儡', 'golem-strike'],
  ['snow-golem', '雪傀儡', 'throw'], ['copper-golem', '铜傀儡', 'sort'], ['villager', '村民', 'nod'], ['trader', '流浪商人', 'nod'],
];
const monsters = [
  ['slime', '史莱姆', 'squash'], ['creeper', '苦力怕', 'fuse'], ['enderman', '末影人', 'blink'], ['zombie', '僵尸', 'trot'],
  ['skeleton', '骷髅', 'shoot'], ['spider', '蜘蛛', 'pounce'], ['ender-dragon', '末影龙', 'dragon-flight'], ['witch', '女巫', 'drink'],
  ['husk', '尸壳', 'trot'], ['drowned', '溺尸', 'swim'], ['zombie-villager', '僵尸村民', 'trot'], ['stray', '流浪者', 'shoot'],
  ['bogged', '沼骸', 'draw'], ['parched', '焦骸', 'draw'], ['phantom', '幻翼', 'leap'], ['silverfish', '蠹虫', 'pounce'],
  ['endermite', '末影螨', 'pounce'], ['guardian', '守卫者', 'swim'], ['elder-guardian', '远古守卫者', 'swim'],
  ['pillager', '掠夺者', 'draw'], ['vindicator', '卫道士', 'swing'], ['evoker', '唤魔者', 'throw'], ['vex', '恼鬼', 'fly'],
  ['ravager', '劫掠兽', 'trot'], ['blaze', '烈焰人', 'flame-orbit'], ['ghast', '恶魂', 'throw'], ['magma-cube', '岩浆怪', 'squash'],
  ['piglin', '猪灵', 'trot'], ['piglin-brute', '猪灵蛮兵', 'swing'], ['zombified-piglin', '僵尸猪灵', 'trot'],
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

export const rewardSeries = {
  animals: { name: '动物与伙伴', rule: '每完成一次小节达标练习，获得下一件。已学小节也能复习，同一小节每天计一次。' },
  monsters: { name: '怪物与亡灵', rule: '每完成一个有效练习日，获得下一件。练习日可以分开累计。' },
  weapons: { name: '武器', rule: '每累计答对 5 道符合条件的题，获得下一件。' },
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
