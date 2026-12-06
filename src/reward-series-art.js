import { seriesRewards } from './reward-series.js';
import { rewardSticker } from './reward-sticker.js';
import { worldAnimals } from './reward-world-animals.js';
import { worldEquipment } from './reward-world-equipment.js';
import { worldMonsters } from './reward-world-monsters.js';
import { patch, path, rect } from './reward-world-shapes.js';

const subjects = new Map(seriesRewards.map(reward => [reward.art, reward]));
const decorations = {
  grass: path('M28 43h12v-8h36v8h16v13H28z', '#b6cc92') +
    path('M28 52h64v35H28z', '#c6a389') + patch('M30 54h21v9h-8v10H30zm34 14h14v10H64z', '#e0b699') +
    path('M28 51h64v9H79v8H66v-8H54v-6H42v6H28z', '#a1bc85') +
    `<g class="world-grass-blade" style="--root-x:48px;--sway-angle:26deg">
      ${path('M45 41v-8h-5v-7h6v5h5v10', '#92b17b', '#799671')}
    </g><g class="world-grass-blade" style="--root-x:57px;--sway-angle:35deg;--sway-delay:.17s">
      ${path('M54 41V28h-4V18h6v7h4v16', '#a6c584', '#799671')}
    </g><g class="world-grass-blade" style="--root-x:66px;--sway-angle:29deg;--sway-delay:.34s">
      ${path('M62 41V30h5v-8h7v6h-4v7h-3v6', '#95b77d', '#799671')}
    </g>`,
  chest: path('M25 56h71v32H25z', '#cf9e82') + patch('M29 72h63v12H29z', '#b98878') +
    path('M25 57l9-13h53l9 13z', '#be8a75') +
    path('M33 55l5-7h45l5 7z', '#6e4f53', '#8c6261') +
    `<g class="world-chest-lid">${path('M34 44h53l9 13v7H25v-7z', '#deb090') +
      path('M26 57h69m-57-12-5 11m50-11 5 11', 'none', '#a77972')}</g>` +
    rect(54, 59, 13, 13, '#ecd19a') + patch('M59 63h3v5h-3z', '#a77972'),
};
const sparks = '<path class="world-spark" d="M25 38h-6m2 7-5 3m82-21h6m-3-6v12" stroke="#a288b2"/>';
const trail = '<path class="world-trail" d="M79 27h12v-8h13m-4 20h10v-8" stroke="#d2b58b"/>';
const sweep = '<path class="world-sweep" d="M13 54Q58 80 107 51Q73 84 36 74L46 70Q25 66 13 54Z" fill="#e4d2a1" stroke="none"/>';
const smash = `<g class="world-mace-impact">${path('M67 107h41m-33-5-6-5m33 5 7-6', 'none', '#b99b81')}</g>`;
const sparkleMotions = new Set(['puff', 'blink']);
const toolMotions = new Set(['swing', 'thrust', 'draw', 'mine']);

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
