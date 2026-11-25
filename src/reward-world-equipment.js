import { patch, path } from './reward-world-shapes.js';

const materials = {
  wood: ['#c19c7e', '#e2c49b', '#a98576'],
  stone: ['#a5a3b1', '#c7c4cc', '#8f8c9a'],
  copper: ['#ce967d', '#e6b294', '#b78379'],
  iron: ['#c2c5d1', '#f0eef2', '#a5aabd'],
  gold: ['#dabb76', '#f0d696', '#c79f68'],
  diamond: ['#81bab8', '#b0d9d5', '#72a8ae'],
  netherite: ['#96889d', '#b7a9ba', '#7e708a'],
};

const shaft = path('M25 88h8v-8h8v-8h8v-8h8v-8h8v-8h8v-8h8v9h-8v8h-8v8h-8v8h-8v8h-8v8h-8v8h-8z', '#bd9a81');
const swordGrip = path('M20 88h8v-8h8v-8h11v9h-7v9h-8v9H20z', '#b6947b') +
  patch('M23 90h7v6h-7zm13-15h7v5h-7z', '#d7b495');

const drawings = {
  sword: ([metal, highlight, shade]) => swordGrip +
    path('M41 73v-8h8v-8h8v-8h8v-8h8v-8h8v-8h9v-7h12v13h-8v8h-8v8h-8v8h-8v8h-8v8h-8v8H41z', metal) +
    patch('M45 68h8v-8h8v-8h8v-8h8v-8h8v-8h9v-6h5v7h-8v8h-8v8h-8v8h-8v8h-8v8h-8v7h-6z', highlight) +
    path('M26 62h12v7h9v8h9v9h9v12H53v-7h-9v-8h-9v-9h-9z', shade) +
    patch('M29 65h6v7h9v8h9v8h9v5h-6v-5h-9v-8h-9v-8h-9z', highlight),
  spear: ([metal, highlight, shade]) => shaft +
    path('M66 53V42h8v-9h9v-8h11v-7h10v16h-8v10h-9v9h-9v8H66z', metal) +
    patch('M71 45h9v-9h9v-8h10v6h-7v8h-9v8H71z', highlight) +
    path('M59 56h9v-7h7v10h-8v9h-8z', shade),
  axe: ([metal, highlight, shade]) => shaft +
    path('M45 34h10V23h24v8h11v10h8v25H85v10H64V64H53V53h-8z', metal) +
    patch('M56 26h21v8h12v7h7v10h-9v-9H75v-8H56z', highlight) +
    path('M45 41h10v13h9v11H54V55h-9z', shade),
  pickaxe: ([metal, highlight, shade]) => shaft +
    path('M31 36h11v-8h24v8h14v8h12v10h8v13h7v18H94V74h-9V62H74v-9H62v-9H44v8H30z', metal) +
    patch('M44 30h20v8h14v8h12v10h8v12h7v13h-8V69h-9V58H77v-9H64v-9H44z', highlight) +
    patch('M34 40h10v3h18v8h11v7H61v-7H44v-2H34z', shade),
  trident: () => shaft +
    path('M46 34h10v-9h9v19h11V32h9V20h10v23h-9v10h-9v10H65v-9H55V44h-9zm40 13h12V34h11v17h-8v12H87z', '#a0c4c5') +
    patch('M90 24h3v16h-6v7h-6v-9h9zm-38 12h9v7h-6v-4h-3z', '#cae0dc'),
  mace: () => shaft + path('M57 29h12v-9h23v8h12v27H93v11H67v-8H55V39h2z', '#a7a7ba') +
    patch('M71 24h19v8h11v8H72z', '#d6d4d9') + path('M56 47h48m-36 14V50m25 10V50', 'none', '#828295'),
  bow: () => path('M44 21h19v8h15v13h10v36H78v13H63v8H44v-8h15V81h13V39H59V29H44z', '#c49c7e') +
    `<path class="world-cord" d="M45 25 46 95" stroke="#ae9b9f"/>` +
    patch('M73 42h11v9H73zm0 26h11v9H73z', '#e2c3a1'),
  crossbow: () => path('M21 51h15V40h20V28h11v12h18v11h15v12H88V53H72v30h-9v16H51V82h9V53H36v10H21z', '#bb987f') +
    `<path class="world-cord" d="M22 61 60 50l40 11" stroke="#aa929c"/>` +
    path('M55 56h16v13H55z', '#b8b6c3') + patch('M52 85h10v10H52z', '#a17d77'),
};

export function worldEquipment({ shape, material }) {
  return drawings[shape](materials[material]);
}
