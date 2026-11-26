import { seriesRewards } from './reward-series.js';
import { rewardSticker } from './reward-sticker.js';
import { worldAnimals } from './reward-world-animals.js';
import { worldEquipment } from './reward-world-equipment.js';
import { worldMonsters } from './reward-world-monsters.js';
import { patch, path, rect } from './reward-world-shapes.js';

const subjects = new Map(seriesRewards.map(reward => [reward.art, reward]));
const decorations = {
  grass: `<g class="world-lid">${path('M28 43h12v-8h36v8h16v13H28z', '#b6cc92') +
    path('M53 38V26h-8v-7h10v10h7v-8h10v7h-9v10', 'none', '#83a278')}</g>` +
    path('M28 52h64v35H28z', '#c6a389') + patch('M30 54h21v9h-8v10H30zm34 14h14v10H64z', '#e0b699') +
    path('M28 51h64v9H79v8H66v-8H54v-6H42v6H28z', '#a1bc85'),
  chest: path('M25 55h71v32H25z', '#cf9e82') + patch('M29 70h63v13H29z', '#b98878') +
    `<g class="world-lid">${path('M25 56V42l9-11h53l9 11v14z', '#deb090') +
      path('M26 45h70m-59-13v13m46-13v13', 'none', '#a77972')}</g>` +
    rect(53, 50, 14, 15, '#ecd19a'),
};
const sparks = '<path class="world-spark" d="M25 38h-6m2 7-5 3m82-21h6m-3-6v12" stroke="#a288b2"/>';
const trail = '<path class="world-trail" d="M79 27h12v-8h13m-4 20h10v-8" stroke="#d2b58b"/>';
const sweep = '<path class="world-sweep" d="M13 54Q58 80 107 51Q73 84 36 74L46 70Q25 66 13 54Z" fill="#e4d2a1" stroke="none"/>';
const smash = `<g class="world-mace-impact">${path('M67 107h41m-33-5-6-5m33 5 7-6', 'none', '#b99b81')}</g>`;
const sparkleMotions = new Set(['puff', 'blink']);
const toolMotions = new Set(['swing', 'thrust', 'return', 'draw', 'mine']);

export function worldRewardArt(art, className) {
  const reward = subjects.get(art);
  const id = art.slice(6);
  if (!reward && !Object.hasOwn(decorations, id)) return '';
  const drawing = reward?.shape ? worldEquipment(reward) : worldAnimals[id] || worldMonsters[id] || decorations[id];
  if (!drawing) return '';
  const motion = reward?.motion;
  const showTrail = toolMotions.has(motion) && !(motion === 'draw' && reward.shape);
  const accent = motion === 'sweep' ? sweep : motion === 'smash' ? smash
    : sparkleMotions.has(motion) ? sparks : showTrail ? trail : '';
  return rewardSticker(`<g class="world-figure" data-subject="${id}">${drawing}</g>${accent}`, `world-art ${className}`);
}
