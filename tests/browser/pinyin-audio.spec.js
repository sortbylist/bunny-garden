import { expect, test } from '@playwright/test';

function testRecording() {
  const sampleRate = 8000;
  const dataSize = sampleRate * 2;
  const wav = Buffer.alloc(44 + dataSize);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(dataSize, 40);
  return wav;
}

const audioPath = '**/audio/pinyin-test.wav';
const manifest = { files: { 'syllable:a1': '/audio/pinyin-test.wav' } };
const recording = testRecording();

test('拼音卡预加载读音，等待中连点只播一次，播完可以离线重听', async ({ page, context }) => {
  await page.route('**/audio/manifest.json', route => route.fulfill({ json: manifest }));
  await page.addInitScript(() => {
    const NativeAudio = window.Audio;
    window.pinyinEvents = [];
    window.Audio = class extends NativeAudio {
      constructor(path) {
        super(path);
        if (path.endsWith('/pinyin-test.wav')) {
          this.addEventListener('playing', () => window.pinyinEvents.push('playing'));
          this.addEventListener('ended', () => window.pinyinEvents.push('ended'));
        }
      }
    };
  });
  let releaseDownload;
  const download = new Promise(resolve => { releaseDownload = resolve; });
  let requests = 0;
  await page.route(audioPath, async route => {
    requests++;
    if (requests !== 1) return route.abort();
    await download;
    await route.fulfill({ contentType: 'audio/wav', body: recording });
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const button = page.locator('.primary-audio');
  const status = page.locator('[data-pinyin-audio-note]');
  await expect.poll(() => requests).toBe(1);
  try {
    await expect(status).not.toHaveText('正在准备读音…');
    await button.click();
    await expect(status).toHaveText('正在准备读音…');
    await expect(button).toHaveAttribute('aria-busy', 'true');
    await page.locator('.pinyin-display').click();
    await button.click();
    await expect(status).toHaveText('正在准备读音…');
  } finally {
    releaseDownload();
  }
  const events = () => page.evaluate(() => window.pinyinEvents);
  await expect.poll(events).toEqual(['playing', 'ended']);
  await expect(button).toHaveAttribute('aria-busy', 'false');
  await expect(status).not.toHaveText('正在准备读音…');
  await context.setOffline(true);
  await button.click();
  await expect.poll(events).toEqual(['playing', 'ended', 'playing', 'ended']);
  expect(requests).toBe(1);
});

test('拼音清单或读音加载失败后可在原卡重试', async ({ page }) => {
  let releaseManifest;
  const manifestFailure = new Promise(resolve => { releaseManifest = resolve; });
  let manifestRequests = 0;
  await page.route('**/audio/manifest.json', async route => {
    manifestRequests++;
    if (manifestRequests !== 1) return route.fulfill({ json: manifest });
    await manifestFailure;
    await route.fulfill({ status: 503 });
  });
  let audioRequests = 0;
  await page.route(audioPath, route => {
    audioRequests++;
    return audioRequests === 1 ? route.abort() : route.fulfill({ contentType: 'audio/wav', body: recording });
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const button = page.locator('.primary-audio');
  try {
    await button.click();
    await expect(button).toHaveAttribute('aria-busy', 'true');
  } finally {
    releaseManifest();
  }
  await expect(page.locator('#toast')).toContainText('读音暂时加载失败');
  await button.click();
  await expect(page.locator('#toast')).toContainText('读音没有播放成功');
  await expect(button).toHaveAttribute('aria-busy', 'false');
  await button.click();
  await expect(button).toHaveClass(/playing/);
  expect(manifestRequests).toBe(2);
  expect(audioRequests).toBe(2);
});
