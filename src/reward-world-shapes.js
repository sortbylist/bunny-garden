export const ink = '#786272';
export const path = (drawing, fill = 'none', stroke = ink) => `<path d="${drawing}" fill="${fill}" stroke="${stroke}"/>`;
export const patch = (drawing, fill) => path(drawing, fill, 'none');
export const rect = (x, y, width, height, fill, radius = 3) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${fill}"/>`;
export const eye = (x, y, color = ink, radius = 2.6) => `<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}" stroke="none"/>`;
export const face = drawing => `<g class="world-face">${drawing}</g>`;
export const wing = drawing => `<g class="world-wing">${drawing}</g>`;

export function bowstring(start, middle, end, drawn) {
  const cord = `M${start} L${middle} L${end}`;
  return `<path class="world-cord" d="${cord}" fill="none" stroke="#98818b" stroke-width="2" style="--cord-rest:path('${cord}');--cord-drawn:path('M${start} L${drawn} L${end}')"/>`;
}

export function quadruped({ coat, shade, snout = shade, ears, tail, marks = '', headMarks = '', muzzle, eyeColor }) {
  return tail + path('M36 72h12v18H35zm42 0h13v17H77z', shade) +
    path('M32 48h49l10 9v21H78v16H66V79H47v15H35V80H27V59z', coat) + marks +
    face(ears + path('M21 37h25l8 8v21l-8 8H20l-5-6V46z', coat) +
      (muzzle || path('M16 54h22v17H20l-4-5z', snout)) + headMarks + eye(38, 49, eyeColor));
}

export function mount({ coat, shade, ears, mane, tail, trim = '', faceMark = '', camel = false }) {
  const body = camel
    ? 'M29 56h20l8-14h19l11 12h8v23H84v19H72V77H48v19H36V77H27z'
    : 'M29 50h57l10 10v17H84v19H72V77H48v19H36V77H27z';
  return path(tail, shade) + path('M42 73h13v16H43zm40 0h14v16H83z', shade) +
    path(body, coat) + trim +
    face(path(mane, shade) + path(ears, coat) + path('M27 34h20v25H38v13H16V54h7z', coat) +
      patch('M17 56h16v14H17z', shade) + faceMark + eye(34, 44));
}

export function fish({ body, fin, color, accent, marks = '', eyeX = 36, eyeY = 57 }) {
  return path(fin, accent) + path(body, color) + marks + eye(eyeX, eyeY);
}

export function spritePerson({ skin, tunic, trim, hair = '', detail = '', eyes, held = '', rightHand = rect(74, 66, 12, 12, skin) }) {
  return path('M47 78h13v19H45zm15 0h13l3 19H63z', trim) +
    path('M36 55h47v19H73v12H46V73H35z', tunic) +
    rect(34, 66, 12, 12, skin) + rightHand +
    face(rect(41, 28, 37, 31, skin, 4) + hair +
      (eyes || eye(51, 43) + eye(67, 43)) + path('M56 51h8')) + detail + held;
}
