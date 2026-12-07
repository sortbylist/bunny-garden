export const flowerFieldSpecies = [
  {
    id: 'sunflower', kind: 'plant', habitat: 'flower-field', name: '向日葵', price: 1,
    description: '向日葵的大花盘里有许多小花。随着花盘成熟，可以看到排列紧密的葵花籽。',
    stages: [
      { id: 'sunflower-seedling', detailArt: 'sunflower-seedling-detail', name: '幼苗', idle: 'sway', grounded: true, size: .72, care: 0, area: 1, x: 26, y: 62, description: '幼苗先伸出两片圆圆的子叶，随后长出有尖端的真叶。' },
      { id: 'sunflower-bud', detailArt: 'sunflower-bud-detail', name: '花苞', idle: 'sway', grounded: true, size: .88, care: 2, area: 1, x: 26, y: 62, growth: 'sprout', description: '茎越长越高，顶端出现一个被绿色苞片裹住的花苞。' },
      { id: 'sunflower-bloom', detailArt: 'sunflower-bloom-detail', name: '开花', idle: 'sway', grounded: true, care: 1, area: 1, x: 26, y: 62, growth: 'bloom', description: '黄花盘打开了。外围的黄花像花瓣，中间挤着许多小花。' },
      { id: 'sunflower-seeds', detailArt: 'sunflower-seeds-detail', name: '结籽', idle: 'sway', grounded: true, care: 2, area: 1, x: 26, y: 62, growth: 'ripen', description: '花盘渐渐垂下，里面可以看到一圈圈排得很紧的葵花籽。' },
    ],
  },
  {
    id: 'peanut', kind: 'plant', habitat: 'flower-field', name: '花生', price: 7,
    description: '花生在地上开黄色的小花，却在地下长出花生荚。看看地面上下，找一找它是怎么做到的。',
    stages: [
      { id: 'peanut-seedling', detailArt: 'peanut-seedling-detail', name: '幼苗', soil: 60, care: 0, area: 2, x: 40, y: 65, description: '幼苗长出嫩叶，椭圆形的小叶成对排列，细根在土里伸长。' },
      { id: 'peanut-bloom', detailArt: 'peanut-bloom-detail', name: '开花', soil: 60, care: 2, area: 2, x: 40, y: 65, growth: 'bloom', description: '靠近枝条底部的叶间开出小黄花。花朵和叶子都在地面上。' },
      { id: 'peanut-peg', detailArt: 'peanut-peg-detail', name: '果针入土', soil: 52, care: 2, area: 2, x: 40, y: 65, growth: 'peg', description: '花谢后，细长的果针伸向地面，把尖端的小小子房送进土里。' },
      { id: 'peanut-pods', detailArt: 'peanut-pods-detail', name: '地下结荚', soil: 51, care: 2, area: 2, x: 40, y: 65, growth: 'pods', description: '果针末端在地下膨大，长成有纹路的花生荚，里面包着花生种子。' },
    ],
  },
  {
    id: 'lime-swallowtail', kind: 'animal', habitat: 'flower-field', name: '柑橘凤蝶', price: 6,
    description: '柑橘凤蝶的幼虫常吃柑橘类植物的叶子。成蝶展开翅膀时，可以看见黑底上的一块块黄斑。',
    stages: [
      { id: 'swallowtail-caterpillar', detailArt: 'swallowtail-caterpillar-detail', name: '幼虫', idle: 'sway', size: .88, care: 0, area: 2, x: 82, y: 31, description: '幼虫趴在柑橘叶上取食。长大些的幼虫常呈绿色，身上有深色的纹带。' },
      { id: 'swallowtail-chrysalis', detailArt: 'swallowtail-chrysalis-detail', name: '蛹', size: .92, care: 4, area: 2, x: 85, y: 31, growth: 'pupate', growthDuration: 3600, description: '幼虫化成蛹，用细丝固定在枝条上。蛹会停留片刻，随后羽化。' },
      { id: 'swallowtail-adult', detailArt: 'swallowtail-adult-detail', name: '成蝶', idle: 'flutter', size: .94, care: 0, automaticAfter: 4000, area: 2, x: 61, y: 42, growth: 'emerge', growthDuration: 4000, description: '成蝶从蛹壳中出来，翅膀逐渐展开。翅上的黄斑和黑色底纹很醒目。' },
    ],
  },
];
