import { bowstring, eye, face, mount, patch, path, rect, spritePerson, wing } from './reward-world-shapes.js';
import { worldEquipment, worldTrident } from './reward-world-equipment.js';

function cube(color, light, core, faceColor) {
  return path('M23 44h9V33h14v-9h49v10h9v47h-9v13H23z', color) +
    patch('M26 46h22V35h13V27h32v16H76v10H26z', light) +
    path('M39 54h43v28H39z', core) + eye(46, 62, faceColor) + eye(73, 62, faceColor) + path('M54 73h10', 'none', faceColor);
}

function skeleton({ bone, shade, head = '', trim = '', weapon = '', eyes = '#897383' }) {
  return path('M47 73v19H35v7h18v-9h5V74m7-1v26h19v-7H74V74', bone) +
    path('M43 53h35v26H43zm-2 5h-9v26h8V67h5m31-9h12v26H79V67h-4', bone) +
    path('M49 61h24m-24 8h24m-13-14v21', 'none', shade) +
    face(rect(38, 25, 44, 31, bone) + head + eye(50, 40, eyes, 3.4) + eye(70, 40, eyes, 3.4) +
      path('M54 49h12m-8 0v5m5-5v5', 'none', shade)) + trim + weapon;
}

const archery = path('M91 50h8l7 13v16l-7 12h-8', 'none', '#ae846d') +
  path('M91 50v41m-6-18h23', 'none', '#aa8791');
function shootingSkeleton(colors) {
  const weapon = path('M79 63l21 7-2 6-21-5z', colors.bone) +
    path('M85 50h8l8 12v18l-8 12h-8', 'none', '#ae846d') +
    bowstring('85 50', '85 71', '85 92', '69 71') +
    `<g class="world-arrow">${path('M85 71h19m-19 0-4-3m4 3-4 3', 'none', '#a27d6f') +
      path('M101 67l8 4-8 4z', '#e3e1e6', '#827584')}</g>`;
  return `<g transform="translate(-10)">${skeleton({ ...colors, weapon })}</g>`;
}

const potionArm = '<path class="world-potion-arm" d="M40 57L46 62L33 78L25 73Z" fill="#a891b3" stroke="#786272"/>';
const potionBottle = `<g class="world-potion-bottle">${rect(24, 72, 10, 7, '#ccb0a5') +
  path('M26 59h7v7l5 6v7H21v-7l5-6z', '#e1e7de') +
  `<g class="world-potion-liquid">${patch('M25 70h9v3h2v4H23v-4h2z', '#90b19a')}</g>` +
  path('M25 59h9', 'none', '#9e8294')}</g>`;

const dragonBreath = `<g class="world-dragon-breath">${
  patch('M23 42h7v6h-4v6h-4v7h-4v8h-4v7H7v-9h4v-8h4v-7h4v-6h4z', '#b88fca') +
  patch('M23 46h5v4h-4v7h-4v7h-5v6h-4v-7h4v-7h4v-6h4zM7 77h8v7H7zm10-5h7v7h-7zm-5 15h7v6h-7z', '#cf9ed9') +
  patch('M24 43h4v4h-4zM19 51h4v5h-4zm-5 9h5v5h-5zM8 69h5v5H8zm14-12h5v5h-5zm-3 8h6v5h-6zM9 52h5v5H9zm-4 9h5v5H5zm22 4h4v4h-4zM4 85h5v5H4zm14-3h5v5h-5zm7-5h5v5h-5z', '#e0b8e3')
}</g>`;

const staff = path('M92 94V37h9v57z', '#b89179') + rect(89, 30, 15, 14, '#c1a7cf');
const archer = { bone: '#eee4cf', shade: '#b1a098', weapon: archery };
const zombie = { skin: '#abbd91', tunic: '#a8c5bf', trim: '#9d9bb9', hair: patch('M44 31h18v8H44z', '#91a676') };
const tusks = path('M19 52v17h9V56m14 1v13h8V54', '#f2e1c3');

function boar(coat, mane, muzzle, detail) {
  return path('M77 47h15V35h11v21l-10 9H81z', mane) +
    path('M32 47h52l10 10v24H82v15H69V82H49v14H36V80H24V59z', coat) +
    path('M48 46V32h13v6h12v9H48z', mane) + detail +
    face(path('M19 47V35h10l10 10 9-11h9v24', coat) + rect(15, 48, 39, 27, coat) +
      rect(12, 56, 24, 14, muzzle) + tusks + eye(43, 56) + eye(21, 63, '#916b79', 1.6));
}

const illagerSkin = '#ccb0a5';
const drownedSkin = '#9fbcac';
const bruteSkin = '#dda79b';

function illager(tunic, trim, head, { held, detail = '', rightHand } = {}) {
  return spritePerson({ skin: illagerSkin, tunic, trim, hair: path('M46 39h28m-19 7h10v12H54z', '#b89993') + head,
    detail: rect(45, 65, 29, 11, illagerSkin) + detail, held, rightHand });
}

const weaponArm = (skin, sleeve, weapon) =>
  `<g class="world-weapon-arm">${
    path('M76 59h8l10 5-4 9-14-5z', sleeve) + weapon + rect(86, 61, 10, 10, skin)
  }</g>`;
const heldAxe = material =>
  `<g transform="translate(90 82) scale(.48) rotate(-42) translate(-28 -94)">${worldEquipment({ shape: 'axe', material })}</g>`;
const heldTrident = `<g class="world-held-trident"><g transform="translate(91 66) scale(.66) translate(-60 -74)">${worldTrident()}</g></g>`;

function spider(coat, shade, eyes) {
  return path('M42 57H29V46H13m23 20H22V59H9m30 15H25v10H13m31-3H34v13H19m58-37h14V46h16M85 66h14v-7h12M82 74h14v10h12m-36-3h14v13h16', 'none', shade) +
    path('M34 44h13V32h29v10h13v29H34z', coat) + patch('M55 36h14v8H55z', shade) +
    face(rect(37, 60, 45, 27, coat) + eye(48, 70, eyes, 3.1) + eye(70, 70, eyes, 3.1) +
      eye(55, 77, eyes, 1.7) + eye(64, 77, eyes, 1.7));
}

function waterGuardian(color, shade, spines, mark) {
  return path('M79 56h13V43h12v17l-7 6 7 6v14H92V74H78z', shade) +
    path('M28 49h11v-8h34v8h11v31H29z', color) + path(spines, shade) +
    mark + face(rect(33, 52, 29, 22, '#f7edd9') + eye(47, 63, '#a26e85', 5));
}

function segmented(crests, segments, accent) {
  return path(crests, 'none', accent) + segments.map(([x, y, width, height, color]) => rect(x, y, width, height, color)).join('') +
    eye(29, 63, '#947685', 2) + eye(38, 63, '#947685', 2);
}

const deadHorse = {
  ears: 'M25 37V22h8l4 11 5-13h8v24z', mane: 'M42 35h12v17h6v10H41z', tail: 'M89 55h13v14h7v12H98V71h-8z',
};

const blazeFlame = path('M-4 7v-9h3v-5h4v5h2v9z', '#efb76d', '#a97a65') +
  patch('M-2 4V0h4v4z', '#ffe5a4');
const blazeOrbit = (height, start, duration) =>
  `<g transform="translate(60 ${height}) scale(1 .55)">${[start, start + 120, start + 240].map(angle =>
    `<g class="world-flame" transform="rotate(${angle}) translate(31) rotate(${-angle})" style="--phase:${angle}deg;--orbit-duration:${duration}s"><g transform="scale(1 1.82)">${blazeFlame}</g></g>`).join('')}</g>`;

export const worldMonsters = {
  slime: cube('#aed0a0', '#cce0b7', '#a1bd96', '#756477'),
  creeper: `<g class="world-creeper-body">${path('M66 75h14v9h9v13H72V86h-6z', '#8aab76') +
    path('M42 56h34v34h-6v10H50v-9h-8z', '#a9c38b') +
    patch('M61 66h15v19H59v-9h2z', '#8fa974') + rect(35, 87, 17, 12, '#b4ca93') + rect(65, 90, 18, 12, '#a3bd85') +
    face(path('M35 28h8v-8h31v6h10v8h7v27H37l-5-6V35h3z', '#adc78e') +
      patch('M39 29h19v10h-9v8h-9zm35 0h9v7h6v23H76V48h-2z', '#8ba470') +
      eye(48, 45) + eye(69, 43) + path('M54 51q5 5 9 0'))}</g>` +
    `<g class="world-creeper-burst">${path('M27 57h8v-9h13v-9h20v7h14v9h10v16H80v9H67v8H49v-7H36V71h-9z', '#e4dfd0', '#b2a4a2') +
      patch('M44 57h10v-7h15v9h12v8H68v8H53v-9h-9zM17 42h8v8h-8zm71-12h9v9h-9zm10 53h8v8h-8zM23 87h9v8h-9z', '#c5b7ad')}</g>`,
  enderman: path('M51 48h22v28h-5v22H57V76h-7v22H40V67h-7V48h9v26h9m22-25h12v27h-9V55h-3', '#746b83') +
    face(path('M37 26h39l8 8v19H37z', '#655a76') + patch('M43 38h11v5H43zm21 0h12v5H64z', '#dab0dd')) +
    patch('M93 49h7v7h-7zm-72 24h6v6h-6zm66 9h6v6h-6z', '#be9dc9'),
  zombie: spritePerson({ ...zombie, detail: patch('M49 60h24v7H49z', '#96b6af') }),
  skeleton: shootingSkeleton(archer),
  spider: spider('#ad8b86', '#8b707c', '#c77f88'),
  'ender-dragon': wing(path('M53 62H42v-8H30v-8h-9L9 57v11h13v11h11v-7h16z', '#a58bb6', '#62556b') +
    patch('M12 58l11-9h5v8h11v5H24v3H12z', '#b59ec2')) +
    path('M48 33h16v17h4v12h9v10h9v7h11v7h12v10H95v-5H83v-7H72v-7H61v10H47V73h-4V59h5z', '#61596e', '#54495e') +
    patch('M52 43h6v21h8v9h-8v-6h-6zm25 33h6v5h-6zm11 7h7v5h-7zm11 7h7v4h-7z', '#85758d') +
    wing(path('M66 63h8V53h8v-9h9V34h10l11 10v12H99v13H88v-6h-8v13H71l-5-7z', '#ad92be', '#62556b') +
      path('M96 39v9L72 68', 'none', '#806d91')) +
    `<g transform="translate(-3 -5)">${face(path('M34 24h25v-5h8v10h6v10h-9v8H46v-7H25V28h9z', '#6c6278', '#54495e') +
      patch('M28 32h15v4H28zm9-6h18v4H37z', '#887d94') +
      rect(49, 30, 6, 8, '#e1b7eb', 1) +
      `<g class="world-dragon-jaw">${path('M25 39h20v4h-3v3H26z', '#61566d', '#54495e')}</g>`) + dragonBreath}</g>`,
  witch: illager('#a891b3', '#897888',
    path('M32 34h12V22h13V11h13v10h10v13h12v8H32z', '#8f7c9c') + patch('M46 31h36v8H46z', '#bd9abc'),
    { held: potionArm + potionBottle, detail: path('M50 82h20', 'none', '#d9bdd9') }),
  husk: spritePerson({ ...zombie, skin: '#c7b393', tunic: '#c1ae91', trim: '#9d8a7e',
    hair: path('M42 37v-9h36v10H66v-3H52v2z', '#dcc7a4'), detail: patch('M47 61h18v7h-8v10H47z', '#a69a82') }),
  drowned: `<g transform="translate(-15)">${spritePerson({ ...zombie, skin: drownedSkin, tunic: '#8faeb0', trim: '#8998a1',
    hair: patch('M44 30h25v6H55v6H44z', '#86a598'), eyes: eye(51, 43, '#eef3cf') + eye(67, 43, '#eef3cf'),
    rightHand: '', held: weaponArm(drownedSkin, '#8faeb0', heldTrident) })}</g>`,
  'zombie-villager': spritePerson({ ...zombie, skin: '#b0ba92', tunic: '#b39c84', trim: '#8b877a',
    hair: path('M47 37h25m-18 9h10v11H54z', '#a2ad84'), detail: rect(45, 64, 29, 11, '#b0ba92') }),
  stray: shootingSkeleton({ bone: '#d5e0e3', shade: '#9cabb9',
    head: path('M39 42V24h42v17h-8v-9H47v10z', '#9caec1'),
    trim: path('M46 54h29v9H64v22h-9V63h-9z', '#aab9cd') }),
  bogged: skeleton({ ...archer, bone: '#c8c9a7', shade: '#9aa481',
    head: patch('M41 28h18v9H49v8h-8z', '#a6b489') +
      path('M46 24v-8h9v9m12-1V13h13v10z', '#cca0aa'),
    trim: patch('M48 69h12v7H48z', '#a9b888') }),
  parched: skeleton({ ...archer, bone: '#e1c6a1', shade: '#b19b83',
    head: path('M36 28h48v8H36z', '#c5ab94') + patch('M42 46h9v7h-9zm28 1h10v6H70z', '#c1a789'),
    trim: path('M43 55h35v11H67v17H52V65h-9z', '#d3b190') }),
  phantom: wing(path('M53 55H42V44H29V34H12v16h8v13h16v11h17m12-19h13V43h14V34h16v16h-9v13H84v11H66z', '#9aa2be')) +
    path('M45 47h30v24h-8v12h8v14H59V87H48V69h-3z', '#a8a8c4') +
    face(rect(46, 49, 28, 14, '#8f94b5') + eye(53, 56, '#d9e4a9') + eye(67, 56, '#d9e4a9')),
  silverfish: segmented('M30 60V49H20m27 14v-13m10 27v11m14-16v-15m12 14v12m9-21h14v-9',
    [[45, 59, 17, 23, '#b8b1ba'], [59, 54, 18, 25, '#c2bcc3'], [74, 52, 15, 24, '#b6afba'], [87, 54, 12, 18, '#c7c0c8'], [21, 55, 26, 20, '#cac2c5']], '#937c89'),
  endermite: segmented('M23 55v-9h-8m27 12V42m9 35v9m19-16v13m10-21h14v-8',
    [[44, 50, 24, 27, '#bba1c5'], [64, 53, 20, 19, '#a88eb4'], [21, 53, 29, 25, '#c9abca']], '#a183ae') +
    patch('M92 47h6v7h-6zm-76 35h6v7h-6z', '#c6a8ca'),
  guardian: waterGuardian('#9dbbbb', '#ccb49d', 'M30 51 18 41h-7v14l12 6m8-16V29h9v13m14-3V24h9v15m10 4V31h9v16m-9 35v11h9V80', patch('M69 58h13v13H69z', '#83a7ae')),
  'elder-guardian': waterGuardian('#d8d7c7', '#b0c0bb', 'M30 54 19 38h-8v17l12 9m8-18V27h10v16m12-2V21h11v20m10 3V29h10v19m-13 34v16h11V80', patch('M69 53h13v20H69z', '#b1b7ad')),
  pillager: illager('#a4828a', '#887680', '',
    { held: path('M81 68h24v9h-7v9H87v-9h-6zm2 3 8-8h13', '#bda18c') }),
  vindicator: illager('#9e9eb1', '#8a8192', patch('M44 30h31v5H44z', '#a38f99'),
    { held: weaponArm(illagerSkin, '#9e9eb1', heldAxe('iron')), rightHand: '' }),
  evoker: illager('#90889e', '#7f7288', '', {
    held: path('M22 56h9m-5-5v10m66-6h10m-5-5v10', 'none', '#c2a2c5'),
    detail: path('M45 61h30m-23 14v11m16-11v11', 'none', '#d5bb8e'),
  }),
  vex: wing(path('M47 55 25 41v21l16 13m34-20 21-16v23L82 75', '#d9dce8')) +
    path('M44 54h34v18H67v19H54l-10-9z', '#b4bdcd') +
    face(rect(42, 25, 39, 37, '#c9cfdb') + eye(54, 42) + eye(70, 42)) +
    path('M92 80h7V50h-7zm-5-18h17', '#d9d8e3'),
  ravager: boar('#aca3a9', '#918693', '#d1c1bb', path('M49 49h14v22H49z', '#a3878f')) +
    path('M20 43V25h10v16m18-2V23h11v24', '#cfc0b5'),
  blaze: blazeOrbit(52, 0, 2.6) +
    face(path('M44 32h8v-8h24v8h8v33H43z', '#e9c280') +
      patch('M46 37h11v10H46zm24 17h11v9H70z', '#c98f73') + eye(53, 47) + eye(73, 47) + path('M57 56h12')) +
    blazeOrbit(77, 55, 3.3),
  ghast: path('M31 66h10v28H27V81h4zm20 0h10v33H51zm19 0h11v19h10v15H77V88h-7z', '#e0cac7') +
    face(path('M23 29h17v-8h42v9h15v45H23z', '#eee3db') + path('M40 45h11m18 0h11', 'none') +
      patch('M28 56h7v13h-7zm56 1h8v12h-8z', '#d1adb6') +
      `<g class="world-ghast-mouth">${path('M56 55h10v8H56z', '#a57989')}</g>`) +
    `<g class="world-fireball">${path('M49 57h5v-4h6v-4h8v4h5v5h4v7h-5v4H61v-4h-6v-4h-6z', '#e9a16a', '#ab7261') +
      patch('M56 59h6v-5h6v4h4v6h-9v-3h-7z', '#ffe2a0')}</g>`,
  'magma-cube': cube('#ab7e7e', '#c88d80', '#d8a278', '#775c70') + patch('M27 83h22v7H27zm53 1h16v6H80z', '#ca8b76'),
  piglin: spritePerson({ skin: '#e2b1a0', tunic: '#b19780', trim: '#91767a',
    hair: path('M42 37H30v-9h13m34 9h13v-9H77m-27 19h21v9H50z', '#d49c93'),
    detail: path('M45 69h30m-15-12v25', 'none', '#e7c890') }),
  'piglin-brute': spritePerson({ skin: bruteSkin, tunic: '#8f7988', trim: '#7e6e81',
    hair: path('M42 39H30v-11h13m34 11h13V28H77m-27 19h21v9H50z', '#c79490'),
    detail: path('M46 61h12v13H46zm16 9h13v7H62z', '#d2aa7b'),
    rightHand: '', held: weaponArm(bruteSkin, '#8f7988', heldAxe('gold')) }),
  'zombified-piglin': spritePerson({ skin: '#d1a79b', tunic: '#ad9984', trim: '#9c8688',
    hair: path('M42 38H30V29h13m34 9h12V29H77m-24 18h18v9H53z', '#c8a39a') +
      patch('M43 31h15v8H51v13h-8z', '#a4b28d'),
    detail: patch('M61 58h17v10h-9v12h-8z', '#a4b28d') }),
  hoglin: boar('#c49586', '#9d7c7b', '#d7a99a', patch('M67 58h17v9H67z', '#b48680')),
  zoglin: boar('#bd9b88', '#9a8580', '#d9b5a1',
    patch('M64 53h17v9H72v11h-8z', '#a9b793') + path('M52 53v19m5-19v19', 'none', '#e1c9ad')),
  'wither-skeleton': skeleton({ bone: '#8f8191', shade: '#d3b8c4', eyes: '#efdcca',
    weapon: path('M91 91V65h-6v-8h18v8h-5v26zm1-35V29h9v27z', '#aaa1af') }),
  shulker: path('M29 57h62l8 9v27H30l-9-10V65z', '#ba9cbc') +
    face(rect(40, 47, 41, 34, '#e7caac') + eye(51, 59) + eye(70, 59)) +
    `<g class="world-lid">${path('M21 39h10V27h58l11 10v25H21z', '#cbb0cb') +
      patch('M32 39h20v10h18v12H32zm40-9h16v13H72z', '#ab8eae')}</g>`,
  breeze: path('M41 48H30l-12 10 14 7 22-8m25-9h11l12 10-13 7-20-6', 'none', '#a29bb7') +
    '<path class="world-wind-ring" pathLength="100" d="M18 58L34 48H86L102 58 87 68H33Z" fill="none" stroke="#c6bfdc" stroke-width="4"/>' +
    path('M39 60l9-5 11 20-8 5zm41 0-9-5-11 20 8 5z', '#8685ad', '#6a6b8c') +
    path('M18 60l15 7h13l14 8 30-12 10 4-39 16h-9l-16-8H27l-9-5z', '#dbd9e9', '#938caa') +
    path('M37 83l19 7 27-10 7 4-31 14-22-8z', '#e4e1ed', '#938caa') +
    path('M59 98h11l-9 6h-9z', '#d5d1e4', '#938caa') +
    '<path class="world-wind-ring world-wind-ring-reverse" pathLength="100" d="M31 77L44 69H76L91 77 76 86H45Z" fill="none" stroke="#f3eff8" stroke-width="4"/>' +
    '<path class="world-wind-ring" pathLength="100" d="M43 91L54 85H70L79 91 70 97H54Z" fill="none" stroke="#bfb5d6" stroke-width="3"/>' +
    face(path('M38 27l12-7h30l8 7v21l-9 8H39z', '#686786', '#645b78') +
      patch('M40 27h43l-8 8H40z', '#9890b0') +
      patch('M40 42h38v11H40z', '#4f607c') +
      patch('M45 43h9v7h-9zm20 0h9v7h-9z', '#ebca78') +
      path('M41 36h9v4h8v6h-9v-4h-8zm37 0h-9v4h-8v6h9v-4h8z', '#e5e2ee', '#746a88') +
      `<g class="world-wind-mouth">${patch('M66 47h11v6H66z', '#343a58')}</g>`) +
    `<g class="world-wind-shot">${path('M67 43h11l6 6v7l-6 6H67l-7-6v-7z', '#eeebf7', '#a194bc') +
      path('M67 54h4v-5h7m-11 5v4h8', 'none', '#bbb0d4')}</g>`,
  creaking: path('M45 50h30v31H64v21H54V82h-9v20H34V72H25V49h10v23h10m30-23h12v39H76V74h-5', '#b29983') +
    patch('M59 53h12v18H59zm-13 14h7v19h-7z', '#a28476') +
    face(path('M38 23h13v-8h11v10h14v8h10v24H42l-4-9z', '#c1a58a') +
      patch('M43 32h10v21H43zm27 1h12v9H70z', '#a48476') + eye(56, 39, '#efc08a') + eye(70, 47, '#efc08a')),
  'sulfur-cube': cube('#d7c38e', '#eadba2', '#bfaa87', '#7e6c78') +
    patch('M27 77h11v8H27zm55-29h16v9H82z', '#d4a087'),
  'skeleton-horse': mount({ ...deadHorse, coat: '#e1d9c7', shade: '#ada1a1',
    trim: path('M47 54h30v18H47zm8 0v18m7-18v18m7-18v18', 'none', '#9d909b'),
    faceMark: patch('M25 38h6v14h-6z', '#b8acac') }),
  'zombie-horse': mount({ ...deadHorse, coat: '#a8b398', shade: '#8c9781',
    trim: patch('M49 55h25v7H60v9H49zm30 12h14v9H79z', '#c6b496'),
    faceMark: path('M20 59h13v9H20z', '#c8b592') }),
  'camel-husk': mount({ ...deadHorse, camel: true, coat: '#c7ad91', shade: '#a69185',
    trim: path('M53 55h21v23H53zm4 6h12m-12 7h12', '#dac2a1'),
    faceMark: patch('M24 38h6v16h-6z', '#dfc6a5') }),
  'zombie-nautilus': path('M66 62h29v9h12v12H92v10H80v8H68V84H54z', '#a4b9a1') +
    path('M19 45h15V29h43v9h12v41H75v15H39L19 78z', '#baad96') +
    path('M33 39h22v12h22v28H58v-9H44V55H33z', '#b0b59a') + path('M48 57h19v14H55') + eye(87, 77, '#9a7286', 3),
  warden: path('M34 54h53l10 13v26H86V76h-8v23H61V83H51v16H37V78h-7v15H18V64z', '#819fa4') +
    path('M47 60h25v20H47z', '#a4bfb5') +
    `<g class="world-warden-chest">${path('M52 64h4m7 0h5m-10 5h3m-9 4h5m6 0h5', 'none', '#f3e5ab')}</g>` +
    face(path('M36 33H23V22H12v17h9v12h14m49-18h13V22h11v17h-10v12H84', '#a0c0b6') +
      path('M34 29h53v26H34z', '#859ba5') + path('M51 43h20v8H51z', '#6b7e8d')) +
    `<g class="world-sonic">${path('M55 62q9 5 5 13m4-17q14 7 8 21m0-25q17 9 14 25', 'none', '#47b5ad') +
      path('M64 56q13 7 9 19m1-23q16 8 15 24', 'none', '#b4ede0')}</g>`,
  wither: path('M23 62h74v12H70v14H52v15H41V85h12V74H23z', '#8b8193') +
    face(rect(15, 40, 29, 27, '#9c90a2') + rect(42, 25, 37, 34, '#93869d') +
      rect(77, 41, 28, 25, '#9c90a2') + eye(24, 51, '#eee4db', 2) + eye(35, 51, '#eee4db', 2) +
      eye(52, 39, '#eee4db') + eye(69, 39, '#eee4db') + eye(86, 51, '#eee4db', 2) + eye(96, 51, '#eee4db', 2) +
      path('M55 49h12', 'none', '#eee4db')),
  'cave-spider': spider('#80a8aa', '#758995', '#f0abc0') + patch('M55 45h18v7H55z', '#9ebeba'),
  giant: `<g transform="translate(-12 -16) scale(1.2)">${spritePerson({
    ...zombie, skin: '#a1b58d', tunic: '#a5b4bb', trim: '#9690a7',
    detail: patch('M46 57h27v8H46zm10 10h8v15h-8z', '#8aa4ae'),
  })}</g>`,
  illusioner: illager('#9c90bc', '#898099',
    path('M36 35V23h11v-8h26v7h11v14z', '#a9a0c6') + patch('M51 23h7v7h-7zm14-6h7v7h-7z', '#dfc9a3'),
    { held: staff, detail: path('M49 62h23m-19 14v8m15-8v8', 'none', '#d2bad0') }),
};
