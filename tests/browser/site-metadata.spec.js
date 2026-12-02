import { expect, test } from '@playwright/test';

test.use({ javaScriptEnabled: false });

async function expectPng(request, url, width, height) {
  const response = await request.get(url);
  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('image/png');
  const image = await response.body();
  expect(image.toString('hex', 0, 8)).toBe('89504e470d0a1a0a');
  expect(image.readUInt32BE(16)).toBe(width);
  expect(image.readUInt32BE(20)).toBe(height);
}

test('learning page exposes its card and shortcut metadata without JavaScript', async ({ page, request }) => {
  await page.goto('./');
  const meta = (property) => page.locator(`head meta[property="${property}"]`);
  await expect(meta('og:title')).toHaveAttribute('content', '小兔学习乐园');
  await expect(meta('og:description')).toHaveAttribute('content', /语文、数学和英语/);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
  const siteUrl = new URL(await meta('og:url').getAttribute('content'), page.url());
  const cover = new URL(await meta('og:image').getAttribute('content'), page.url());
  expect(cover.href).toBe(new URL('share-cover.png', siteUrl).href);
  await expectPng(request, new URL(cover.pathname, page.url()).href, 1200, 630);

  const manifestUrl = new URL(await page.locator('link[rel="manifest"]').getAttribute('href'), page.url());
  const response = await request.get(manifestUrl.href);
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  expect(manifest.short_name).toBe('小兔学习乐园');
  expect(new URL(manifest.start_url, manifestUrl).href).toBe(page.url());
  expect(new URL(manifest.scope, manifestUrl).href).toBe(page.url());
  expect(manifest.icons.map(({ sizes, purpose = 'any' }) => [sizes, purpose])).toEqual([
    ['192x192', 'any'],
    ['512x512', 'any'],
    ['512x512', 'maskable'],
  ]);
  for (const icon of manifest.icons) {
    const [width, height] = icon.sizes.split('x').map(Number);
    await expectPng(request, new URL(icon.src, manifestUrl).href, width, height);
  }
});

test('learning and review pages serve desktop and Safari icon fallbacks', async ({ page, request }) => {
  for (const path of ['./', './audio-review/']) {
    await page.goto(path);
    const iconUrl = async (selector) => new URL(await page.locator(selector).getAttribute('href'), page.url()).href;
    await expectPng(request, await iconUrl('link[rel="apple-touch-icon"][sizes="180x180"]'), 180, 180);
    await expectPng(request, await iconUrl('link[rel="icon"][type="image/png"]'), 32, 32);
    for (const [selector, expectedType] of [
      ['link[rel="icon"][type="image/svg+xml"]', /image\/svg\+xml/],
      ['link[rel="icon"][sizes="16x16 32x32 48x48"]', /image\/(x-icon|vnd\.microsoft\.icon)/],
    ]) {
      const response = await request.get(await iconUrl(selector));
      expect(response.ok()).toBe(true);
      expect(response.headers()['content-type']).toMatch(expectedType);
    }
  }
});
