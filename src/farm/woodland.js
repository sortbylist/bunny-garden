export const woodlandSpecies = [
  {
    id: 'cicada', kind: 'animal', habitat: 'woodland', name: '蝉', price: 5,
    description: '蝉小时候生活在地下，长成后常停在树上。透过树根旁的土层，可以看看它的幼年形态。',
    stages: [
      { id: 'cicada-nymph', detailArt: 'cicada-nymph-detail', name: '地下若虫', soil: 17, size: .84, idle: 'dig', care: 0, area: 2, x: 28, y: 66, description: '若虫在树根附近吸取汁液，粗壮的前足像小铲子，可以用来挖土。' },
      { id: 'cicada-adult', detailArt: 'cicada-adult-detail', name: '成蝉', size: .87, idle: 'quiver', care: 3, area: 2, x: 52, y: 44, growth: 'climb', growthDuration: 5000, description: '若虫爬上树干蜕皮，成蝉有一对显眼的大眼睛和透明的翅，雄蝉能鸣叫。' },
    ],
  },
];
