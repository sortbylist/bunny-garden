import { eye, face, fish, mount, patch, path, quadruped, rect, wing } from './reward-world-shapes.js';

const ivory = '#faf1db';
const commonTail = 'M85 55h11V42h8v19l-12 9h-7z';
const longTail = 'M85 61h12V48h9v20l-12 9H85z';
const waggingTail = drawing => `<g class="world-tail">${drawing}</g>`;
const horseEars = 'M25 37V24h7l5 9 4-9h7v16z';
const horseMane = 'M39 31h13v20h7v11H39z';
const horseTail = 'M90 55h11v8h7v23H96V72h-6z';
const hoofMarks = shade => patch('M37 88h10v7H37zm36 0h10v7H73z', shade);
const pack = (color, trim) => path('M54 51h25v26H54z', color) + path('M54 58h25m-13 0v15', trim);
const camel = {
  coat: '#e7c88b', shade: '#c69a73', camel: true,
  ears: 'M24 38V27h10v10m4 0v-8h10v11z',
  mane: 'M39 39h13v24l-5 10H36z', tail: 'M91 57h11v18h-8z',
};
const llama = {
  coat: '#f0dfc4', shade: '#cbac95',
  ears: 'M24 37V17h8l5 15 4-17h8v26z',
  mane: 'M41 38h14v32H39z', tail: 'M90 53h14v12l-11 6z',
};

const fishBody = 'M24 49h13v-6h37v7h14v20H74v8H38v-7H24z';
const fishTail = 'M80 54h13V43h13v15l-7 6 7 5v15H93V72H80z';

function villager({ shoes, robe, robeShade, seam, sleeves, cuff, hood = '', trim = '' }) {
  return path('M43 91h12v12H41v-8zm22 0h12l2 4v8H65z', shoes) +
    path('M39 62h42v33H68v-3H52v3H39z', robe) +
    patch('M70 74h9v19h-9z', robeShade) + path('M60 74v17', 'none', seam) +
    path('M33 48h54l8 20-6 7H31l-6-7z', sleeves) +
    patch('M29 67h62l-4 6H33z', cuff) +
    path('M37 50v10h29l-4 14M83 50v10H67l3 14', 'none', seam) + trim +
    face(path('M43 16h32l4 4v29l-5 4H42V20z', '#dfb599') +
      patch('M44 20h26v5H44zm26 6h7v23h-7z', '#d0a086') + hood +
      patch('M46 30h27v5H46z', '#8d675e') +
      patch('M46 36h10v5H46zm17 0h10v5H63z', ivory) +
      patch('M51 36h5v5h-5zm14 0h5v5h-5z', '#637a58') +
      path('M55 36h10v20l-3 3h-7z', '#e6b69b') +
      patch('M61 39h3v16l-3 2z', '#cf987f'));
}

function squid(color, fringe, glow) {
  const arms = ['M29 66h10v22l-7 9h-9V86l6-6z', 'M45 68h10v28l-6 7H39v-9l6-6z',
    'M64 68h10v20l7 6v9H70l-6-7z', 'M82 66h10v15l6 6v10H87l-5-9z'];
  return arms.map(arm => path(arm, fringe)).join('') + path('M27 36h9V25h48v8h11v42H27z', color) +
    patch('M33 43h10v-9h10v20H33zm39 19h13v8H72z', fringe) +
    eye(48, 57, glow) + eye(74, 57, glow);
}

function ghost(color, shade, cheerful) {
  return wing(path('M26 67h12v21H27v10h-7V79h6zm25 0h10v29H51zm22 0h10v12h8v16H80V86h-7z', shade)) +
    face(path('M23 29h13v-8h49l12 13v38H23z', color) +
      patch('M82 30h10v35H82z', shade) + eye(44, 48) + eye(72, 48) +
      path(cheerful ? 'M52 56q7 9 14 0' : 'M53 59h12v7H53z', cheerful ? 'none' : shade));
}

function golem(metal, shade, trim, nose) {
  return path('M38 46h44v42H73v13H61V85H53v16H41V82h-3z', metal) +
    patch('M45 67h10v-9h16v12h-7v10H45z', trim) +
    `<g class="world-golem-arm" style="--shoulder-x:34px;--strike-angle:15deg">${path('M27 47h16v37H26z', shade)}</g>` +
    `<g class="world-golem-arm" style="--shoulder-x:85px;--strike-angle:-15deg">${path('M76 47h17l3 37H78z', shade)}</g>` +
    face(path('M41 24h31l7 6v23H40z', metal) + path('M53 39h11v10H53z', nose) + eye(49, 35) + eye(69, 35)) +
    `<g class="world-golem-impact">${path('M25 31l-7-6m20-3v-8m44 8v-8m13 17 8-6', 'none', '#c09b69')}</g>`;
}

export const worldAnimals = {
  chicken: path('M42 75v18m0 0H32m10 0h8m17-18v18m0 0h9', 'none', '#b88863') +
    path('M38 47h37v10h20v21l-10 7H43l-9-11z', ivory) +
    wing(path('M57 59h28v10l-9 8H56z', '#e9dac4')) +
    face(path('M45 38V28h13v-8h10v17z', '#d99397') + rect(31, 36, 37, 28, ivory) +
      path('M32 47H20v13h16V47zm11 15v10h10v-9', '#e6b278') + eye(50, 46)),
  pig: quadruped({
    coat: '#e9b1bd', shade: '#cc8c9d', ears: path('M21 44V30h12l6 12m6-1 6-11h8v17', '#e9b1bd'),
    tail: waggingTail(path('M86 60h13v-5h-5v-6h12v5h4v10h-6v4H86z', '#e9b1bd')),
    muzzle: path('M15 54h25v14H15z', '#edc3cb') + eye(22, 61, '#946676', 1.6) + eye(32, 61, '#946676', 1.6),
  }),
  sheep: quadruped({
    coat: ivory, shade: '#bba491', snout: '#c0a794',
    ears: path('M18 51H9v-9h16m25 2h12v9H48', '#c6ad99'), tail: path('M87 54h11v13H88z', ivory),
    marks: path('M49 52v-8h11v-6h18v7h13v10h5v15H82v11H61v-7H49z', '#f9efd9') +
      patch('M58 55h11v7h13v10H68v-7H58z', '#e8d7b6'),
    headMarks: path('M20 39h24v9H20z', ivory),
  }),
  cow: quadruped({
    coat: '#f2e5ce', shade: '#9d746b', snout: '#e1afb2',
    ears: path('M18 44V32h9v10m18-1V30h10v17m-8-1h14v9H49', '#c2a38e'),
    tail: waggingTail(path('M85 60h13v7h5v8h-7v-8H85z', '#b88b7c') + path('M97 73h10v10H97z', '#9d746b')),
    marks: patch('M51 49h14v8h11v12H63v-8H51zm27 23h13v6H78z', '#9d746b'),
    headMarks: patch('M43 39h7v12H39v-6h4z', '#9d746b'),
  }),
  rabbit: path('M68 79h16V67h13v16l-9 8H66z', '#edcfb8') +
    path('M53 60h25l10 13v18H52l-11-7z', '#e9c4ac') +
    face(path('M32 54V22h12l6 32m0 0 5-39h12v41', '#e9c4ac') + patch('M35 26h6l4 23H35zm23-7h5v29h-8z', '#e4a7b7') +
      path('M28 49h29l11 9v24H28l-8-9V59z', '#efd0b8') + eye(33, 62) + eye(50, 62) + path('M38 70h7m-3 0v6')),
  cat: quadruped({
    coat: '#e6ae80', shade: '#c98e6b', snout: '#f4dac0',
    ears: path('M19 47V29l15 12L49 28v22', '#e6ae80'), tail: waggingTail(path(longTail, '#e6ae80')),
    marks: patch('M57 49h9v11h-9zm16 0h9v11h-9z', '#bc795d'),
    headMarks: path('M16 58h-5m7 6h-7m36-25v7', 'none', '#946775'),
  }),
  wolf: quadruped({
    coat: '#c9cacf', shade: '#a2a2ad', snout: '#ede9e2',
    ears: path('M25 47l-5-20 15 9 7-9 8 16', '#c9cacf'), tail: path('M87 53l15-9 7 8-17 15z', '#b9bac3'),
    marks: path('M51 51v25m0-5h7', 'none', '#c78392'), headMarks: eye(20, 60, '#756373', 2.4),
  }),
  fox: quadruped({
    coat: '#e2a06f', shade: '#b97967', snout: '#f2e4c8',
    ears: path('M20 47V25l17 13 13-11v21', '#e2a06f'),
    tail: path('M79 59h12l9-13h11v16l-10 12H83z', '#e2a06f') + patch('M99 48h10v13l-9 6-5-8z', '#f2e4c8'),
    marks: patch('M37 86h9v7h-9zm31 0h8v7h-8z', '#926367'),
  }),
  horse: mount({ coat: '#c79172', shade: '#996b61', ears: horseEars, mane: horseMane, tail: horseTail,
    trim: hoofMarks('#93685f'), faceMark: patch('M26 36h7v17h-7z', ivory) }),
  donkey: mount({ coat: '#c2b3b1', shade: '#8e818e', ears: 'M25 38V17h8l4 17 4-18h8v26z', mane: horseMane,
    tail: 'M91 56h9v19h6v12H95V71h-4z', trim: hoofMarks('#918391'), faceMark: patch('M19 58h14v11H19z', ivory) }),
  mule: mount({ coat: '#c4a07e', shade: '#897478', ears: 'M24 37V20h8l5 12 5-14h7v22z', mane: horseMane,
    tail: horseTail, trim: hoofMarks('#897478') + pack('#b3c5b5', '#dacca8') }),
  camel: mount({ ...camel, trim: pack('#b4cbb2', '#dbc19a') }),
  llama: mount({ ...llama, trim: path('M52 50h25v20H52z', '#e2aeae') + path('M57 55h15m-10 6h6', 'none', '#f5dbaf') }),
  'trader-llama': mount({ ...llama, coat: '#e9d7bd', trim: pack('#9cabc6', '#efd393') +
    patch('M49 77h34v5H49z', '#dcb275') }),
  panda: quadruped({
    coat: '#f5ede0', shade: '#8c8190', snout: '#e9dcd5',
    ears: path('M18 43V32h12v11m14 0V30h13v17', '#8c8190'), tail: path('M87 59h13v11H88z', '#8c8190'),
    marks: patch('M36 76h10v16H36zm31 0h9v16h-9z', '#8c8190'),
    headMarks: patch('M33 43h12v12H33z', '#8c8190'), eyeColor: '#fff3df',
  }),
  bee: wing(path('M50 54 31 45V28h18l14 22m0 1 5-22h19v17L72 56', '#dbe8e8')) +
    path('M31 49h53l11 11v18L84 90H31L20 78V62z', '#ecd08c') +
    patch('M52 51h10v37H52zm22 0h10v37H74z', '#a47862') + path('M95 67h10v8H95', '#a47862') +
    eye(33, 66) + path('M31 77h8'),
  parrot: path('M68 69h14v15h15v11H75l-10-16z', '#91b4b1') +
    path('M42 47h27l13 13v20L69 92H48L38 78z', '#dda3a0') +
    wing(path('M57 58h25v16L69 85H56z', '#a3b9d1')) +
    face(path('M36 26h25l9 9v22H32V38z', '#d99795') +
      path('M33 39H20v15h16V39z', '#ebcf9d') + patch('M38 35h17v16H38z', '#f4e5d2') + eye(48, 42)),
  ocelot: quadruped({
    coat: '#e3c38c', shade: '#b58a69', snout: '#f0dcab',
    ears: path('M20 45V32h11l6 8 8-10h10v18', '#e3c38c'), tail: path(commonTail, '#caa576'),
    marks: patch('M52 54h7v7h-7zm13 11h7v7h-7zm10-11h7v7h-7zm-22 20h6v5h-6z', '#b38a70'),
  }),
  'polar-bear': quadruped({
    coat: '#f6efdf', shade: '#d3c4c1', snout: '#ece3d8',
    ears: path('M22 41V29h11v11m10 0V28h11v17', '#f6efdf'), tail: path('M88 57h10v12H88z', '#e6dacd'),
    muzzle: path('M12 53h24v17H17l-5-6z', '#ede3d8') + eye(18, 58),
    marks: path('M51 51h27l10 9v16H51', '#f6efdf') + patch('M61 72h24v5H61z', '#e9dccd'),
  }),
  goat: quadruped({
    coat: '#ece1c9', shade: '#b0a198', snout: '#d5c1a7',
    ears: path('M23 42V24h10v14m8 1V18h10v27m-6 0h15v10H47', '#b6a49a'),
    tail: path('M85 54h12V39h9v18L92 70z', '#ece1c9'),
    muzzle: path('M15 54h21v15h-6v13h-9V68h-6z', '#dbcbb3'),
  }),
  armadillo: path('M20 75h-9v12h22m46-4v11h10V81', '#ba8c7b') +
    path('M23 61h8V43h12V31h38v8h13v13h8v31H26z', '#d6a78c') +
    path('M45 33v17H36v18m24-35v17H50v21m26-34v15H65v21', 'none', '#a67c78') +
    face(path('M86 59h14v8h8v16H87z', '#edc4a3') + eye(96, 69)),
  bat: wing(path('M50 53 37 33H17v27h10v15h15v13l13-11m11-24 13-20h20v27H89v15H75v13L62 77', '#a493af')) +
    face(path('M42 64V38h10l7 11 7-11h10v27l-8 13H50z', '#b5a2b5') + eye(51, 60) + eye(66, 60)),
  mooshroom: quadruped({
    coat: '#cb8c89', shade: '#ac6f73', snout: '#efd5c1',
    ears: path('M22 43V32h9v11m14-1V29h11v18', ivory), tail: path(commonTail, '#ac6f73'),
    marks: path('M60 47V36m20 13V34m-29 5V29h7v-7h13v17zm24-2V25h7v-8h13v20z', '#d39598') +
      patch('M61 27h6v6h-6zm24-5h6v6h-6zM66 55h12v11H66z', ivory),
  }),
  sniffer: path('M26 76h13v20H24zm35 0h13v20H60zm24-4h12v20H84z', '#a66e6b') +
    path('M27 41h62l11 12v28H29l-10-12V52z', '#c6897f') +
    path('M29 43V32h15v-8h31v8h17v17h-9v13H50v-8H28z', '#9db988') +
    patch('M50 29h17v10H50zm24 12h15v9H74z', '#bdd0a2') +
    face(path('M22 54h31v24H13V62h9z', '#e1be82') + eye(39, 61) + path('M18 68h8')),
  turtle: wing(path('M46 75 33 94H22V84l11-12m34 4 8 18h11V81l-9-10', '#a9ba8b')) +
    path('M31 62V48h12V36h34v9h12v29H32z', '#aabc8c') +
    path('M44 47h31v22H44z', '#c6c995') + path('M60 48v20m-16-10h31', 'none', '#a3a579') +
    face(path('M81 50h22l7 8v15H86l-5-7z', '#bed0a2') + eye(98, 59)),
  dolphin: path('M17 57h15v-8h25V36h13l7 14 13 8h11V45h9v23H95v12h-9l-7-9H54l-11 14H31l7-15H17z', '#a9c6d5') +
    patch('M23 62h36v7H27z', '#e2e9e1') + eye(43, 56),
  axolotl: path('M81 62h17V49h12v22l-13 9H78z', '#e3abc0') +
    path('M32 65h55v17H73v11H61V82H48v13H36V82h-5z', '#edbed0') +
    face(path('M24 55H13V40h11v7h8V30h10v22m17 1V30h10v15h8v-7h9v19H74', '#c990ad') +
      rect(24, 44, 51, 30, '#efc9d8') + eye(37, 58) + eye(61, 58) + path('M45 64q4 4 8 0')),
  frog: path('M31 74H17v15h22m46-14h17v14H79', '#9db385') +
    face(path('M30 48V36h16v8h28v-8h16v15h8v23L88 87H34L22 76V57z', '#b5c694') +
      patch('M41 68h40v12H41z', '#d9d5a5') + eye(39, 47) + eye(81, 47) + path('M39 64q21 6 42 0')),
  tadpole: path('M60 62h19V46h29v10H90v19H64z', '#b09b8c') +
    path('M24 47h33l12 11v17L56 84H27L17 74V55z', '#c7b29e') + eye(34, 60) + path('M30 70h8'),
  cod: fish({ body: fishBody, fin: fishTail, color: '#d1ad89', accent: '#b3927c',
    marks: patch('M43 48h29v8H43zm13 17h13v8H56z', '#e5cca7') }),
  salmon: fish({ body: 'M19 52h18v-9h38l11 9v17L73 77H34l-15-9z', fin: fishTail, color: '#dca793', accent: '#a1ad99',
    marks: patch('M37 45h35l11 8H37z', '#a7b797') + path('M48 57h22', 'none', '#f1cbbb'), eyeX: 30 }),
  'tropical-fish': fish({ body: 'M24 49h15V36h32l15 15v24L71 86H41V74H24z', fin: fishTail, color: '#e5ac83', accent: '#dfb682',
    marks: patch('M48 38h9v45h-9zm19 0h8v43h-8z', '#f6e8cd'), eyeX: 34 }),
  pufferfish: path('M31 47v-9h13V27h12v10h13v-9h11v13h12v13h11v17H93v12H79v10H66v-9H54v9H41V82H28V69H17V55h14z', '#e6ca91') +
    path('M30 69h59v12H76v9H55v-8H39z', '#efe1b4') + eye(46, 57) + eye(73, 57) + path('M56 68h8'),
  squid: squid('#9ca8bc', '#8394ab', '#f3e8d6'),
  'glow-squid': squid('#8cbcb9', '#a9d9cb', '#fff5c4'),
  nautilus: path('M66 64h30v9h12v10H91v9H77v10H65V83H53z', '#d6a28b') +
    path('M23 40h10V27h42l13 12v43H72v13H41L23 79z', '#e5be9f') +
    path('M42 47h23v24H49V56h10m15-20v13h11m-53 25h11v17', 'none', '#ad7978') + eye(88, 77),
  strider: path('M38 70h12v28h-9v-9h-5zm29 0h13v18h12v10H68z', '#aa7780') +
    face(path('M26 38h12v-9h47v10h11v38H26z', '#d58b90') +
      path('M26 50H16v15h9m71-15h10v15H96', 'none', '#b97a80') + eye(44, 52) + eye(77, 52) + path('M50 64h20')),
  'happy-ghast': ghost(ivory, '#e8d7c7', true),
  allay: wing(path('M47 54 23 38v19l17 16m34-19 23-16v19L80 74', '#d0e8e5')) +
    path('M37 55h46v20H72v19H48V75H37z', '#a6ccd2') +
    face(rect(40, 25, 40, 37, '#b8dadd') + eye(50, 42, '#f8f3dc') + eye(70, 42, '#f8f3dc') + path('M55 51h10')),
  'iron-golem': golem('#d9d9d4', '#b8b7b6', '#a7bb94', '#c4b5ae'),
  'snow-golem': path('M30 70h-9V59H9m79 12h10V59h12', 'none', '#9b7969') +
    rect(30, 54, 60, 43, '#f6efe3', 12) + eye(60, 67) + eye(60, 81) +
    face(path('M37 27h17v-7h10v7h19l7 10v26H32V36z', '#e1ad78') +
      eye(46, 45) + eye(73, 45) + path('M50 55h20m-10-7v8')),
  'copper-golem': golem('#d3a789', '#b38272', '#8fb9a6', '#eac6a0') + path('M56 23V15h13v8', '#b28b77'),
  villager: villager({ shoes: '#99827e', robe: '#bb9077', robeShade: '#a77c6a', seam: '#956e62', sleeves: '#cfa68a', cuff: '#b48a74' }),
  trader: villager({
    shoes: '#8a7b8f', robe: '#627da9', robeShade: '#536c97', seam: '#516483', sleeves: '#7d94bd', cuff: '#647fa9',
    hood: path('M41 47V22l6-6h29l6 6v25h-6V29h-6v-4H50v4h-4v18z', '#7c94bd') +
      path('M46 30v-4h5v-4h18v4h7v4', 'none', '#e7bd83'),
    trim: path('M44 79v11h9m22-11v11h-9M33 63h14m29 0h10', 'none', '#e9c48c'),
  }),
};
