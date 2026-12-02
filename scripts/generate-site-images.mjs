import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const publicDir = new URL('../public/', import.meta.url);
const bunny = await readFile(new URL('bunny.svg', publicDir), 'utf8');

function bunnyAtSize(size) {
  return bunny.replace('<svg ', `<svg width="${size}" height="${size}" `);
}

function squareIcon(size, padding = 0) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
    <rect width="100" height="100" fill="#f9d6df"/>
    <g transform="translate(${padding} ${padding})">${bunnyAtSize(100 - padding * 2)}</g>
  </svg>`;
}

const cover = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#fff9f3"/>
  <circle cx="12" cy="49" r="208" fill="#f9d6df"/>
  <circle cx="1198" cy="617" r="226" fill="#dcebe2"/>
  <circle cx="169" cy="480" r="22" fill="#f5e5cb"/>
  <circle cx="1039" cy="158" r="28" fill="#f4e4f2"/>
  <g fill="#d98ba4">
    <path d="M388 179 Q389 198 408 199 Q389 200 388 219 Q387 200 368 199 Q387 198 388 179Z"/>
    <circle cx="424" cy="107" r="5"/>
  </g>
  <g fill="#85af9d">
    <path d="M814 106 Q815 122 831 123 Q815 124 814 140 Q813 124 797 123 Q813 122 814 106Z"/>
    <circle cx="845" cy="182" r="6"/>
  </g>
  <g transform="translate(485 75)">${bunnyAtSize(230)}</g>
  <g text-anchor="middle" font-family="Microsoft YaHei, PingFang SC, Noto Sans CJK SC, sans-serif" fill="#514550">
    <text x="600" y="410" font-size="68" font-weight="700" letter-spacing="4">小兔学习乐园</text>
    <text x="600" y="478" font-size="30" letter-spacing="2">语文 · 数学 · 英语</text>
  </g>
</svg>`;

function faviconFile(icons) {
  const entrySize = 16;
  const directory = Buffer.alloc(6 + icons.length * entrySize);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(icons.length, 4);

  let imageOffset = directory.length;
  for (const [index, [size, png]] of icons.entries()) {
    const entry = 6 + index * entrySize;
    directory[entry] = size;
    directory[entry + 1] = size;
    directory.writeUInt16LE(1, entry + 4);
    directory.writeUInt16LE(32, entry + 6);
    directory.writeUInt32LE(png.length, entry + 8);
    directory.writeUInt32LE(imageOffset, entry + 12);
    imageOffset += png.length;
  }
  return Buffer.concat([directory, ...icons.map(([, png]) => png)]);
}

const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  async function render(svg, width, height = width, omitBackground = false) {
    await page.setViewportSize({ width, height });
    await page.setContent(`<!doctype html><body style="margin:0">${svg}</body>`);
    await page.evaluate(() => document.fonts.ready);
    return page.screenshot({ omitBackground });
  }

  const icons = [];
  for (const size of [16, 32, 48]) {
    icons.push([size, await render(bunnyAtSize(size), size, size, true)]);
  }
  const icon32 = icons.find(([size]) => size === 32)[1];
  await writeFile(new URL('favicon.ico', publicDir), faviconFile(icons));
  await writeFile(new URL('favicon-32.png', publicDir), icon32);

  for (const [filename, size, padding] of [
    ['apple-touch-icon.png', 180, 0],
    ['icon-192.png', 192, 0],
    ['icon-512.png', 512, 0],
    ['icon-maskable-512.png', 512, 14],
  ]) {
    await writeFile(new URL(filename, publicDir), await render(squareIcon(size, padding), size));
  }
  await writeFile(new URL('share-cover.png', publicDir), await render(cover, 1200, 630));
} finally {
  await browser.close();
}
