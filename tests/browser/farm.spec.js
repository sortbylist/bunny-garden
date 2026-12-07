import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { defaultState } from '../../src/engine.js';
import { applyFarmAction, farmHabitats, farmSpecies } from '../../src/farm/farm.js';
import { initializeRewards } from '../../src/rewards.js';
import { seedStoredState, storedDocument } from './helpers.js';

const byAction = (page, action) => page.locator(`[data-action="${action}"]`);
const entry = (page, species) => page.locator(`[data-species="${species}"]`);
const guideCard = (page, species) => page.locator(`.farm-species-card[data-id="${species}"]`);
const openEntry = (page, species) => guideCard(page, species).click();
const backToGuide = page => byAction(page, 'farm-guide-back').click();
const adoption = (page, species) => page.locator(`.farm-adopt[data-id="${species}"]`);
const resident = (page, species) => page.locator(`.farm-page .farm-creature[data-id="${species}"]`);
const residentName = (page, species) => resident(page, species).locator('.farm-resident-name');
const residentBody = (page, species) => resident(page, species).locator('.farm-resident-body');
const frog = 'black-spotted-frog';
const exitFarm = page => byAction(page, 'farm-exit').click();
const enter = (page, habitat = 'pond') => page.locator(`[data-action="farm-enter"][data-id="${habitat}"]`).click();
const guide = page => byAction(page, 'farm-guide').click();
const closeGuide = page => page.getByRole('button', { name: '关闭弹窗' }).click();
const importFile = (page, text) => page.locator('#backup-file').setInputFiles({
  name: 'farm.json', mimeType: 'application/json', buffer: Buffer.from(text),
});

async function seed(page, stars) {
  const state = defaultState();
  initializeRewards(state);
  state.rewards.totals.stars = stars;
  await seedStoredState(page, state);
  await page.goto('/');
}

async function expectGrowth(page, from, to, name) {
  const animation = page.locator('.farm-animation');
  await expect(animation).toHaveAttribute('data-transition', `${from}-${to}`);
  await expect(page.locator('.farm-status')).toHaveText('成长+1，成长星-1');
  await expect(page.locator(`.farm-panorama .farm-growth-from[data-stage="${from}"]`)).toHaveCount(1);
  const arrival = page.locator(`.farm-panorama .farm-creature[data-stage="${to}"]`);
  const arrivalSize = await arrival.evaluate(element => {
    element.dataset.testArrival = '';
    const figure = element.querySelector('.farm-figure');
    return [figure.offsetWidth, figure.offsetHeight];
  });
  await expect(animation).toHaveCount(0, { timeout: 7500 });
  await expect(arrival).toHaveAttribute('data-test-arrival', '');
  const finished = await arrival.evaluate(element => {
    const figure = element.querySelector('.farm-figure');
    return { size: [figure.offsetWidth, figure.offsetHeight], left: element.style.left, top: element.style.top };
  });
  expect(finished).toEqual({ size: arrivalSize, left: '', top: '' });
  await expect(page.locator('.farm-status')).toHaveText(`${name} · 已获取`);
}

function sampleTransforms(part, phases) {
  return part.evaluate((element, phases) => {
    const [motion] = element.getAnimations();
    const { duration } = motion.effect.getTiming();
    motion.pause();
    const transforms = phases.map(phase => {
      motion.currentTime = duration * phase;
      return getComputedStyle(element).transform;
    });
    motion.play();
    return transforms;
  }, phases);
}

test('池塘三种伙伴从领养到最终形态，自动播放完整画面并可原样回放', async ({ page }) => {
  test.setTimeout(65000);
  await seed(page, 24);
  await byAction(page, 'reward-rules').first().click();
  await expect(page.locator('.stars-total strong')).toHaveText('24');
  await byAction(page, 'farm-open').filter({ hasText: '去农场' }).click();
  await expect(page).toHaveURL(/#farm$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByLabel('农场地图，可左右浏览')).toBeVisible();
  await enter(page);
  await expect(page.locator('.farm-creature[data-unadopted]')).toHaveCount(3);
  await expect(resident(page, frog).locator('.farm-figure')).toHaveCSS('animation-name', 'none');
  await guide(page);
  await expect(page.getByRole('button', { name: '可领养', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await openEntry(page, frog);
  const frogRow = entry(page, frog);
  await expect(frogRow.getByText(/领养 2 星/)).toBeVisible();
  const tadpolePreview = frogRow.locator('[data-stage="tadpole"] .farm-form-picture');
  await expect(frogRow.getByText(/靠尾巴游动/)).toBeVisible();
  await tadpolePreview.hover();
  await expect(tadpolePreview.locator('farm-tadpole')).toHaveCSS('animation-name', 'farm-tail');
  await expect(tadpolePreview.locator('canvas')).toBeVisible();
  const frogPreview = frogRow.locator('[data-stage="young-frog"] .farm-form-picture');
  const frogSprite = frogPreview.locator('.farm-frog-pose');
  await expect(frogSprite.locator('.farm-frog-frame')).toHaveCount(2);
  await expect(frogSprite.locator('image').first()).toHaveAttribute('href', /\/farm\/frog-hop\.webp$/);
  await expect(frogSprite.locator('[data-pose="crouch"]')).toHaveCSS('visibility', 'visible');
  await frogPreview.hover();
  await expect(frogPreview.locator('.farm-figure')).toHaveCSS('animation-name', 'farm-hop');
  await expect(frogPreview.locator('.farm-pose')).toHaveCSS('animation-name', 'farm-hop-poses');
  const seekHop = time => frogPreview.locator('.farm-figure').evaluate((figure, time) => {
    for (const animation of figure.getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = time;
    }
  }, time);
  await seekHop(2000);
  await expect(frogPreview.locator('[data-pose="flight"]')).toHaveCSS('visibility', 'visible');
  await expect(frogPreview.locator('[data-pose="crouch"]')).toHaveCSS('visibility', 'hidden');
  for (const time of [2600, 2950, 8000]) {
    await seekHop(time);
    await expect(frogSprite.locator('[data-pose="crouch"]')).toHaveCSS('visibility', 'visible');
    await expect(frogSprite.locator('[data-pose="flight"]')).toHaveCSS('visibility', 'hidden');
  }
  await expect(frogPreview.locator('img')).toHaveCount(0);
  await expect(byAction(frogRow, 'farm-adopt')).toHaveCount(0);
  await backToGuide(page);
  await openEntry(page, 'mallard');
  const duckRow = entry(page, 'mallard');
  const duckPreview = duckRow.locator('[data-stage="duckling"] .farm-form-picture');
  await duckPreview.hover();
  const duckPreviewBody = duckPreview.locator('.farm-float-body');
  await expect(duckPreviewBody).toHaveCSS('animation-name', 'farm-float');
  await expect(duckPreviewBody).toHaveAttribute('viewBox', '0 0 376 380');
  await expect(duckPreviewBody).toHaveCSS('mask-image', 'none');
  await expect(duckPreviewBody.locator('image')).toHaveAttribute('href', /\/farm\/duckling\.webp$/);
  await expect(duckRow.getByText(/领养 4 星/)).toBeVisible();
  await backToGuide(page);
  await openEntry(page, frog);
  await byAction(frogRow, 'farm-locate').click();
  const tip = resident(page, frog).locator('.farm-care');
  const name = residentName(page, frog);
  const guideMark = name.locator('.farm-guide-mark');
  await expect(name).toHaveText('黑斑蛙（蝌蚪）');
  await expect(guideMark).toBeVisible();
  await expect(tip.locator('progress')).toHaveCount(0);
  await expect(page.locator('.star-counter b')).toHaveText('24');
  await expect(resident(page, frog).locator('.farm-resident-actions button')).toHaveText(['领养（2 星）']);
  await residentBody(page, frog).click();
  await expect(resident(page, frog)).toHaveAttribute('data-action-hint', '');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.star-counter b')).toHaveText('24');
  await guideMark.click();
  await expect(frogRow.locator('.farm-guide-intro')).toContainText('深色斑纹');
  await closeGuide(page);
  await expect(name).toBeFocused();
  await adoption(page, frog).click();
  await expect(page.locator('.star-counter-wrap > [data-star-delta]')).toHaveText('-2');
  await expect(resident(page, frog).locator('.farm-figure')).toHaveCSS('animation-name', 'farm-tail');
  await expect(tip).toBeHidden();
  await expect(guideMark).toBeVisible();
  await name.click({ force: true });
  await expect(frogRow.locator('.farm-guide-intro')).toBeVisible();
  await closeGuide(page);
  await residentBody(page, frog).click({ force: true });
  await expect(tip.locator('[data-care-count]')).toHaveText('0/6');
  await expect(byAction(tip, 'farm-care')).toHaveText('喂食');
  await expect(tip).not.toContainText(/还差|下一形态|看介绍|星/);
  await adoption(page, 'lotus').click();
  await adoption(page, 'mallard').click();
  await guide(page);
  await openEntry(page, frog);
  await expect(frogRow.locator('.farm-acquired')).toHaveCount(1);
  await expect(page.getByRole('dialog')).not.toContainText('可用成长星');
  await expect(page.locator('.star-counter b')).toHaveText('15');
  await byAction(frogRow, 'farm-locate').click();
  const tadpole = page.locator('.farm-creature[data-stage="tadpole"]');
  const tail = tadpole.locator('canvas');
  const figure = tadpole.locator('.farm-figure');
  await expect(figure).toHaveCSS('animation-name', 'farm-tail');
  const seekTail = time => figure.evaluate(async (element, time) => {
    const [wag] = element.getAnimations();
    wag.pause();
    wag.currentTime = time;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, time);
  await seekTail(0);
  await expect(tail).toBeVisible();
  const pixels = () => tail.evaluate(canvas => {
    const { width, height } = canvas;
    const context = canvas.getContext('2d');
    const head = Math.ceil(width * .65);
    const silhouette = (left, size) => context.getImageData(left, 0, size, height).data
      .filter((value, index) => index % 4 === 3).map(alpha => Number(alpha > 128)).join('');
    return {
      body: silhouette(head, width - head),
      tail: silhouette(0, Math.floor(width * .4)),
    };
  });
  const firstFrame = await pixels();
  for (const time of [140, 280, 420]) {
    await seekTail(time);
    const frame = await pixels();
    expect(frame.body).toBe(firstFrame.body);
    expect(frame.tail).not.toBe(firstFrame.tail);
  }
  await seekTail(560);
  expect(await pixels()).toEqual(firstFrame);
  await expect(figure).toHaveCSS('transform', 'none');
  await figure.evaluate(element => element.getAnimations()[0].play());
  const liveScene = page.locator('.farm-page .farm-scene');
  const initialPosition = await liveScene.evaluate(element => element.scrollLeft);
  await tadpole.evaluate(element => { element.dataset.testOrigin = ''; });
  const feed = byAction(page, 'farm-care');
  await feed.click({ force: true });
  await expect(tip.locator('[data-care-count]')).toHaveText('1/6');
  await expect(tadpole.locator('.farm-care-glow')).toBeVisible();
  for (let count = 0; count < 5; count++) await feed.click({ force: true });
  await expect(tip.locator('[data-care-count]')).toHaveText('6/6');
  expect((await storedDocument(page)).profile.farm.adopted[frog].stage).toBe('young-frog');
  await expect(page.locator('.farm-growth-from')).toHaveAttribute('data-test-origin', '');
  await expect(page.locator('.farm-growth-to .farm-pose')).toHaveCSS('animation-name', 'farm-hop-poses');
  await expectGrowth(page, 'tadpole', 'young-frog', '小青蛙');
  await expect(residentName(page, frog)).toHaveText('黑斑蛙');
  await expect(residentName(page, frog)).toHaveAccessibleName('黑斑蛙，已完全长大，打开图鉴');
  await expect(residentName(page, frog).locator('.farm-guide-mark')).toBeVisible();
  await expect(byAction(tip, 'farm-care')).toHaveCount(0);
  await expect(page.locator('.farm-creature[data-stage="young-frog"] .farm-figure')).toHaveCSS('animation-name', 'farm-hop');
  await expect(page.locator('.farm-creature[data-stage="young-frog"]')).toBeInViewport();
  const finalPosition = await liveScene.evaluate(element => element.scrollLeft);
  const panoramaWidth = await liveScene.evaluate(element => element.scrollWidth);
  expect(finalPosition).toBeGreaterThan(initialPosition);
  expect(finalPosition - initialPosition).toBeLessThan(panoramaWidth * .15);
  const liveSize = await liveScene.boundingBox();
  await residentBody(page, frog).click({ force: true });
  await expect(tip.getByRole('status')).toHaveText('已完全长大：黑斑蛙（小青蛙）');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(tip).toBeHidden({ timeout: 2800 });
  await guideMark.click({ force: true });
  await expect(frogRow.locator('.farm-guide-intro')).toBeVisible();
  const replay = byAction(frogRow, 'farm-replay');
  await replay.click();
  const replayScene = page.locator('.farm-replay-scene .farm-scene');
  expect(await replayScene.boundingBox()).toEqual(liveSize);
  await expect(page.locator('.farm-animation')).toBeVisible();
  await expect(replayScene.locator('.farm-growth-from')).toHaveAttribute('data-stage', 'tadpole');
  await expect(replayScene.locator('.farm-growth-to .farm-frog-pose image').first()).toHaveAttribute('href', /\/farm\/frog-hop\.webp$/);
  await expect(page.locator('.farm-animation')).toBeHidden({ timeout: 7500 });
  await expect(page.getByRole('dialog', { name: '成长图鉴' })).toBeVisible();
  await expect(replay).toBeFocused();
  expect(await liveScene.evaluate(element => element.scrollLeft)).toBe(finalPosition);
  expect((await storedDocument(page)).profile.farm.spent).toBe(15);
  await backToGuide(page);
  await openEntry(page, 'lotus');
  await byAction(entry(page, 'lotus'), 'farm-locate').click();
  await feed.click({ force: true });
  await feed.click({ force: true });
  await expectGrowth(page, 'lotus-leaves', 'lotus-flower', '开花');
  await feed.click({ force: true });
  await feed.click({ force: true });
  await expectGrowth(page, 'lotus-flower', 'lotus-pod', '莲蓬');
  await guide(page);
  await openEntry(page, 'mallard');
  await byAction(entry(page, 'mallard'), 'farm-locate').click();
  const duck = resident(page, 'mallard');
  const duckling = duck.locator('.farm-float-body');
  await expect(duckling).toHaveCSS('animation-name', 'farm-float');
  await expect(duckling).toHaveAttribute('viewBox', '0 0 376 380');
  await expect(duckling).toHaveCSS('mask-image', /^linear-gradient\(/);
  await expect(duckling.locator('image')).toHaveAttribute('href', /\/farm\/duckling\.webp$/);
  await expect(duckling.locator('image')).toHaveCSS('clip-path', 'inset(0px) view-box');
  await expect(duck.locator('.farm-float-ripple').first()).toHaveCSS('animation-name', 'farm-water');
  expect(await sampleTransforms(duckling, [0, .5, 1])).toEqual([
    'matrix(1, 0, 0, 1, 0, 0)', 'matrix(1, 0, 0, 1, 0, 5)', 'matrix(1, 0, 0, 1, 0, 0)',
  ]);
  await expect(duck.locator('.farm-actor')).toHaveCSS('transform', 'none');
  for (let count = 0; count < 5; count++) await feed.click({ force: true });
  await expectGrowth(page, 'duckling', 'mallard', '成年绿头鸭');
  await expect(duck).toHaveCSS('--y', '65.7%');
  const adult = duck.locator('.farm-step-body');
  await expect(adult).toHaveCSS('animation-name', 'farm-step-bob');
  const phases = [.07, .195, .55, 1];
  const [nearLift, nearPlanted, nearRest, nearEnd] = await sampleTransforms(duck.locator('[data-step-side="near"]'), phases);
  const [farPlanted, farLift, farRest, farEnd] = await sampleTransforms(duck.locator('[data-step-side="far"]'), phases);
  const stationary = /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/;
  expect(nearLift).not.toMatch(stationary);
  expect(farLift).not.toMatch(stationary);
  for (const transform of [nearPlanted, nearRest, nearEnd, farPlanted, farRest, farEnd]) {
    expect(transform).toMatch(stationary);
  }
  await expect(duck.locator('.farm-figure')).toHaveCSS('transform', 'none');
  await expect(duck.locator('.farm-actor')).toHaveCSS('transform', 'none');
  await expect(residentName(page, 'mallard')).toHaveText('绿头鸭');
  await residentBody(page, 'mallard').click({ force: true });
  await expect(duck.locator('.farm-care').getByRole('status')).toHaveText('已完全长大：绿头鸭（成年绿头鸭）');
  await guide(page);
  await expect(page.locator('.star-counter b')).toHaveText('0');
  await openEntry(page, 'mallard');
  const adultPreview = duckRow.locator('.farm-stage[data-stage="mallard"] .farm-form-picture');
  await adultPreview.hover();
  await expect(adultPreview.locator('[data-step-side="near"]')).toHaveCSS('animation-name', 'farm-step');
  await closeGuide(page);
  await page.getByRole('button', { name: '返回农场地图' }).click();
  await expect(page.getByLabel('农场地图，可左右浏览')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.farm-page')).toHaveCount(0);
  await byAction(page, 'reward-rules').first().click();
  await expect(page.locator('.stars-total')).toHaveText('可用 0 颗成长星');
  expect((await storedDocument(page)).profile.rewards.totals.stars).toBe(24);
});

test('成长图鉴用按钮筛选最终形态卡片，窄屏竖向阅读后恢复列表位置', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await seed(page, 5);
  await page.goto('/#farm');
  await enter(page);
  await adoption(page, frog).click();
  await guide(page);
  const dialog = page.getByRole('dialog', { name: '成长图鉴' });
  const book = dialog.locator('.farm-book');
  const habitat = dialog.getByRole('group', { name: '栖息地' });
  const status = dialog.getByRole('group', { name: '领养状态' });
  await expect(habitat.getByRole('button', { name: '池塘与岸边' })).toHaveAttribute('aria-pressed', 'true');
  await habitat.getByRole('button', { name: '全部' }).click();
  await expect(habitat.getByRole('button', { name: '全部' })).toHaveAttribute('aria-pressed', 'true');
  await expect(habitat.getByRole('button', { name: '池塘与岸边' })).toHaveAttribute('aria-pressed', 'false');
  await status.getByRole('button', { name: '已领养' }).click();
  await expect(dialog.locator('.farm-species-card')).toHaveCount(1);
  await expect(guideCard(page, frog).locator('[data-form="young-frog"]')).toBeVisible();
  const search = dialog.getByRole('searchbox');
  await search.fill('荷');
  await expect(dialog.getByText('没有找到符合条件的生物。')).toBeVisible();
  const available = status.getByRole('button', { name: '可领养' });
  await available.click();
  const lotusCard = guideCard(page, 'lotus');
  await expect(dialog.locator('.farm-species-card')).toHaveCount(1);
  await expect(lotusCard.locator('[data-form="lotus-pod"] img')).toHaveAttribute('src', /\/lotus-pod\.webp$/);
  await lotusCard.focus();
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('heading', { name: '荷花', exact: true })).toBeFocused();
  const route = dialog.getByRole('list', { name: '成长过程' });
  await expect(route.getByRole('heading')).toHaveText(['长叶', '开花', '莲蓬']);
  await expect(route.getByText(/长长的叶柄/)).toBeVisible();
  await expect(route.getByText(/长花梗/)).toBeVisible();
  const pod = route.getByText(/每个小孔/);
  await pod.scrollIntoViewIfNeeded();
  await expect(pod).toBeInViewport();
  expect(await book.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  expect(await book.evaluate(element => element.scrollWidth)).toBe(await book.evaluate(element => element.clientWidth));
  const heights = await route.getByRole('listitem').evaluateAll(stages => stages.map(stage => stage.offsetTop));
  expect(heights[0]).toBeLessThan(heights[1]);
  expect(heights[1]).toBeLessThan(heights[2]);
  const stages = await route.getByRole('listitem').evaluateAll(items => items.map(item => {
    const picture = item.querySelector('.farm-form-picture');
    const figure = picture.querySelector('.farm-figure').getBoundingClientRect();
    const text = item.querySelector('.farm-stage-content').getBoundingClientRect();
    return {
      centerX: figure.x + figure.width / 2,
      centerOffset: figure.y + figure.height / 2 - text.y - text.height / 2,
      arrowAbove: Boolean(picture.querySelector('.farm-stage-arrival svg')),
      lineBelow: getComputedStyle(picture, '::after').content !== 'none',
    };
  }));
  for (const [index, stage] of stages.entries()) {
    expect(stage.centerX).toBeCloseTo(stages[0].centerX, 0);
    expect(Math.abs(stage.centerOffset)).toBeLessThan(1);
    expect(stage.arrowAbove).toBe(index > 0);
    expect(stage.lineBelow).toBe(index < stages.length - 1);
  }
  await backToGuide(page);
  await expect(search).toHaveValue('荷');
  await expect(available).toHaveAttribute('aria-pressed', 'true');
  await expect(lotusCard).toBeFocused();

  await search.clear();
  await status.getByRole('button', { name: '全部' }).click();
  const duckCard = guideCard(page, 'mallard');
  await duckCard.scrollIntoViewIfNeeded();
  const listScroll = await book.evaluate(element => element.scrollTop);
  expect(listScroll).toBeGreaterThan(0);
  await openEntry(page, 'mallard');
  await backToGuide(page);
  await expect(duckCard).toBeFocused();
  expect(await book.evaluate(element => element.scrollTop)).toBe(listScroll);
  await page.keyboard.press('Escape');
  await expect(byAction(page, 'farm-guide')).toBeFocused();
});

test('悬停图鉴卡片播放成熟形态动效，移开停止并遵循系统动效偏好', async ({ page }) => {
  await seed(page, 0);
  await page.goto('/#farm');
  await guide(page);
  const frogCard = guideCard(page, frog);
  const lotusCard = guideCard(page, 'lotus');
  const duckCard = guideCard(page, 'mallard');
  const frogPose = frogCard.locator('.farm-frog-pose');
  const lotusPose = lotusCard.locator('[data-form="lotus-pod"]');
  const duckPose = duckCard.locator('.farm-step-body');
  for (const pose of [frogPose, lotusPose, duckPose]) await expect(pose).toHaveCSS('animation-name', 'none');

  await frogCard.getByText('黑斑蛙').hover();
  await expect(frogPose).toHaveCSS('animation-name', 'farm-hop-poses');
  await lotusCard.getByText('荷花').hover();
  await expect(lotusPose).toHaveCSS('animation-name', 'farm-sway');
  await expect(frogPose).toHaveCSS('animation-name', 'none');
  await duckCard.getByText('绿头鸭').hover();
  await expect(duckPose).toHaveCSS('animation-name', 'farm-step-bob');
  await expect(lotusPose).toHaveCSS('animation-name', 'none');
  await page.getByRole('searchbox').hover();
  await expect(duckPose).toHaveCSS('animation-name', 'none');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await duckCard.getByText('绿头鸭').hover();
  await expect(duckPose).toHaveCSS('animation-name', 'none');
});

test('窄屏、零余额、减少动态效果和完整备份使用同一份农场记录', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page, 5);
  await page.locator('.my-menu-toggle').click();
  await byAction(page, 'farm-open').filter({ hasText: '我的农场' }).click();
  await enter(page);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const scene = await page.locator('.farm-scene').boundingBox();
  expect(scene).toMatchObject({ x: 0, width: 390 });
  expect(scene.height).toBeGreaterThan(390);
  const back = page.getByRole('button', { name: '返回农场地图' });
  const backBox = await back.boundingBox();
  const resetBox = await byAction(page, 'farm-reset').boundingBox();
  const guideBox = await byAction(page, 'farm-guide').boundingBox();
  expect(backBox.y).toBe(resetBox.y);
  expect(guideBox.y).toBe(resetBox.y);
  expect(Math.min(backBox.height, resetBox.height, guideBox.height)).toBeGreaterThanOrEqual(44);
  expect(backBox.x + backBox.width).toBeLessThan(resetBox.x);
  expect(resetBox.x + resetBox.width).toBeLessThan(guideBox.x);
  const hint = page.locator('.farm-pan-hint');
  const staticDuck = resident(page, 'mallard').locator('.farm-float-body');
  await expect(staticDuck).toBeVisible();
  await expect(staticDuck).toHaveCSS('animation-name', 'none');
  await expect(hint).toHaveText('左右滑动');
  await expect(hint.locator('svg')).toBeVisible();
  await expect(hint).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  const hintBox = await hint.boundingBox();
  expect(hintBox.y).toBeGreaterThanOrEqual(resetBox.y + resetBox.height);
  const touch = await page.context().newCDPSession(page);
  await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 270, y: 400 }] });
  for (const x of [252, 232, 212, 192]) {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: 400 }] });
  }
  const measureScroll = () => page.locator('.farm-scene').evaluate(element => element.scrollLeft);
  await expect.poll(measureScroll).toBeGreaterThan(5);
  expect(await measureScroll()).toBeLessThan(120);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await touch.detach();
  await expect(hint).toHaveCount(0);
  await page.clock.install();
  await back.click();
  await enter(page);
  await expect(hint).toBeVisible();
  await page.clock.runFor(3500);
  await expect(hint).toHaveCount(0);
  await byAction(page, 'mobile-menu').first().click();
  await expect(page.locator('#app')).toHaveClass(/mobile-open/);
  await page.keyboard.press('Escape');
  await expect(page.locator('#app')).not.toHaveClass(/mobile-open/);
  await guide(page);
  await page.locator('[data-farm-search]').fill('荷花');
  await expect(page.locator('.farm-species-card')).toHaveCount(1);
  await openEntry(page, 'lotus');
  await byAction(entry(page, 'lotus'), 'farm-locate').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.farm-care:visible')).toHaveCount(0);
  await residentName(page, 'lotus').click();
  await expect(residentName(page, 'lotus')).toHaveText('荷花（长叶）');
  await expect(entry(page, 'lotus').locator('.farm-guide-intro')).toBeVisible();
  await closeGuide(page);
  await expect(page.locator('.star-counter b')).toHaveText('5');
  await adoption(page, 'lotus').click();
  await residentBody(page, 'lotus').click();
  const tip = resident(page, 'lotus').locator('.farm-care');
  await expect(byAction(tip, 'farm-care')).toHaveText('浇水');
  await residentBody(page, 'lotus').click();
  await expect(byAction(tip, 'farm-care')).toHaveCSS('filter', /drop-shadow/);
  await expect(tip.locator('[data-care-count]')).toHaveText('0/2');
  const bubble = await tip.boundingBox();
  expect(bubble.x).toBeGreaterThanOrEqual(12);
  expect(bubble.x + bubble.width).toBeLessThanOrEqual(378);
  await byAction(page, 'farm-care').click();
  await expect(tip.locator('[data-care-count]')).toHaveText('1/2');
  await byAction(page, 'farm-care').click();
  await expect(page.locator('.farm-animation')).toHaveCount(0);
  await expect(page.locator('.farm-status')).toHaveText('开花 · 已获取 · 成长+1，成长星-1');
  await byAction(page, 'farm-care').click();
  await expect(tip.locator('.farm-care-status')).toHaveText('还差 1 颗成长星。');
  await page.reload();
  await expect(page).toHaveURL(/#farm$/);
  await expect(page.getByLabel('农场地图，可左右浏览')).toBeVisible();
  await guide(page);
  await openEntry(page, 'lotus');
  await expect(entry(page, 'lotus').locator('.farm-acquired')).toHaveCount(2);
  await expect(entry(page, 'lotus').locator('progress')).toHaveAttribute('value', '0');
  await expect(byAction(entry(page, 'lotus'), 'farm-replay')).toBeHidden();
  await closeGuide(page);
  await page.setViewportSize({ width: 320, height: 568 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.setViewportSize({ width: 390, height: 780 });
  await exitFarm(page);
  await page.locator('.my-menu-toggle').click();
  await byAction(page, 'menu-settings').click();
  const downloadPromise = page.waitForEvent('download');
  await byAction(page, 'export-backup').click();
  const download = await downloadPromise;
  const text = await readFile(await download.path(), 'utf8');
  const snapshot = JSON.parse(text);
  expect(snapshot.data.profile.farm).toEqual({
    spent: 5,
    adopted: { lotus: { stage: 'lotus-flower', progress: 0 } },
    spending: [
      { type: 'adopt', speciesId: 'lotus', stars: 3, time: expect.any(Number) },
      { type: 'care', speciesId: 'lotus', stars: 1, time: expect.any(Number) },
      { type: 'care', speciesId: 'lotus', stars: 1, time: expect.any(Number) },
    ],
  });
  await importFile(page, text);
  await page.getByRole('button', { name: '取消，返回设置' }).click();
  expect((await storedDocument(page)).profile.farm).toEqual(snapshot.data.profile.farm);
  snapshot.data.profile.farm.spent = 10;
  await importFile(page, JSON.stringify(snapshot));
  await expect(page.locator('#backup-error')).not.toBeEmpty();
  expect((await storedDocument(page)).profile.farm).toEqual(JSON.parse(text).data.profile.farm);
  await byAction(page, 'reset-confirm').click();
  await byAction(page, 'reset-all').click();
  expect((await storedDocument(page)).profile.farm).toBeUndefined();
  await page.locator('.my-menu-toggle').click();
  await byAction(page, 'menu-settings').click();
  await importFile(page, text);
  await Promise.all([page.waitForEvent('load'), byAction(page, 'confirm-import').click()]);
  expect((await storedDocument(page)).profile.farm).toEqual(JSON.parse(text).data.profile.farm);
});

test('农场返回键恢复原页面，直接打开农场地址也能返回学习乐园', async ({ page }) => {
  await page.goto('/#my-favorites');
  await page.locator('.my-menu-toggle').click();
  await byAction(page, 'farm-open').click();
  await expect(page).toHaveURL(/#farm$/);
  await exitFarm(page);
  await expect(page).toHaveURL(/#my-favorites$/);
  await expect(page.locator('.my-menu-toggle')).toBeFocused();

  await page.goto('/#farm');
  await expect(page.getByLabel('农场地图，可左右浏览')).toBeVisible();
  await exitFarm(page);
  await expect(page).toHaveURL('/');
  await expect(page.locator('.farm-page')).toHaveCount(0);
});

test('池塘铺满公共导航下方，可连续拖动，关书后留在当前位置', async ({ page }) => {
  await page.goto('/#farm');
  const sidebar = await page.getByRole('complementary', { name: '学科导航' }).boundingBox();
  const header = await page.locator('.topbar').boundingBox();
  await enter(page);
  const viewport = page.locator('.farm-scene');
  const box = await viewport.boundingBox();
  const { width, height } = page.viewportSize();
  expect(box).toEqual({ x: sidebar.width, y: header.height, width: width - sidebar.width, height: height - header.height });
  await expect(viewport).toHaveCSS('scrollbar-width', 'none');
  await expect(viewport).toHaveCSS('scroll-snap-type', 'none');
  await expect(viewport).toHaveCSS('mask-composite', /intersect/);
  await expect(page.locator('.farm-creature[data-unadopted]')).toHaveCount(3);
  await expect(page.locator('.farm-care:visible')).toHaveCount(0);
  await expect(page.getByText('左右滑动', { exact: false })).toBeVisible();
  const guideBox = await byAction(page, 'farm-guide').boundingBox();
  expect(guideBox.y - box.y).toBeGreaterThanOrEqual(24);
  expect(box.x + box.width - guideBox.x - guideBox.width).toBeGreaterThanOrEqual(24);
  const scroll = () => viewport.evaluate(element => element.scrollLeft);
  const { x, y } = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 63, y, { steps: 10 });
  await page.mouse.up();
  await expect.poll(scroll).toBe(63);
  await page.mouse.wheel(0, 37);
  await expect.poll(scroll).toBe(100);
  await guide(page);
  await expect(page.getByRole('dialog', { name: '成长图鉴' })).toBeVisible();
  await closeGuide(page);
  await expect(byAction(page, 'farm-guide')).toBeFocused();
  expect(await scroll()).toBe(100);
  await byAction(page, 'collapse').click();
  expect(await scroll()).toBe(100);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
  await page.getByRole('button', { name: '返回农场地图' }).click();
  await expect(byAction(page, 'farm-enter').and(page.locator('[data-id="pond"]'))).toBeFocused();
  await enter(page);
  expect(await scroll()).toBe(100);
  await byAction(page, 'subject').filter({ hasText: '数学' }).click();
  await expect(page.locator('.farm-page')).toHaveCount(0);
});

test('农场地图保留桌面和手机各自的卡片宽度，单卡居中，多卡可横滑', async ({ page }) => {
  await seed(page, 0);
  await page.goto('/#farm');
  const map = page.locator('.farm-map');
  const measure = () => map.evaluate(element => {
    const card = element.firstElementChild.getBoundingClientRect();
    const mapBounds = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return {
      width: card.width,
      height: card.height,
      toolbarHeight: document.querySelector('.topbar').getBoundingClientRect().height,
      verticalPadding: parseFloat(style.paddingTop) + parseFloat(style.paddingBottom),
      contentWidth: element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
      centerOffset: (card.left + card.right - mapBounds.left - mapBounds.right) / 2,
      overflow: element.scrollWidth - element.clientWidth,
      pageWidth: document.documentElement.scrollWidth,
    };
  });
  const viewports = [
    { width: 1440, height: 500, scrolls: false },
    { width: 1440, height: 1100, scrolls: true },
    { width: 980, height: 800, scrolls: true },
    { width: 390, height: 640, scrolls: true },
    { width: 390, height: 800, scrolls: true },
    { width: 320, height: 800, scrolls: true },
  ];
  const laterCards = map.locator('button:not(:first-child)');
  for (const { width, height, scrolls } of viewports) {
    await page.setViewportSize({ width, height });
    const layout = await measure();
    expect(layout.height).toBeCloseTo(height - layout.toolbarHeight - layout.verticalPadding, 1);
    if (width <= 760) {
      expect(layout.width).toBeCloseTo(layout.contentWidth * .82, 1);
    } else {
      expect(layout.width / layout.height).toBeCloseTo(3 / 4, 3);
    }
    expect(layout.overflow > 0).toBe(scrolls);
    expect(layout.pageWidth).toBe(width);
    if (width <= 760) {
      const nextCard = await laterCards.first().boundingBox();
      const mapBounds = await map.boundingBox();
      expect(nextCard.x).toBeLessThan(mapBounds.x + mapBounds.width);
    }
  }
  await map.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => map.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
  await laterCards.evaluateAll(cards => {
    for (const card of cards) card.hidden = true;
  });
  const singleCardLayout = await measure();
  expect(singleCardLayout.centerOffset).toBeCloseTo(0, 1);
  expect(singleCardLayout.overflow).toBe(0);
});

test('总地图使用独立缩略图，三个栖息地使用等宽全景', async ({ page }) => {
  await seed(page, 0);
  await page.goto('/#farm');
  const covers = page.locator('.farm-map-stop img');
  await expect(covers).toHaveCount(3);
  const coverAssets = await covers.evaluateAll(images => Promise.all(images.map(async image => {
    await image.decode();
    return { path: new URL(image.src).pathname, width: image.naturalWidth, height: image.naturalHeight };
  })));
  expect(coverAssets).toEqual(['pond', 'flower-field', 'woodland'].map(id => ({
    path: `/farm/${id}-cover.webp`, width: 540, height: 720,
  })));

  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 780 }]) {
    await page.setViewportSize(viewport);
    const widths = [];
    for (const habitat of ['pond', 'flower-field', 'woodland']) {
      await enter(page, habitat);
      const panorama = page.locator('.farm-panorama');
      await expect(panorama).toHaveCSS('background-image', /^url\(/);
      widths.push(await panorama.evaluate(async element => {
        const background = getComputedStyle(element).backgroundImage;
        const image = new Image();
        image.src = background.slice(5, -2);
        await image.decode();
        return {
          imageRatio: image.naturalWidth / image.naturalHeight,
          width: element.offsetWidth,
          viewportWidth: element.closest('.farm-scene').clientWidth,
        };
      }));
      await page.getByRole('button', { name: '返回农场地图' }).click();
    }
    for (const { imageRatio, width, viewportWidth } of widths) {
      expect(imageRatio).toBeCloseTo(3, 2);
      expect(width).toBe(widths[0].width);
      expect(width).toBeGreaterThan(viewportWidth);
    }
  }
});

test('慢网约一秒后显示实际画面下载比例，再次进入时直接使用已加载的画面', async ({ page }) => {
  await seed(page, 0);
  await page.goto('/#farm');
  await expect.poll(() => page.locator('.farm-map-stop img').evaluateAll(images => images.every(image => image.complete))).toBe(true);
  const network = await page.context().newCDPSession(page);
  await network.send('Network.enable');
  await network.send('Network.setCacheDisabled', { cacheDisabled: true });
  await network.send('Network.emulateNetworkConditions', {
    offline: false, latency: 100, downloadThroughput: 100 * 1024, uploadThroughput: -1,
  });
  await enter(page);
  const progress = page.getByRole('progressbar', { name: '栖息地画面加载进度' });
  await expect(progress).toBeHidden();
  await expect(progress).toBeVisible();
  const percent = await progress.evaluate(element => element.value);
  expect(percent).toBeGreaterThan(0);
  expect(percent).toBeLessThan(100);
  await expect.poll(() => progress.evaluate(element => element.value)).toBeGreaterThan(percent);
  await expect(page.locator('.farm-panorama')).toHaveCSS('background-image', /^url\(/, { timeout: 10000 });
  await expect(progress).toHaveCount(0);
  await page.getByRole('button', { name: '返回农场地图' }).click();
  const requests = [];
  page.on('request', request => {
    if (request.url().endsWith('/farm/pond.webp')) requests.push(request);
  });
  await enter(page);
  await expect(page.locator('.farm-panorama')).toHaveCSS('background-image', /^url\(/);
  await expect(page.locator('.farm-panorama-status')).toHaveCount(0);
  expect(requests).toHaveLength(0);
});

test('栖息地画面加载失败后可在原地重试，快速成功时直接显示画面', async ({ page }) => {
  await seed(page, 0);
  await page.goto('/#farm');
  await page.route('**/farm/flower-field-scene-wide.webp', route => route.abort(), { times: 1 });
  await enter(page, 'flower-field');
  const status = page.locator('.farm-panorama-status');
  await expect(status).toContainText('栖息地画面加载失败');
  await status.getByRole('button', { name: '重试' }).click();
  await expect(status).toBeHidden();
  await expect(page.locator('.farm-panorama')).toHaveCSS('background-image', /^url\(/);
  await expect(status).toHaveCount(0);
});

test('窄屏可跨区定位花生和蝉，观察地下形态并继续照料', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page, 21);
  await page.goto('/#farm');
  await enter(page, 'flower-field');
  const scene = page.locator('.farm-scene');
  await expect(scene).toHaveAttribute('data-habitat', 'flower-field');
  await expect(resident(page, 'sunflower')).toHaveCount(1);
  const scrollPosition = () => scene.evaluate(element => element.scrollLeft);
  await page.keyboard.press('ArrowRight');
  await expect.poll(scrollPosition).toBeGreaterThan(0);
  await guide(page);
  await page.locator('[data-farm-search]').fill('花生');
  await openEntry(page, 'peanut');
  await byAction(entry(page, 'peanut'), 'farm-locate').click();
  const peanutPosition = await scrollPosition();
  await expect(resident(page, 'peanut').locator('.farm-soil')).toBeInViewport();
  await adoption(page, 'peanut').click();
  await residentBody(page, 'peanut').click();
  for (let count = 0; count < 6; count++) await byAction(resident(page, 'peanut'), 'farm-care').click();
  await expect(resident(page, 'peanut')).toHaveAttribute('data-stage', 'peanut-pods');
  const underground = resident(page, 'peanut').getByRole('button', { name: '看看地下：花生（地下结荚）' });
  await underground.click();
  await expect(page.getByRole('dialog', { name: '花生 · 地下结荚' }).locator('.farm-soil')).toBeVisible();
  await expect(page.getByRole('dialog')).toContainText('花生种子');
  await page.getByRole('button', { name: '关闭观察' }).click();
  await expect(underground).toBeFocused();

  await guide(page);
  await byAction(page, 'farm-guide-scope').filter({ hasText: '林地' }).click();
  await openEntry(page, 'cicada');
  await byAction(entry(page, 'cicada'), 'farm-locate').click();
  await expect(scene).toHaveAttribute('data-habitat', 'woodland');
  await expect(resident(page, 'cicada').locator('.farm-soil')).toBeInViewport();
  await expect(resident(page, 'cicada').locator('img')).toHaveAttribute('src', /\/cicada-nymph\.webp$/);
  await resident(page, 'cicada').getByRole('button', { name: '看看地下：蝉（地下若虫）' }).click();
  const observation = page.locator('dialog.farm-observation');
  await expect(observation.getByRole('heading')).toHaveText('蝉 · 地下若虫');
  const fit = observation.getByRole('button', { name: '查看全图' });
  const fullSize = observation.getByRole('button', { name: '查看原图 100%' });
  const nymphImage = observation.locator('img');
  const viewport = observation.getByRole('region', { name: /观察图片/ });
  await expect(nymphImage).toHaveAttribute('src', /^blob:/);
  await expect(fullSize).toBeEnabled();
  await expect(observation.getByRole('button', { name: '缩小图片' })).toBeDisabled();
  await expect(viewport).not.toHaveAttribute('data-pannable');
  const fitted = await nymphImage.boundingBox();
  const frame = await viewport.boundingBox();
  expect(fitted.width).toBeLessThan(frame.width);
  expect(fitted.height).toBeLessThan(frame.height);
  expect(fitted.width).toBe(fitted.height);
  const defaultZoom = await observation.locator('output').textContent();
  expect(defaultZoom).toBe(`${Math.round(fitted.width / 1260 * 100)}%`);
  await fullSize.click();
  await expect(observation.locator('output')).toHaveText('100%');
  await expect(nymphImage).toHaveCSS('width', '1260px');
  await expect(nymphImage).toHaveCSS('height', '1260px');
  await expect(viewport).toHaveAttribute('data-pannable', '');
  await fit.click();
  await expect(observation.locator('output')).toHaveText(defaultZoom);
  await expect(viewport).not.toHaveAttribute('data-pannable');
  await observation.getByRole('button', { name: '关闭观察' }).click();
  await adoption(page, 'cicada').click();
  await residentBody(page, 'cicada').click();
  for (let count = 0; count < 3; count++) await byAction(resident(page, 'cicada'), 'farm-care').click();
  await expect(resident(page, 'cicada')).toHaveAttribute('data-stage', 'cicada-adult');
  await expect(resident(page, 'cicada').locator('img')).toHaveAttribute('src', /\/cicada-adult\.webp$/);
  await expect(resident(page, 'cicada').locator('.farm-soil')).toHaveCount(0);
  await expect(page.locator('[data-star-balance]')).toHaveText('0');
  await page.getByRole('button', { name: '返回农场地图' }).click();
  await enter(page, 'flower-field');
  await expect.poll(scrollPosition).toBe(peanutPosition);
});

test('蝉的栖息地和图鉴使用小图，观察只加载当前形态的大图', async ({ page }) => {
  const detailRequests = [];
  page.on('request', request => {
    const name = new URL(request.url()).pathname.split('/').at(-1);
    if (/^cicada-.*-detail\.webp$/.test(name)) detailRequests.push(name);
  });
  await seed(page, 8);
  await page.goto('/#farm');
  await enter(page, 'woodland');
  const cicada = resident(page, 'cicada');
  await adoption(page, 'cicada').click();
  await residentBody(page, 'cicada').click();
  for (let count = 0; count < 3; count++) await byAction(cicada, 'farm-care').click();
  await expect(page.locator('.farm-animation')).toBeVisible();
  await expect(page.locator('.farm-animation')).toHaveCount(0, { timeout: 7500 });
  await expect(cicada.locator('img')).toHaveAttribute('src', /\/cicada-adult\.webp$/);
  await guide(page);
  await expect(guideCard(page, 'cicada').locator('img')).toHaveAttribute('src', /\/cicada-adult\.webp$/);
  await guideCard(page, 'cicada').hover();
  expect(detailRequests).toEqual([]);

  await openEntry(page, 'cicada');
  const details = entry(page, 'cicada');
  const adult = details.locator('.farm-stage[data-stage="cicada-adult"]');
  await expect(details.locator('.farm-stage[data-stage="cicada-nymph"] img')).toHaveAttribute('src', /\/cicada-nymph\.webp$/);
  await expect(adult.locator('img')).toHaveAttribute('src', /\/cicada-adult\.webp$/);
  expect(detailRequests).toEqual([]);
  await adult.getByRole('button', { name: '放大观察：蝉（成蝉）' }).click();
  const viewer = page.locator('dialog.farm-observation');
  await expect(viewer.locator('img')).toHaveAttribute('src', /^blob:/);
  await expect(viewer.getByRole('button', { name: '查看原图 100%' })).toBeEnabled();
  expect(detailRequests).toEqual(['cicada-adult-detail.webp']);
  await page.keyboard.press('Escape');
  await adult.getByRole('button', { name: '重看成长动画：成蝉' }).click();
  const replay = page.locator('.farm-replay-scene .farm-scene');
  await expect(replay.locator('.farm-growth-from img')).toHaveAttribute('src', /\/cicada-nymph\.webp$/);
  await expect(replay.locator('.farm-growth-to img')).toHaveAttribute('src', /\/cicada-adult\.webp$/);
  expect(detailRequests).toEqual(['cicada-adult-detail.webp']);
});

test('观察图片加载失败可重试，慢网显示进度，关闭后取消下载', async ({ page }) => {
  await seed(page, 0);
  await page.goto('/#farm');
  await enter(page, 'woodland');
  await guide(page);
  await openEntry(page, 'cicada');
  const lens = entry(page, 'cicada').getByRole('button', { name: '看看地下：蝉（地下若虫）' });
  await page.route('**/farm/cicada-nymph-detail.webp', route => route.abort(), { times: 1 });
  await lens.click();
  const viewer = page.locator('dialog.farm-observation');
  const status = viewer.locator('.farm-observation-status');
  const progress = status.getByRole('progressbar', { name: '观察图片加载进度' });
  const enlarge = viewer.getByRole('button', { name: '放大图片' });
  await expect(status).toContainText('观察图片加载失败');
  await expect(enlarge).toBeDisabled();
  const network = await page.context().newCDPSession(page);
  await network.send('Network.enable');
  await network.send('Network.setCacheDisabled', { cacheDisabled: true });
  await network.send('Network.emulateNetworkConditions', {
    offline: false, latency: 100, downloadThroughput: 48 * 1024, uploadThroughput: -1,
  });
  await status.getByRole('button', { name: '重试' }).click();
  await expect(status).toBeHidden();
  await expect(progress).toBeVisible();
  const percent = await progress.evaluate(element => element.value);
  expect(percent).toBeGreaterThan(0);
  expect(percent).toBeLessThan(100);
  await expect.poll(() => progress.evaluate(element => element.value)).toBeGreaterThan(percent);
  await expect(status).toHaveCount(0, { timeout: 10000 });
  await expect(enlarge).toBeEnabled();
  await expect(viewer.locator('img')).toHaveJSProperty('naturalWidth', 1260);
  await page.keyboard.press('Escape');

  const adultLens = entry(page, 'cicada').getByRole('button', { name: '放大观察：蝉（成蝉）' });
  const isAdultImage = request => request.url().endsWith('/cicada-adult-detail.webp');
  const started = page.waitForRequest(isAdultImage);
  const cancelled = page.waitForEvent('requestfailed', { predicate: isAdultImage });
  await adultLens.click();
  await started;
  await viewer.getByRole('button', { name: '关闭观察' }).click();
  expect((await cancelled).failure().errorText).toContain('ERR_ABORTED');
  await expect(adultLens).toBeFocused();
});

test('所有形态的高清图按需加载，窄屏打开时显示完整画面', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const detailRequests = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (/\/farm\/.+-detail\.webp$/.test(path)) detailRequests.push(path.split('/').at(-1));
  });
  await seed(page, 0);
  await page.goto('/#farm');
  for (const habitat of farmHabitats) {
    await enter(page, habitat.id);
    await expect(page.locator('.farm-panorama .farm-creature')).toHaveCount(
      farmSpecies.filter(species => species.habitat === habitat.id).length);
    await page.getByRole('button', { name: '返回农场地图' }).click();
  }
  await guide(page);
  await expect(page.locator('.farm-species-card')).toHaveCount(farmSpecies.length);
  for (const species of farmSpecies) {
    await openEntry(page, species.id);
    await expect(entry(page, species.id).locator('.farm-stage')).toHaveCount(species.stages.length);
    await backToGuide(page);
  }
  expect(detailRequests).toEqual([]);

  const viewer = page.locator('dialog.farm-observation');
  const viewport = viewer.getByRole('region', { name: /观察图片/ });
  const image = viewer.locator('img');
  for (const species of farmSpecies) {
    await openEntry(page, species.id);
    for (const stage of species.stages) {
      const requestCount = detailRequests.length;
      const lens = entry(page, species.id).locator(`.farm-stage[data-stage="${stage.id}"] .farm-observe`);
      await lens.click();
      await expect(viewer.getByRole('button', { name: '放大图片' })).toBeEnabled();
      await expect(image).toHaveAttribute('src', /^blob:/);
      await expect(viewport).not.toHaveAttribute('data-pannable');
      const frame = await viewport.boundingBox();
      const picture = await image.boundingBox();
      expect(picture.width).toBeLessThanOrEqual(frame.width);
      expect(picture.height).toBeLessThanOrEqual(frame.height);
      expect(detailRequests.slice(requestCount)).toEqual([`${stage.id}-detail.webp`]);
      if (stage.id === 'cicada-adult') {
        await expect(viewer.locator('output')).toHaveText(/^(?:1\d|2[0-4])%$/);
        await expect(viewer.getByRole('button', { name: '缩小图片' })).toBeDisabled();
      }
      await page.keyboard.press('Escape');
      await expect(viewer).toHaveCount(0);
    }
    await backToGuide(page);
  }
});

test('场景和图鉴用同一放大观察卡，关闭后保留图鉴位置和焦点', async ({ page }) => {
  await seed(page, 0);
  await page.goto('/#farm');
  await enter(page, 'flower-field');
  const balance = page.locator('[data-star-balance]');
  const lens = resident(page, 'sunflower').getByRole('button', { name: '放大观察：向日葵（幼苗）' });
  await lens.click();
  const viewer = page.locator('dialog.farm-observation');
  await expect(viewer).toBeVisible();
  await expect(viewer.getByText('放大示意', { exact: true })).toBeVisible();
  await expect(viewer.locator('img')).toHaveJSProperty('naturalWidth', 924);
  await expect(viewer.getByRole('button', { name: '查看原图 100%' })).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(lens).toBeFocused();
  await expect(balance).toHaveText('0');

  await page.route('**/farm/sunflower-seedling-detail.webp', route => route.fulfill({
    path: 'public/farm/sunflower-seedling.webp', contentType: 'image/webp',
  }), { times: 1 });
  await lens.click();
  await expect(viewer.locator('output')).toHaveText('100%');
  await expect(viewer.getByRole('button', { name: '查看原图 100%' })).toBeHidden();
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 390, height: 780 });
  await guide(page);
  await openEntry(page, 'lime-swallowtail');
  const book = page.locator('.farm-book');
  const guideDialog = page.locator('dialog.farm-book-dialog');
  const dialogSkin = element => {
    const surface = getComputedStyle(element);
    const heading = getComputedStyle(element.querySelector('.dialog-heading'));
    return [surface.backgroundColor, surface.borderColor, surface.borderRadius, surface.boxShadow, heading.padding, heading.borderBottom];
  };
  const sharedSkin = await guideDialog.evaluate(dialogSkin);
  const chrysalis = entry(page, 'lime-swallowtail').locator('[data-stage="swallowtail-chrysalis"].farm-stage');
  await expect(chrysalis.locator('img')).toHaveAttribute('src', /\/swallowtail-chrysalis\.webp$/);
  const guideLens = chrysalis.getByRole('button', { name: '放大观察：柑橘凤蝶（蛹）' });
  await guideLens.scrollIntoViewIfNeeded();
  const position = await book.evaluate(element => element.scrollTop);
  const detailRequest = page.waitForRequest(request => request.url().endsWith('/swallowtail-chrysalis-detail.webp'));
  await guideLens.click();
  await detailRequest;
  await expect(viewer.getByRole('heading')).toHaveText('柑橘凤蝶 · 蛹');
  await expect(viewer.locator('img')).toHaveAttribute('src', /^blob:/);
  await expect.poll(() => viewer.locator('img').evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
  expect(await viewer.evaluate(dialogSkin)).toEqual(sharedSkin);
  const shrink = viewer.getByRole('button', { name: '缩小图片' });
  const enlarge = viewer.getByRole('button', { name: '放大图片' });
  const zoom = viewer.locator('output');
  const viewport = viewer.getByRole('region', { name: /观察图片/ });
  const image = viewer.locator('img');
  await expect(shrink).toBeEnabled();
  await expect(viewport).not.toHaveAttribute('data-pannable');
  await viewer.getByRole('button', { name: '查看原图 100%' }).click();
  await expect(zoom).toHaveText('100%');
  const original = await image.boundingBox();
  const frame = await viewport.boundingBox();
  const controls = await viewer.getByRole('group', { name: '图片缩放' }).boundingBox();
  expect([original.width, original.height]).toEqual([696, 1200]);
  expect(Math.abs(original.y + original.height / 2 - frame.y - frame.height / 2)).toBeLessThanOrEqual(1);
  expect(Math.abs(original.x + original.width / 2 - frame.x - frame.width / 2)).toBeLessThanOrEqual(1);
  expect(controls.y).toBeGreaterThanOrEqual(frame.y + frame.height);
  await expect(viewport).toHaveCSS('scrollbar-width', 'none');
  const scrollPosition = () => viewport.evaluate(element => [element.scrollLeft, element.scrollTop]);
  const [, initialY] = await scrollPosition();
  await viewport.press('ArrowDown');
  await expect.poll(async () => (await scrollPosition())[1]).toBe(initialY + 40);
  await page.mouse.move(frame.x + frame.width / 2, frame.y + frame.height / 2);
  await page.mouse.wheel(0, -100);
  await expect(zoom).toHaveText('125%');
  const [beforeX, beforeY] = await scrollPosition();
  await page.mouse.down();
  await page.mouse.move(frame.x + frame.width / 2 - 24, frame.y + frame.height / 2 - 32, { steps: 4 });
  await page.mouse.up();
  await expect.poll(scrollPosition).toEqual([beforeX + 24, beforeY + 32]);
  await page.mouse.wheel(0, 100);
  await expect(zoom).toHaveText('100%');
  for (let step = 0; step < 6; step++) await enlarge.click();
  await expect(zoom).toHaveText('250%');
  await expect(enlarge).toBeDisabled();
  await expect(enlarge).toBeFocused();
  expect((await image.boundingBox()).height).toBe(original.height * 2.5);
  const canScroll = await viewport.evaluate(element => {
    element.scrollTo(element.scrollWidth, element.scrollHeight);
    return element.scrollTop > 0 && element.scrollLeft > 0;
  });
  expect(canScroll).toBe(true);
  for (let step = 0; step < 9; step++) await shrink.click();
  await expect(zoom).toHaveText('25%');
  expect((await image.boundingBox()).height).toBe(original.height * .25);
  await expect.poll(scrollPosition).toEqual([0, 0]);
  await expect(shrink).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(viewer).toHaveCount(0);
  await expect(book).toBeVisible();
  await expect(guideLens).toBeFocused();
  expect(await book.evaluate(element => element.scrollTop)).toBe(position);
});

test('凤蝶先展示蛹，再免费自动羽化，图鉴能重看两段成长', async ({ page }) => {
  const species = 'lime-swallowtail';
  await seed(page, 10);
  await page.clock.install();
  await page.goto('/#farm');
  await enter(page, 'flower-field');
  await adoption(page, species).click();
  await residentBody(page, species).click();
  for (let count = 0; count < 4; count++) await byAction(resident(page, species), 'farm-care').click();
  const animation = page.locator('.farm-animation');
  await page.clock.runFor(4200);
  await expect(animation).toHaveCount(0);
  await expect(resident(page, species)).toHaveAttribute('data-stage', 'swallowtail-chrysalis');
  await expect(resident(page, species).locator('[data-action="farm-care"]')).toHaveCount(0);
  await expect(page.locator('.farm-status')).toHaveText('蛹 · 已获取');
  const pending = (await storedDocument(page)).profile.farm;
  expect(pending.adopted[species]).toMatchObject({ stage: 'swallowtail-chrysalis', readyAt: expect.any(Number) });
  const remaining = pending.adopted[species].readyAt - await page.evaluate(() => Date.now());
  expect(remaining).toBeGreaterThan(3000);
  await page.clock.runFor(remaining + 100);
  await expect(animation).toHaveAttribute('data-transition', 'swallowtail-chrysalis-swallowtail-adult');
  await page.clock.runFor(4200);
  await expect(page.locator('.farm-status')).toHaveText('成蝶 · 已获取');
  const mature = (await storedDocument(page)).profile.farm;
  expect(mature).toEqual({ ...pending, adopted: { [species]: { stage: 'swallowtail-adult', progress: 0 } } });
  await expect(page.locator('[data-star-balance]')).toHaveText('0');
  await residentName(page, species).click();
  const details = entry(page, species);
  await expect(details.locator('.farm-acquired')).toHaveCount(3);
  await expect(details.getByText('自动羽化 · 花费 0 星')).toBeVisible();
  const replay = byAction(details, 'farm-replay');
  for (const [index, transition] of ['swallowtail-caterpillar-swallowtail-chrysalis', 'swallowtail-chrysalis-swallowtail-adult'].entries()) {
    await replay.nth(index).click();
    await expect(animation).toHaveAttribute('data-transition', transition);
    await page.clock.runFor(4200);
    await expect(replay.nth(index)).toBeFocused();
  }
  expect((await storedDocument(page)).profile.farm).toEqual(mature);
});

test('凤蝶蛹期可刷新接续，切到其他栖息地时成熟记录照常保存', async ({ page }) => {
  const species = 'lime-swallowtail';
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page, 10);
  await page.clock.install();
  await page.goto('/#farm');
  await enter(page, 'flower-field');
  await adoption(page, species).click();
  await residentBody(page, species).click();
  for (let count = 0; count < 4; count++) await byAction(resident(page, species), 'farm-care').click();
  const pending = (await storedDocument(page)).profile.farm;
  expect(pending.adopted[species].stage).toBe('swallowtail-chrysalis');
  await page.reload();
  await page.clock.runFor(400);
  expect((await storedDocument(page)).profile.farm).toEqual(pending);
  await enter(page, 'woodland');
  await page.clock.runFor(4000);
  await expect(page.locator('.farm-scene')).toHaveAttribute('data-habitat', 'woodland');
  expect((await storedDocument(page)).profile.farm).toEqual({
    ...pending, adopted: { [species]: { stage: 'swallowtail-adult', progress: 0 } },
  });
});

test('地图展示三个栖息地，测试成长星可以重复领取并在池塘使用', async ({ page }) => {
  await seed(page, 0);
  await page.goto('/#farm');
  await expect(page.getByRole('button', { name: '池塘与岸边' })).toBeEnabled();
  await expect(page.getByRole('button', { name: '花田与菜地' })).toBeEnabled();
  await expect(page.getByRole('button', { name: '林地' })).toBeEnabled();
  await expect(page.locator('.farm-map-stop:visible')).toHaveCount(3);
  for (const image of await page.locator('.farm-map-stop:visible img').all()) {
    await expect.poll(() => image.evaluate(element => element.naturalWidth)).toBeGreaterThan(0);
  }
  await guide(page);
  await openEntry(page, frog);
  const frogRow = entry(page, frog);
  await byAction(frogRow, 'farm-locate').click();
  await adoption(page, frog).click();
  await expect(page.locator('.farm-care-status')).toHaveText('还差 2 颗成长星。');
  const counter = page.locator('.star-counter');
  await counter.click();
  const links = page.locator('.farm-star-links');
  const farmLink = byAction(links, 'farm-open');
  const collectionLink = byAction(links, 'reward-collection');
  const stars = byAction(links.locator('.farm-star-actions'), 'claim-farm-test-stars');
  await expect(farmLink).toBeVisible();
  await expect(stars).toBeVisible();
  expect((await collectionLink.boundingBox()).x).toBeLessThan((await farmLink.boundingBox()).x);
  expect((await stars.boundingBox()).x).toBeGreaterThan((await farmLink.boundingBox()).x);
  expect((await stars.boundingBox()).y).toBe((await farmLink.boundingBox()).y);
  expect((await page.locator('.reward-rule-list').boundingBox()).y).toBeLessThan((await links.boundingBox()).y);
  await expect(page.locator('.stars-total')).toHaveText('可用 0 颗成长星');
  await byAction(links, 'reward-collection').click();
  await expect(page.getByRole('dialog', { name: '我的奖励收藏册' })).toBeVisible();
  await closeGuide(page);
  await counter.click();
  await stars.click();
  await expect(page.locator('.farm-test-stars-status')).toHaveText('已领取 100 颗成长星。');
  await expect(page.locator('.stars-total strong')).toHaveText('100');
  await expect(page.locator('.star-counter-wrap > [data-star-delta]')).toHaveText('+100');
  await stars.click();
  await expect(page.locator('.stars-total strong')).toHaveText('200');
  await expect(page.locator('.reward-ledger').getByText('农场测试领取')).toHaveCount(2);
  await closeGuide(page);
  await adoption(page, frog).click();
  await residentBody(page, frog).click({ force: true });
  await byAction(page, 'farm-care').click({ force: true });
  await expect(page.locator('.star-counter-wrap > [data-star-delta]')).toHaveText('-1');
  await expect(page.locator('.star-counter b')).toHaveText('197');
  await page.reload();
  await counter.click();
  await expect(page.locator('.stars-total strong')).toHaveText('197');
  const ledger = page.locator('.reward-ledger');
  await expect(ledger.locator('summary')).toHaveText('近期获得 200 星 · 近期使用 3 星');
  await expect(ledger.locator('li strong')).toHaveText(['给黑斑蛙喂食', '领养黑斑蛙', '农场测试领取', '农场测试领取']);
  await expect(ledger.locator('li b')).toHaveText(['-1', '-2', '+100', '+100']);
});

test('重置栖息地清除领养与成长记录，重新领养付费后可再看成长动画', async ({ page }) => {
  await seed(page, 12);
  await page.goto('/#farm');
  await enter(page);
  await guide(page);
  await openEntry(page, 'lotus');
  const lotus = entry(page, 'lotus');
  await byAction(lotus, 'farm-locate').click();
  await adoption(page, 'lotus').click();
  await residentBody(page, 'lotus').click({ force: true });
  const water = byAction(page, 'farm-care');
  await water.click({ force: true });
  await water.click({ force: true });
  await expectGrowth(page, 'lotus-leaves', 'lotus-flower', '开花');
  const reset = byAction(page, 'farm-reset');
  await expect(byAction(page.locator('.farm-scene-actions'), 'farm-reset')).toBeVisible();
  await reset.click();
  await page.getByRole('button', { name: '取消', exact: true }).click();
  await expect(page.locator('.farm-creature[data-stage="lotus-flower"]')).toHaveCount(1);
  await reset.click();
  await byAction(page, 'farm-reset-confirm').click();
  await expect(page.locator('.farm-status')).toHaveText('已重置，可以重新领养。');
  await expect(page.locator('.farm-care:visible')).toHaveCount(0);
  await expect(page.locator('.farm-creature[data-unadopted]')).toHaveCount(3);
  await expect(page.locator('.star-counter b')).toHaveText('7');
  await page.reload();
  expect((await storedDocument(page)).profile.farm).toMatchObject({ spent: 5, adopted: {} });
  await page.locator('.star-counter').click();
  const ledger = page.locator('.reward-ledger');
  await expect(ledger.locator('summary')).toHaveText('近期使用 5 星');
  await expect(ledger.locator('li strong')).toHaveText(['给荷花浇水', '给荷花浇水', '领养荷花']);
  await closeGuide(page);
  await enter(page);
  await guide(page);
  await openEntry(page, 'lotus');
  await expect(lotus.locator('.farm-acquired')).toHaveCount(0);
  await expect(byAction(lotus, 'farm-replay')).toHaveCount(0);
  await byAction(lotus, 'farm-locate').click();
  await adoption(page, 'lotus').click();
  await guide(page);
  await openEntry(page, 'lotus');
  await expect(lotus.locator('.farm-acquired')).toHaveCount(1);
  await closeGuide(page);
  await residentBody(page, 'lotus').click({ force: true });
  await water.click({ force: true });
  await water.click({ force: true });
  await expectGrowth(page, 'lotus-leaves', 'lotus-flower', '开花');
  await expect(page.locator('.star-counter b')).toHaveText('2');
});

test('领养有金光，底部反馈在淡出时收到新提示会重新计时', async ({ page }) => {
  await seed(page, 10);
  await page.goto('/#farm');
  await enter(page);
  await guide(page);
  await openEntry(page, frog);
  await byAction(entry(page, frog), 'farm-locate').click();
  await page.clock.install();
  await adoption(page, frog).click();
  const status = page.locator('.farm-status');
  await expect(status).toHaveText('领养成功，成长星-2');
  await expect(resident(page, frog).locator('.farm-care-glow')).toBeAttached();
  const scene = await page.locator('.farm-content').boundingBox();
  const message = await status.boundingBox();
  expect(message.x + message.width / 2).toBeCloseTo(scene.x + scene.width / 2, 0);
  expect(scene.y + scene.height - message.y - message.height).toBeLessThanOrEqual(48);
  await page.clock.runFor(1600);
  await status.evaluate(element => {
    const [fade] = element.getAnimations();
    fade.pause();
    fade.currentTime = 2900;
  });
  await expect.poll(() => status.evaluate(element => Number(getComputedStyle(element).opacity))).toBeLessThan(.9);
  await residentBody(page, frog).click({ force: true });
  await expect(status).toHaveText('领养成功，成长星-2');
  await byAction(page, 'farm-care').click({ force: true });
  await expect(status).toHaveText('成长+1，成长星-1');
  await expect(status).toHaveCSS('opacity', '1');
  await page.clock.runFor(1600);
  await expect(status).toHaveText('成长+1，成长星-1');
  await page.clock.runFor(1550);
  await expect(status).toBeEmpty();
});

test('栖息地按成长状态悬停提示，照料区延迟收起并支持键盘', async ({ page }) => {
  const state = defaultState();
  initializeRewards(state);
  state.rewards.totals.stars = 20;
  state.farm = applyFarmAction(state.farm, 20, { type: 'adopt', id: frog }).farm;
  for (let count = 0; count < 6; count++) {
    state.farm = applyFarmAction(state.farm, 20, { type: 'care', id: frog, stage: 'tadpole' }).farm;
  }
  state.farm = applyFarmAction(state.farm, 20, { type: 'adopt', id: 'lotus' }).farm;
  await seedStoredState(page, state);
  await page.goto('/#farm');
  await enter(page);
  const scene = page.locator('.farm-scene');
  await scene.evaluate(viewport => {
    viewport.scrollLeft = viewport.querySelector('[data-id="lotus"]').offsetLeft - 125;
  });
  const moveTo = async locator => {
    const { x, y, width, height } = await locator.boundingBox();
    await page.mouse.move(x + width / 2, y + height / 2);
  };
  const balance = page.locator('.star-counter b');
  const duckAdoption = adoption(page, 'mallard');
  await residentBody(page, 'mallard').hover();
  await expect(duckAdoption).toHaveCSS('filter', /drop-shadow/);
  await expect(balance).toHaveText('9');
  const frogBook = residentName(page, frog).locator('.farm-guide-mark');
  const maturity = resident(page, frog).locator('.farm-care-status');
  await expect(maturity).toBeHidden();
  await residentBody(page, frog).hover();
  await expect(duckAdoption).toHaveCSS('filter', 'none');
  await expect(frogBook).toHaveCSS('filter', /255, 224, 115/);
  await expect(maturity).toHaveText('已完全长大：黑斑蛙（小青蛙）');
  await page.mouse.move(0, 0);
  await expect(maturity).toBeHidden();
  await residentBody(page, frog).focus();
  await page.keyboard.press('Enter');
  await expect(maturity).toHaveText('已完全长大：黑斑蛙（小青蛙）');
  await page.keyboard.press('Escape');
  await expect(maturity).toBeHidden();
  await duckAdoption.click();
  await expect(balance).toHaveText('5');

  const lotus = resident(page, 'lotus');
  const lotusBody = residentBody(page, 'lotus');
  const duckBody = residentBody(page, 'mallard');
  const lotusCare = byAction(lotus, 'farm-care');
  const duckCare = byAction(resident(page, 'mallard'), 'farm-care');
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 500));
  await moveTo(lotusBody);
  await page.clock.runFor(180);
  await expect(lotusCare).toHaveCount(0);
  await page.clock.runFor(25);
  await expect(lotusCare).toBeVisible();
  await expect(lotus.locator('progress')).toHaveAttribute('value', '0');
  await expect(lotus.locator('[data-care-count]')).toHaveText('0/2');
  await expect(residentName(page, 'mallard')).toBeFocused();
  await page.mouse.move(0, 0);
  await page.clock.runFor(300);
  await expect(lotusCare).toBeVisible();
  await moveTo(lotusCare);
  await page.clock.runFor(6200);
  await expect(lotusCare).toBeVisible();
  await expect(balance).toHaveText('5');
  const { x, y } = await lotusCare.boundingBox();
  await page.mouse.click(x + 6, y + 6);
  await expect(lotus.locator('[data-care-count]')).toHaveText('1/2');
  await expect(balance).toHaveText('4');

  await moveTo(duckBody);
  await page.clock.runFor(180);
  await expect(lotusCare).toBeVisible();
  await expect(duckCare).toHaveCount(0);
  await page.clock.runFor(25);
  await expect(lotusCare).toHaveCount(0);
  await expect(duckCare).toBeVisible();
  await residentName(page, 'mallard').focus();
  await page.keyboard.press('Tab');
  await expect(duckCare).toBeFocused();
  await moveTo(lotusBody);
  await page.clock.runFor(6200);
  await expect(duckCare).toBeFocused();
  await expect(lotusCare).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(duckCare).toHaveCount(0);
  await expect(duckBody).toBeFocused();

  await page.mouse.move(0, 0);
  await moveTo(lotusBody);
  await page.clock.runFor(205);
  await page.mouse.move(0, 0);
  await page.clock.runFor(440);
  await expect(lotusCare).toBeVisible();
  await page.clock.runFor(15);
  await expect(lotusCare).toHaveCount(0);
  expect((await storedDocument(page)).profile.farm.adopted.lotus.progress).toBe(1);
});

test('窄屏原地动效继续播放，名称和照料按钮固定且可点按', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await seed(page, 10);
  await page.goto('/#farm');
  await enter(page);
  await guide(page);
  const species = 'mallard';
  await openEntry(page, species);
  await byAction(entry(page, species), 'farm-locate').click();
  const creature = resident(page, species);
  const name = residentName(page, species);
  const actions = creature.locator('.farm-resident-actions');
  const body = creature.locator('.farm-resident-body');
  const adopt = adoption(page, species);
  await expect(name).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(adopt).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(name).toHaveCSS('color', 'rgb(176, 35, 133)');
  await expect(adopt).toHaveCSS('color', 'rgb(176, 35, 133)');
  await name.hover();
  await expect(name).toHaveCSS('text-decoration-line', 'none');
  await adopt.hover();
  await expect(adopt).toHaveCSS('text-decoration-line', 'none');
  expect((await name.boundingBox()).y).toBeLessThan((await adopt.boundingBox()).y);

  await adopt.click();
  const picture = creature.locator('.farm-float-body');
  const speed = () => picture.evaluate(element => element.getAnimations()[0].playbackRate);
  const originalName = await name.boundingBox();
  const originalBody = await body.boundingBox();

  await page.clock.install();
  await body.click();
  await expect.poll(speed).toBe(.35);
  const care = byAction(creature, 'farm-care');
  await expect(care).toBeVisible();
  const originalCare = await care.boundingBox();
  const transforms = await sampleTransforms(picture, [0, .5]);
  expect(transforms[0]).not.toBe(transforms[1]);
  expect(await name.boundingBox()).toEqual(originalName);
  expect(await body.boundingBox()).toEqual(originalBody);
  expect(await care.boundingBox()).toEqual(originalCare);
  await expect(care).toHaveCSS('color', 'rgb(176, 35, 133)');
  await care.focus();
  await expect(care).toHaveCSS('text-decoration-line', 'none');
  await expect(creature.locator('[data-care-count]')).toHaveCSS('text-decoration-line', 'none');
  await expect(creature.locator('[data-care-count]')).toHaveCSS('color', 'rgb(176, 35, 133)');
  await expect(creature.locator('progress')).toHaveCSS('accent-color', 'rgb(176, 35, 133)');
  await expect(care).toHaveCSS('filter', 'none');
  await page.clock.runFor(4200);
  await expect.poll(speed).toBe(1);
  await expect(care).toBeVisible();
  const balance = await page.locator('.star-counter b').textContent();
  await body.click();
  await expect.poll(speed).toBe(.35);
  await expect(care).toHaveCSS('filter', /drop-shadow/);
  await expect(creature.locator('[data-care-count]')).toHaveText('0/5');
  await expect(page.locator('.star-counter b')).toHaveText(balance);
  await page.clock.runFor(850);
  await expect(care).toHaveCSS('filter', 'none');
  await page.clock.runFor(2000);
  await expect(care).toBeVisible();
  await expect.poll(speed).toBe(.35);
  const target = await care.boundingBox();
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchStart', touchPoints: [{ x: target.x + target.width / 2, y: target.y + target.height / 2 }],
  });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(creature.locator('[data-care-count]')).toHaveText('1/5');
  await page.keyboard.press('Escape');
  await expect(actions).toBeHidden();
  await expect.poll(speed).toBe(1);
  const bodyTarget = await body.boundingBox();
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchStart', touchPoints: [{ x: bodyTarget.x + bodyTarget.width / 2, y: bodyTarget.y + bodyTarget.height / 2 }],
  });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(actions).toBeVisible();
  await page.clock.runFor(6100);
  await expect(actions).toBeHidden();
  await expect(picture).toHaveCSS('animation-play-state', 'running');
  await expect(name).toBeVisible();
});
