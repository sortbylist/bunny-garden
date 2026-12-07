import { publicAsset } from '../public-asset.js';

export const frogPoseArt = publicAsset('/farm/frog-hop.webp');
const frameWidth = 320;
const frameHeight = 256;
const sheetWidth = 960;
const frames = [
  { name: 'crouch', left: -43, top: -61, scale: 1.42 },
  { name: 'flight', left: -9, top: 3, scale: 1.22 },
];

export function frogPoses(source = frogPoseArt) {
  return `<svg class="farm-sprite farm-pose farm-frog-pose" viewBox="0 0 355 278" aria-hidden="true">
    ${frames.map(({ name, left, top, scale }, index) =>
      `<svg class="farm-frog-frame" data-pose="${name}" x="${left}" y="${top}" width="${frameWidth * scale}" height="${frameHeight * scale}" viewBox="${index * frameWidth} 0 ${frameWidth} ${frameHeight}">
        <image${source ? ` href="${source}"` : ''} width="${sheetWidth}" height="${frameHeight}"/>
      </svg>`,
    ).join('')}</svg>`;
}
