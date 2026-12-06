import { bowstring, patch, path } from './reward-world-shapes.js';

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
const toolGrip = path('M23 91h5v-7h7v-7h7v-7h7v-7h7v-7h7v-7h7v-7h7v-7h10v8h-6v8h-7v7h-7v7h-7v7h-7v7h-7v7h-7v7h-7v7h-9z', '#9e715c') +
  patch('M27 93h5v-6h7v-7h7v-7h7v-7h7v-7h5v4h-5v7h-7v7h-7v7h-7v7h-7v6h-5z', '#d0a481');

function shootingArrow(tailX, tailY, angle, length, drawDistance, flightDistance) {
  return `<g transform="translate(${tailX} ${tailY}) rotate(${angle})">
    <g class="world-arrow world-weapon-arrow" style="--arrow-drawn:-${drawDistance}px 0;--arrow-flight:${flightDistance}px 0">${
      path(`M0 0h${length - 5}M0 0l5-3m-5 3 5 3`, 'none', '#886956') +
      path(`M${length - 9} -4l9 4-9 4z`, '#e3e1e6', '#827584')
    }</g>
  </g>`;
}

export function worldTrident() {
  return path('M55 96V51h10v45l-5 7z', '#719e9c', '#577b82') +
    path('M41 25h4v-6h5v24h6V23h2v-8h5v8h2v20h6V19h5v6h4v21h-6v7H65v6H55v-6h-9v-7h-5z', '#9ed1c5', '#577b82') +
    patch('M43 29h4v17h11V26h4v23H49v-4h-6zm30 0h4v15h-4zM58 61h3v33h-3z', '#d1e8df') +
    patch('M64 50h8v-6h5v3h-4v4h-9zm-4 45h4l-4 5z', '#6a9e9c');
}

const drawings = {
  sword: ([metal, highlight, shade]) => swordGrip +
    path('M41 73v-8h8v-8h8v-8h8v-8h8v-8h8v-8h9v-7h12v13h-8v8h-8v8h-8v8h-8v8h-8v8h-8v8H41z', metal) +
    patch('M45 68h8v-8h8v-8h8v-8h8v-8h8v-8h9v-6h5v7h-8v8h-8v8h-8v8h-8v8h-8v8h-8v7h-6z', highlight) +
    path('M26 62h11v7h7v7h7v7h7v11H47v-7h-7v-7h-7v-7h-7z', shade) +
    patch('M29 65h5v7h7v7h7v7h7v5h-4v-5h-7v-7h-7v-7h-8z', highlight),
  spear: ([metal, highlight, shade]) => shaft +
    path('M66 53V42h8v-9h9v-8h11v-7h10v16h-8v10h-9v9h-9v8H66z', metal) +
    patch('M71 45h9v-9h9v-8h10v6h-7v8h-9v8H71z', highlight) +
    path('M59 56h9v-7h7v10h-8v9h-8z', shade),
  axe: ([metal, highlight, shade]) => toolGrip +
    `<g transform="matrix(0 -1 -1 0 122 122)">${
      path('M47 44h7v-9h8v-9h9v-6h13v7h7v14h-5v10h8v7h7v12h-8v7H82v-7h-7v-9H61v-6H47z', metal) +
      patch('M50 45h8v-8h8v-8h8v-6h8v9h-8v9h-8v8H50z', highlight) +
      patch('M62 53h12v-8h9v10h8v7h7v6h-8v6h-6v-8h-7v-8H62z', shade)
    }</g>`,
  pickaxe: ([metal, highlight, shade]) => toolGrip +
    path('M79 37h8v-6h10v19H85v-6h-6z', '#a98066') +
    path('M35 30h7v-7h34v5h8v8h8v14h8v30h-4v8h-7v-8h-6V55h-6v-9h-9v-7H43v-3h-8z', metal, '#557d83') +
    patch('M38 31h7v-5h28v5H56v4H38zm47 14h5v9h6v24h-5V58h-6z', highlight) +
    patch('M56 35h15v-4h8v7h9v10h-7v-5H71v-6H56zm28 22h5v21h-5z', shade),
  trident: () => `<g transform="rotate(38 60 60)">${worldTrident()}</g>`,
  mace: () => shaft + path('M57 29h12v-9h23v8h12v27H93v11H67v-8H55V39h2z', '#a7a7ba') +
    patch('M71 24h19v8h11v8H72z', '#d6d4d9') + path('M56 47h48m-36 14V50m25 10V50', 'none', '#828295'),
  bow: () => path('M44 21h19v8h15v13h10v36H78v13H63v8H44v-8h15V81h13V39H59V29H44z', '#c49c7e') +
    bowstring('45 25', '45 60', '45 95', '24 60') +
    patch('M73 42h11v9H73zm0 26h11v9H73z', '#e2c3a1') +
    shootingArrow(45, 60, 0, 64, 21, 82),
  crossbow: () => `<g transform="rotate(42 60 60)">${path('M54 27h12v48h-3v16l-3 7h-9V81l3-7z', '#b38a73') +
    patch('M56 31h4v43h-4zm-3 53h7v7h-7z', '#d4ad8e') +
    path('M18 48h6v-7h11v-7h13v-5h24v5h13v7h11v7h6v11H91v-8H79v-7H67v-4H53v4H41v7H29v8H18z', '#b58e79') +
    patch('M27 43h10v-7h12v-4h22v4h13v6h10v5H82v-6H69v-4H51v4H38v6H27z', '#e1b491') +
    path('M53 42h14v12H53z', '#a4a5b4') +
    patch('M55 44h10v3H55z', '#d9dbe1') +
    bowstring('23 55', '60 55', '97 55', '60 77') + shootingArrow(60, 55, -90, 52, 22, 82)}</g>`,
};

export function worldEquipment({ shape, material }) {
  return drawings[shape](materials[material]);
}
