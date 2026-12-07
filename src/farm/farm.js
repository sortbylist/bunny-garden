import { flowerFieldSpecies } from './flower-field.js';
import { woodlandSpecies } from './woodland.js';

export const farmHabitats = [
  { id: 'pond', name: '池塘与岸边', cover: 'pond-cover', scene: 'pond', areas: ['浅水', '水草', '岸边'] },
  { id: 'flower-field', name: '花田与菜地', cover: 'flower-field-cover', scene: 'flower-field-scene-wide', areas: ['草地', '花田', '菜地'] },
  { id: 'woodland', name: '林地', cover: 'woodland-cover', scene: 'woodland-scene-wide', areas: ['林缘', '林间小径', '树根与树干'] },
];

export const farmSpecies = [
  {
    id: 'black-spotted-frog', kind: 'animal', habitat: 'pond', name: '黑斑蛙', price: 2,
    description: '黑斑蛙喜欢池塘、水田和近水的草丛。背上有深色斑纹，小的时候住在水里。',
    stages: [
      { id: 'tadpole', detailArt: 'tadpole-detail', name: '蝌蚪', idle: 'tail', care: 0, area: 1, x: 96, y: 69, description: '蝌蚪在浅水里靠尾巴游动，常在水草附近活动。' },
      { id: 'young-frog', detailArt: 'young-frog-detail', name: '小青蛙', idle: 'hop', care: 6, area: 2, x: 37, y: 39, growthDuration: 5600, description: '小青蛙能在岸边蹲坐和跳跃。仔细看，它的背上有深色斑纹。' },
    ],
  },
  {
    id: 'lotus', kind: 'plant', habitat: 'pond', name: '荷花', price: 3,
    description: '荷花长在水里。圆叶、粉色花朵和带着一格格种子的莲蓬，都是这株植物的样子。',
    stages: [
      { id: 'lotus-leaves', detailArt: 'lotus-leaves-detail', name: '长叶', idle: 'sway', care: 0, area: 1, x: 55, y: 63, description: '荷叶圆圆的，有的浮在水面，有的由长长的叶柄托起来。' },
      { id: 'lotus-flower', detailArt: 'lotus-flower-detail', name: '开花', idle: 'sway', care: 2, area: 1, x: 55, y: 63, description: '一根长花梗把荷花托出水面，花瓣围着黄色的花心。' },
      { id: 'lotus-pod', detailArt: 'lotus-pod-detail', name: '莲蓬', idle: 'sway', care: 2, area: 1, x: 55, y: 63, description: '花瓣落后可以看到莲蓬。仔细找找，每个小孔里可以长出一颗种子。' },
    ],
  },
  {
    id: 'mallard', kind: 'animal', habitat: 'pond', name: '绿头鸭', price: 4,
    description: '绿头鸭有扁嘴和带蹼的脚，会在水面划行，也会到岸上休息。这里展示从小鸭长成成年雄鸭的路线。',
    stages: [
      { id: 'duckling', detailArt: 'duckling-detail', name: '绒毛小鸭', idle: 'float', care: 0, area: 2, x: 25, y: 62, description: '小鸭身上有黄褐色的绒毛，脚趾之间的蹼帮助它划水。' },
      { id: 'mallard', detailArt: 'mallard-detail', name: '成年绿头鸭', idle: 'step', care: 5, area: 2, x: 74, y: 65.7, growthDuration: 5600, description: '成年雄鸭有绿色的头、白色颈圈和橙色的脚，会在岸边用嘴整理羽毛。' },
    ],
  },
  ...flowerFieldSpecies,
  ...woodlandSpecies,
];

export const farmSpeciesById = new Map(farmSpecies.map(species => [species.id, species]));
export const farmHabitatById = new Map(farmHabitats.map(habitat => [habitat.id, habitat]));
export const emptyFarm = () => ({ spent: 0, adopted: {} });
export const farmCareLabel = species => species.kind === 'animal' ? '喂食' : '浇水';
export const farmCareCost = 1;
export const farmCareAnimationLead = 500;
export const farmGrowthDuration = stage => stage.growthDuration ?? 4400;
export const farmTotalCare = species => species.stages.reduce((total, stage) => total + stage.care, 0);
export const availableFarmStars = (stars, farm) => stars - (farm?.spent ?? 0);

export function farmGrowth(farm, species) {
  const adoption = farm?.adopted[species.id];
  const index = adoption ? species.stages.findIndex(stage => stage.id === adoption.stage) : 0;
  return { adoption, index, stage: species.stages[index], next: species.stages[index + 1], progress: adoption?.progress ?? 0 };
}

export function applyFarmAction(farm, stars, action, time = Date.now()) {
  if (action.type === 'reset') {
    if (!farmHabitatById.has(action.id)) return { error: '找不到这个栖息地。' };
    const entries = Object.entries(farm?.adopted ?? {});
    const adopted = entries.filter(([id]) => farmSpeciesById.get(id)?.habitat !== action.id);
    if (adopted.length === entries.length) return { error: '这里还没有领养的动植物。' };
    return { farm: { ...farm, adopted: Object.fromEntries(adopted) } };
  }
  const species = farmSpeciesById.get(action.id);
  if (!species) return { error: '图鉴里找不到这种生物。' };
  const { adoption, index, stage, next, progress } = farmGrowth(farm, species);
  if (action.type === 'advance') {
    if (!next?.automaticAfter || adoption?.readyAt !== action.readyAt || !(time >= adoption?.readyAt)) {
      return { error: '成长进度已更新。' };
    }
    return {
      farm: { ...farm, adopted: { ...farm.adopted, [species.id]: { stage: next.id, progress: 0 } } },
      transition: { species, from: stage, to: next },
    };
  }
  const isAdopting = action.type === 'adopt';
  if (isAdopting
    ? adoption
    : action.type !== 'care' || !adoption || !next?.care || stage.id !== action.stage) {
    return { error: isAdopting ? '你已经领养过它啦。' : '照料进度已更新。' };
  }
  const price = isAdopting ? species.price : farmCareCost;
  const remaining = availableFarmStars(stars, farm);
  if (price > remaining) return { error: `还差 ${price - remaining} 颗成长星。` };

  const advances = !isAdopting && progress + 1 >= next.care;
  const automaticAfter = advances ? species.stages[index + 2]?.automaticAfter : undefined;
  const record = { stage: advances ? next.id : stage.id, progress: isAdopting || advances ? 0 : progress + 1 };
  if (automaticAfter) {
    const animationTime = action.animate ? farmCareAnimationLead + farmGrowthDuration(next) : 0;
    record.readyAt = time + animationTime + automaticAfter;
  }
  return {
    starChange: -price,
    farm: {
      spent: (farm?.spent ?? 0) + price,
      spending: [...(farm?.spending ?? []), { type: action.type, speciesId: species.id, stars: price, time }],
      adopted: {
        ...farm?.adopted,
        [species.id]: record,
      },
    },
    transition: advances ? { species, from: stage, to: next } : null,
  };
}
