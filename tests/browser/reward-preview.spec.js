import { test, expect } from '@playwright/test';
import { defaultState } from '../../src/engine.js';
import { initializeRewards, rewardCatalog } from '../../src/rewards.js';
import { openMyMenu, seedStoredState, stored } from './helpers.js';

async function seed(page, { obtained = [], animations = true, equipped = {}, pending = [] } = {}) {
  const state = defaultState();
  initializeRewards(state);
  for (const id of obtained) state.rewards.unlocks[id] = Date.now();
  Object.assign(state.rewards.equipped, equipped);
  state.rewards.pending = pending;
  state.settings.animations = animations;
  await seedStoredState(page, state);
}

async function openCollection(page) {
  await page.goto('/');
  await openMyMenu(page, '[data-action="reward-collection"]');
}

const savedRewards = async page => (await stored(page)).rewards;

test('悬停成长花园和收藏册的贴纸时直接播放动效', async ({ page }) => {
  await seed(page, { obtained: ['hello-bunny'], equipped: { sticker: 'hello-bunny' } });
  await page.goto('/');
  const gardenSticker = page.locator('.garden-display .equipped-item.sticker');
  const gardenArt = gardenSticker.locator('.reward-art > g');
  await expect(gardenArt).toHaveCSS('animation-name', 'none');
  await gardenSticker.hover();
  await expect(gardenArt).toHaveCSS('animation-name', 'viewer-hop');
  await expect(gardenSticker.getByText('点一下，看它动起来！', { exact: true })).toHaveCount(0);
  await openMyMenu(page, '[data-action="reward-collection"]');
  const collectionSticker = page.locator('[data-reward="hello-bunny"] .reward-preview-trigger');
  const collectionArt = collectionSticker.locator('.reward-art > g');
  await expect(collectionArt).toHaveCSS('animation-name', 'none');
  await collectionSticker.hover();
  await expect(collectionArt).toHaveCSS('animation-name', 'viewer-hop');
  await expect(collectionSticker.getByText('点一下，看它动起来！', { exact: true })).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(collectionArt).toHaveCSS('animation-name', 'none');
  await collectionSticker.click();
  await expect(page.locator('.reward-detail-dialog')).toBeVisible();
});

test('成长花园与个人空间的佩戴物品可播放动效，关闭后返回原入口且不重复发奖', async ({ page }) => {
  await seed(page, { obtained: ['hello-bunny'], equipped: { sticker: 'hello-bunny' } });
  await page.goto('/');
  const before = await savedRewards(page);
  const gardenItem = page.locator('.garden-display [data-action="equipped-reward-preview"]');
  await gardenItem.click();
  await expect(page.locator('.reward-viewer')).toHaveAttribute('data-effect', 'bunny');
  await expect(page.locator('.reward-viewer .reward-art > g')).toHaveCSS('animation-name', 'viewer-hop');
  await expect(page.getByRole('button', { name: '取消展示', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: '返回收藏册', exact: true })).toHaveCount(0);
  expect(await page.locator('.reward-viewer-orbit').evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThanOrEqual(330);
  await page.getByRole('button', { name: '关闭弹窗', exact: true }).click();
  await expect(page.locator('#dialog')).not.toBeVisible();
  await expect(gardenItem).toBeFocused();
  await page.locator('.growth-bottom [data-action="profile"]').click();
  const profileItem = page.locator('.profile-display [data-action="equipped-reward-preview"]');
  await profileItem.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.reward-viewer')).toHaveAttribute('data-effect', 'bunny');
  await expect(page.getByRole('button', { name: '取消展示', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(page.locator('.profile-dialog')).toBeVisible();
  await expect(profileItem).toBeFocused();
  await profileItem.click();
  await page.getByRole('button', { name: '在收藏册查看', exact: true }).click();
  await expect(page.getByRole('button', { name: '放大查看出发小兔', exact: true })).toBeFocused();
  expect(await savedRewards(page)).toEqual(before);
});

test('所有物品正常彩色展示，只有已获得物品盖印，未获得物品也能放大和旋转', async ({ page }) => {
  await seed(page, { obtained: ['hello-bunny'] });
  await openCollection(page);
  await expect(page.locator('.reward-card')).toHaveCount(rewardCatalog.length);
  await expect(page.locator('.reward-preview-trigger')).toHaveCount(rewardCatalog.length);
  await expect(page.locator('.reward-card svg.world-art .world-figure')).toHaveCount(rewardCatalog.filter(reward => reward.art.startsWith('world-')).length);
  await expect(page.locator('.reward-obtained-stamp')).toHaveCount(1);
  await expect(page.locator('[data-reward="hello-bunny"] .reward-obtained-stamp')).toContainText('已获得');
  await expect(page.locator('.reward-obtained-stamp path')).toHaveCount(1);
  const colors = await page.locator('.reward-card.locked .reward-art').evaluateAll(elements => elements.every(element => {
    const style = getComputedStyle(element);
    return !style.filter.includes('grayscale') && style.opacity === '1';
  }));
  expect(colors).toBe(true);
  const before = await savedRewards(page);
  await page.locator('[data-reward="little-sprout"] h3').click();
  await expect(page.locator('.reward-detail-dialog')).toBeVisible();
  await expect(page.locator('.reward-preview-status')).toContainText('尚未获得');
  await expect(page.locator('.reward-detail-progress')).toContainText('0 / 6');
  await expect(page.locator('.reward-viewer .reward-equip')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '在收藏册查看', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '返回收藏册', exact: true })).toHaveCount(0);
  const rotation = page.getByRole('slider', { name: '旋转芽芽种子' });
  await page.getByRole('button', { name: '向右旋转', exact: true }).click();
  await expect(rotation).toHaveAttribute('aria-valuenow', '30');
  await rotation.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(rotation).toHaveAttribute('aria-valuenow', '15');
  await page.keyboard.press('Home');
  await expect(rotation).toHaveAttribute('aria-valuenow', '0');
  const bounds = await rotation.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 + 60, bounds.y + bounds.height / 2 - 20, { steps: 5 });
  await page.mouse.up();
  await expect(rotation).toHaveAttribute('aria-valuenow', '48');
  await page.getByRole('button', { name: '回正', exact: true }).click();
  await expect(rotation).toHaveAttribute('aria-valuenow', '0');
  const toggle = page.locator('[data-viewer-action="motion"]');
  await toggle.click();
  await expect(toggle).toHaveText('播放动效');
  await expect(page.locator('.reward-viewer')).toHaveClass(/viewer-paused/);
  await toggle.click();
  await expect(toggle).toHaveText('暂停动效');
  await page.getByRole('button', { name: '关闭弹窗', exact: true }).click();
  await expect(page.locator('[data-action="reward-detail"][data-id="little-sprout"]')).toBeFocused();
  expect(await savedRewards(page)).toEqual(before);
});

test('我的世界分组默认静止，悬停苦力怕播放引爆，离开恢复静止', async ({ page }) => {
  await page.goto('/');
  await openMyMenu(page, '[data-action="reward-collection"]');
  await page.locator('[data-action="reward-filter"][data-id="world"]').click();
  await expect(page.locator('.reward-card')).toHaveCount(rewardCatalog.filter(reward => reward.series === 'animals').length);
  await expect(page.locator('.collection-category-help')).toContainText('每天最多发 5 件');
  const animalRules = page.getByRole('button', { name: '查看动物与伙伴规则' });
  await animalRules.click();
  await expect(page.locator('.reward-help-content')).toContainText('首次答对率达到 80%');
  await page.getByRole('button', { name: '返回收藏册' }).click();
  await expect(animalRules).toBeFocused();
  await page.locator('[data-action="reward-series"][data-id="monsters"]').click();
  await expect(page.locator('.reward-card')).toHaveCount(rewardCatalog.filter(reward => reward.series === 'monsters').length);
  await expect(page.locator('.collection-category-help')).toContainText('每天第一次完成有效练习');
  await expect(page.locator('.collection-category-help')).not.toContainText('实际作答至少 5 题');
  await page.getByRole('button', { name: '查看怪物与亡灵规则' }).click();
  await expect(page.locator('.reward-help-content')).toContainText('实际作答至少 5 题');
  await expect(page.locator('.reward-help-content')).not.toContainText('拼音配对');
  await page.getByRole('button', { name: '返回收藏册' }).click();
  await expect(page.locator('.collection-grid .viewer-motion')).toHaveCount(0);
  const creeper = page.locator('.reward-preview-trigger[data-id="world-creeper"]');
  await creeper.hover();
  await expect(creeper.locator('.world-creeper-body')).toHaveCSS('animation-name', 'world-fuse');
  await expect(creeper.locator('.world-creeper-burst')).toHaveCSS('animation-name', 'world-creeper-burst');
  await expect(page.locator('.collection-grid .viewer-motion')).toHaveCount(1);
  await page.mouse.move(0, 0);
  await expect(page.locator('.collection-grid .viewer-motion')).toHaveCount(0);
  await page.locator('[data-action="reward-series"][data-id="weapons"]').click();
  await expect(page.locator('.reward-card')).toHaveCount(rewardCatalog.filter(reward => reward.series === 'weapons').length);
  await expect(page.locator('.collection-category-help')).toContainText('每累计答对 10 道符合条件的题');
  await page.getByRole('button', { name: '查看武器规则', exact: true }).click();
  await expect(page.locator('.reward-help-content')).toContainText('多答对的题不会计入武器进度');
  await page.getByRole('button', { name: '返回收藏册' }).click();
  const pickaxe = page.locator('.reward-preview-trigger[data-id="world-diamond-pickaxe"]');
  await pickaxe.hover();
  await expect(pickaxe.locator('.world-figure')).toHaveCSS('animation-name', 'world-mine');
  await pickaxe.click();
  const itemRules = page.getByRole('button', { name: '查看钻石镐获得条件', exact: true });
  await itemRules.click();
  await expect(page.locator('.reward-help-content')).toContainText('多答对的题不会计入武器进度');
  await page.getByRole('button', { name: '返回物品展示' }).click();
  await expect(itemRules).toBeFocused();
  await page.getByRole('button', { name: '关闭弹窗' }).click();
  await expect(pickaxe).toBeFocused();
});

test('弓和弩拉弦时两端固定，松弦时各射出一支箭', async ({ page }) => {
  await page.goto('/');
  await openMyMenu(page, '[data-action="reward-collection"]');
  await page.locator('[data-action="reward-filter"][data-id="world"]').click();
  await page.locator('[data-action="reward-series"][data-id="weapons"]').click();
  for (const id of ['bow', 'crossbow']) {
    const art = page.locator(`.reward-preview-trigger[data-id="world-${id}"]`);
    const arrow = art.locator('.world-weapon-arrow');
    await expect(arrow).toHaveCount(1);
    await expect(arrow).toHaveCSS('opacity', '0');
    await art.hover();
    const cord = art.locator('.world-cord');
    await expect(cord).toHaveCSS('animation-name', 'world-tension');
    await expect(arrow).toHaveCSS('animation-name', 'world-arrow-shot');
    const { rest, drawn, released, flight, spent } = await cord.evaluate(element => {
      const projectile = element.parentElement.querySelector('.world-weapon-arrow');
      const animations = [...element.getAnimations(), ...projectile.getAnimations()];
      for (const animation of animations) animation.pause();
      const read = fraction => {
        for (const animation of animations) animation.currentTime = animation.effect.getTiming().duration * fraction;
        const length = element.getTotalLength();
        const point = distance => {
          const { x, y } = element.getPointAtLength(distance);
          return [x, y];
        };
        const center = element.getPointAtLength(length / 2).matrixTransform(element.getCTM());
        const tail = new DOMPoint().matrixTransform(projectile.getCTM());
        return { start: point(0), end: point(length), length, center: [center.x, center.y],
          tail: [tail.x, tail.y], opacity: Number(getComputedStyle(projectile).opacity) };
      };
      return { rest: read(0), drawn: read(.54), released: read(.61), flight: read(.68), spent: read(.82) };
    });
    expect(drawn.start).toEqual(rest.start);
    expect(drawn.end).toEqual(rest.end);
    expect(drawn.length).toBeGreaterThan(rest.length + 8);
    expect(released).toEqual(rest);
    for (const frame of [rest, drawn, released]) {
      expect(frame.tail[0]).toBeCloseTo(frame.center[0]);
      expect(frame.tail[1]).toBeCloseTo(frame.center[1]);
      expect(frame.opacity).toBe(1);
    }
    expect(flight.opacity).toBeGreaterThan(0);
    expect(flight.tail[0]).toBeGreaterThan(released.tail[0] + 5);
    if (id === 'crossbow') expect(flight.tail[1]).toBeLessThan(released.tail[1] - 5);
    else expect(flight.tail[1]).toBeCloseTo(released.tail[1]);
    expect(spent.opacity).toBe(0);
    await page.mouse.move(0, 0);
    await expect(arrow).toHaveCSS('opacity', '0');
  }
});

test('三叉戟飞远后缩小，再沿较低的弧线返回原位', async ({ page }) => {
  await openCollection(page);
  await page.locator('[data-action="reward-filter"][data-id="world"]').click();
  await page.locator('[data-action="reward-series"][data-id="weapons"]').click();
  const trident = page.locator('.reward-preview-trigger[data-id="world-trident"]');
  await trident.hover();
  const figure = trident.locator('.world-figure');
  await expect(figure).toHaveCSS('animation-name', 'world-return');
  const [rest, distant, returning, caught] = await figure.evaluate(element => {
    const [animation] = element.getAnimations();
    animation.pause();
    return [0, .51, .69, .9].map(fraction => {
      animation.currentTime = animation.effect.getTiming().duration * fraction;
      const { left, top, width, height } = element.getBoundingClientRect();
      return { x: left + width / 2, y: top + height / 2, width };
    });
  });
  expect(distant.x).toBeGreaterThan(rest.x);
  expect(distant.y).toBeLessThan(rest.y);
  expect(distant.width).toBeLessThan(rest.width * .65);
  expect(returning.x).toBeLessThan(distant.x);
  expect(returning.y).toBeGreaterThan(distant.y);
  expect(returning.width).toBeGreaterThan(distant.width);
  expect(caught).toEqual(rest);
});

test('烈焰人火焰围绕头部旋转，末影龙拍翼和吐息，监守者释放音波', async ({ page }) => {
  await page.goto('/');
  await openMyMenu(page, '[data-action="reward-collection"]');
  await page.locator('[data-action="reward-filter"][data-id="world"]').click();
  await page.locator('[data-action="reward-series"][data-id="monsters"]').click();
  const art = id => page.locator(`.reward-preview-trigger[data-id="world-${id}"]`);
  const blaze = art('blaze');
  await blaze.hover();
  await expect(blaze.locator('.world-face')).toHaveCSS('animation-name', 'none');
  const flame = blaze.locator('.world-flame').first();
  await expect(flame).toHaveCSS('animation-name', 'world-flame-orbit');
  const poses = await flame.evaluate(element => {
    const [animation] = element.getAnimations();
    animation.pause();
    animation.currentTime = 0;
    const start = element.getBoundingClientRect();
    animation.currentTime = animation.effect.getTiming().duration / 4;
    const end = element.getBoundingClientRect();
    return { horizontal: Math.abs(end.x - start.x), vertical: Math.abs(end.y - start.y) };
  });
  expect(poses.horizontal).toBeGreaterThan(10);
  expect(poses.vertical).toBeGreaterThan(8);

  const dragon = art('ender-dragon');
  const [headBottom, leftWingTop] = await dragon.locator('.world-figure').evaluate(figure => [
    figure.querySelector('.world-face').getBoundingClientRect().bottom,
    figure.querySelector('.world-wing').getBoundingClientRect().top,
  ]);
  expect(leftWingTop - headBottom).toBeGreaterThan(2);
  await dragon.hover();
  await expect(dragon.locator('.world-wing').first()).toHaveCSS('animation-name', 'world-flap');
  const breath = dragon.locator('.world-dragon-breath');
  await expect(breath).toHaveCSS('animation-name', 'world-dragon-breath');
  const plume = await breath.evaluate(element => {
    const [animation] = element.getAnimations();
    animation.pause();
    return [0, .45, .61, .71, .94].map(fraction => {
      animation.currentTime = animation.effect.getTiming().duration * fraction;
      const style = getComputedStyle(element);
      return { opacity: Number(style.opacity), length: element.getBBox().height * parseFloat(style.scale) };
    });
  });
  const [hiddenBreath, emerging, full, held, faded] = plume;
  expect(hiddenBreath.opacity).toBe(0);
  expect(emerging.length).toBeLessThan(full.length);
  expect(full.length).toBeGreaterThan(45);
  expect(full.opacity).toBe(1);
  expect(held).toEqual(full);
  expect(faded.opacity).toBe(0);
  await expect(flame).toHaveCSS('animation-name', 'none');
  const warden = art('warden');
  await expect(warden.locator('.world-sonic')).toHaveCSS('opacity', '0');
  await warden.hover();
  await expect(warden.locator('.world-warden-chest')).toHaveCSS('animation-name', 'world-warden-charge');
  const sonic = warden.locator('.world-sonic');
  await expect(sonic).toHaveCSS('animation-name', 'world-sonic');
  await sonic.evaluate(element => {
    const [animation] = element.getAnimations();
    animation.pause();
    animation.currentTime = animation.effect.getTiming().duration * .52;
  });
  await expect(sonic).toHaveCSS('opacity', '1');
});

test('女巫喝空药水、骷髅与流浪者射箭、旋风人吐风弹、重锤砸地、铁与铜傀儡双臂击飞', async ({ page }) => {
  await page.goto('/');
  await openMyMenu(page, '[data-action="reward-collection"]');
  await page.locator('[data-action="reward-filter"][data-id="world"]').click();
  const series = id => page.locator(`[data-action="reward-series"][data-id="${id}"]`);
  const art = id => page.locator(`.reward-preview-trigger[data-id="world-${id}"]`);
  const frames = (target, fractions) => target.evaluate((element, times) => {
    const [animation] = element.getAnimations();
    animation.pause();
    return times.map(fraction => {
      animation.currentTime = animation.effect.getTiming().duration * fraction;
      const { x, y } = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return { x, y, opacity: Number(style.opacity), rotate: style.rotate, dash: style.strokeDashoffset };
    });
  }, fractions);

  for (const id of ['iron-golem', 'copper-golem']) {
    const golem = art(id);
    await golem.hover();
    const arms = golem.locator('.world-golem-arm');
    await expect(arms).toHaveCount(2);
    for (const arm of await arms.all()) {
      const [rest, strike] = await frames(arm, [0, .55]);
      expect(strike.y).toBeLessThan(rest.y);
    }
  }
  await series('monsters').click();
  const witch = art('witch');
  await witch.hover();
  const [bottleDown, bottleUp] = await frames(witch.locator('.world-potion-bottle'), [0, .5]);
  expect(bottleUp.y).toBeLessThan(bottleDown.y);
  expect(bottleUp.x).toBeGreaterThan(bottleDown.x);
  const liquid = witch.locator('.world-potion-liquid');
  await expect(liquid).toHaveCSS('animation-name', 'world-drain-potion');
  const [fullBottle, drinking, emptied, lowered, refilled] = await liquid.evaluate(element => {
    const [animation] = element.getAnimations();
    animation.pause();
    return [.43, .54, .65, .9, 1].map(fraction => {
      animation.currentTime = animation.effect.getTiming().duration * fraction;
      return parseFloat(getComputedStyle(element).scale);
    });
  });
  expect(fullBottle).toBe(1);
  expect(drinking).toBeCloseTo(.5);
  expect(emptied).toBe(0);
  expect(lowered).toBe(0);
  expect(refilled).toBe(1);
  for (const id of ['skeleton', 'stray']) {
    const archer = art(id);
    await archer.hover();
    await expect(archer.locator('.world-cord')).toHaveCSS('animation-name', 'world-tension');
    const [ready, drawn, flight] = await frames(archer.locator('.world-arrow'), [0, .54, .67]);
    expect(drawn.x).toBeLessThan(ready.x);
    expect(flight.x).toBeGreaterThan(ready.x);
  }
  const breeze = art('breeze');
  await breeze.hover();
  const [still, orbit] = await frames(breeze.locator('.world-wind-ring').first(), [0, .35]);
  expect(orbit.dash).not.toEqual(still.dash);
  const [hidden, launched, flying] = await frames(breeze.locator('.world-wind-shot'), [0, .45, .6]);
  expect(hidden.opacity).toBe(0);
  expect(launched.opacity).toBeGreaterThan(0);
  expect(flying.x).toBeGreaterThan(launched.x);
  await series('weapons').click();
  const mace = art('mace');
  await mace.hover();
  const [raised, impact] = await frames(mace.locator('.world-figure'), [.4, .52]);
  expect(raised.rotate).toBe('86deg');
  expect(impact.rotate).toBe(raised.rotate);
  expect(impact.y).toBeGreaterThan(raised.y);
});

test('动物、怪物、武器和普通摆件可同时展示，刷新后保留，花园只播放悬停物品', async ({ page }) => {
  const ids = ['world-chicken', 'world-creeper', 'world-wood-sword', 'garden-sprout'];
  await seed(page, { obtained: ids });
  await openCollection(page);
  const card = id => page.locator(`[data-reward="${id}"]`);
  for (const id of ids) {
    await card(id).getByRole('button', { name: '摆进花园', exact: true }).click();
    await expect(card(id).getByRole('button', { name: '取消展示', exact: true })).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(card('world-pig').getByRole('button', { name: '摆进花园', exact: true })).toHaveCount(0);
  await page.reload();
  const garden = page.locator('.garden-display');
  for (const id of ids) await expect(garden.locator(`[data-id="${id}"]`)).toBeVisible();
  await expect(garden.locator('.viewer-motion')).toHaveCount(0);
  const creeper = garden.locator('[data-id="world-creeper"]');
  await creeper.hover();
  await expect(creeper.locator('.world-creeper-body')).toHaveCSS('animation-name', 'world-fuse');
  const sword = garden.locator('[data-id="world-wood-sword"]');
  await sword.hover();
  await expect(creeper.locator('.world-creeper-body')).toHaveCSS('animation-name', 'none');
  await expect(sword.locator('.world-figure')).toHaveCSS('animation-name', 'world-sweep');
  await expect(sword.locator('.world-sweep')).toHaveCSS('animation-name', 'world-sweep-trail');
  await expect(garden.locator('.viewer-motion')).toHaveCount(1);
  await openMyMenu(page, '[data-action="reward-collection"]');
  await card('world-wood-sword').getByRole('button', { name: '取消展示', exact: true }).click();
  await expect(garden.locator('[data-id="world-wood-sword"]')).toHaveCount(0);
  await expect(garden.locator('.equipped-item')).toHaveCount(3);
});

test('获奖定位只高亮目标卡，鼠标移动后悬停动效独立切换', async ({ page }) => {
  await seed(page, {
    obtained: ['hello-bunny', 'little-sprout'],
    equipped: { sticker: 'little-sprout' },
    pending: ['hello-bunny'],
  });
  await page.goto('/');
  await page.locator('.reward-notice-view').click();
  await page.getByRole('button', { name: '在收藏册查看', exact: true }).click();
  const collection = page.locator('.collection-dialog');
  const bunny = collection.locator('[data-reward="hello-bunny"]');
  const sprout = collection.locator('[data-reward="little-sprout"]');
  const bunnyArt = bunny.locator('.reward-motion-art');
  const sproutPreview = sprout.locator('.reward-preview-trigger');
  await expect(bunny).toHaveCSS('background-color', 'rgb(242, 246, 233)');
  await expect(bunny).toHaveCSS('border-top-color', 'rgb(185, 202, 157)');
  await expect(sprout).toHaveCSS('background-color', 'rgb(255, 250, 241)');
  await expect(sprout.locator('.reward-kind')).toContainText('展示中');
  await expect(sprout.getByRole('button', { name: '取消展示' })).toHaveAttribute('aria-pressed', 'true');

  await sproutPreview.dispatchEvent('pointerover', { pointerType: 'mouse', bubbles: true });
  await expect(bunnyArt).toHaveClass(/viewer-motion/);
  await expect(bunnyArt.locator('.reward-art > g')).toHaveCSS('animation-iteration-count', '1');
  await sproutPreview.hover();
  await expect(collection.locator('.viewer-motion')).toHaveCount(1);
  await expect(sproutPreview.locator('.reward-motion-art')).toHaveClass(/viewer-motion/);
  await expect(bunny).toHaveClass(/highlighted/);
  await page.mouse.move(0, 0);
  await expect(collection.locator('.viewer-motion')).toHaveCount(0);
  await expect(bunny).toHaveClass(/highlighted/);
  await collection.getByRole('button', { name: '贴纸', exact: true }).click();
  await expect(collection.locator('.reward-card.highlighted')).toHaveCount(0);
  await collection.getByRole('button', { name: '关闭弹窗', exact: true }).click();
  await openMyMenu(page, '[data-action="reward-collection"]');
  await expect(collection.locator('.reward-card.highlighted')).toHaveCount(0);
  await expect(collection.locator('.viewer-motion')).toHaveCount(0);
});

test('获奖详情可更换花园展示，从花园打开详情可取消展示', async ({ page }) => {
  await seed(page, {
    obtained: ['hello-bunny', 'little-sprout'],
    equipped: { sticker: 'little-sprout' },
    pending: ['hello-bunny'],
  });
  await page.goto('/');
  await page.locator('.reward-notice-view').click();
  const detail = page.getByRole('dialog', { name: '出发小兔' });
  const place = detail.getByRole('button', { name: '摆进花园', exact: true });
  const cancel = detail.getByRole('button', { name: '取消展示', exact: true });
  const reset = detail.getByRole('button', { name: '回正', exact: true });
  await expect(place).toHaveClass('reward-equip');
  await expect(place).toHaveAttribute('aria-pressed', 'false');
  const buttonBounds = await place.boundingBox();
  const resetBounds = await reset.boundingBox();
  expect(buttonBounds.y + buttonBounds.height).toBeLessThanOrEqual(resetBounds.y);
  await detail.getByRole('button', { name: '向右旋转', exact: true }).click();
  await place.click();
  await expect(cancel).toHaveAttribute('aria-pressed', 'true');
  await expect(cancel).toBeFocused();
  await expect(detail.getByRole('slider')).toHaveAttribute('aria-valuenow', '30');
  const gardenSticker = page.locator('.garden-display .equipped-item.sticker');
  await expect(gardenSticker).toHaveAttribute('data-id', 'hello-bunny');
  expect((await savedRewards(page)).equipped.sticker).toBe('hello-bunny');

  await detail.getByRole('button', { name: '在收藏册查看', exact: true }).click();
  const card = page.locator('[data-reward="hello-bunny"]');
  await expect(card).toHaveClass(/highlighted/);
  await expect(card.getByRole('button', { name: '取消展示', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await card.getByRole('button', { name: '放大查看出发小兔' }).click();
  await expect(cancel).toHaveAttribute('aria-pressed', 'true');
  await detail.getByRole('button', { name: '关闭弹窗', exact: true }).click();
  await expect(card).toHaveClass(/highlighted/);
  await page.getByRole('button', { name: '关闭弹窗', exact: true }).click();
  await openMyMenu(page, '[data-action="reward-collection"]');
  await expect(card).not.toHaveClass(/highlighted/);
  await expect(card.getByRole('button', { name: '取消展示', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '关闭弹窗', exact: true }).click();
  await gardenSticker.click();
  await cancel.click();
  await expect(place).toHaveAttribute('aria-pressed', 'false');
  await expect(gardenSticker).toHaveCount(0);
  expect((await savedRewards(page)).equipped.sticker).toBeNull();
  await detail.getByRole('button', { name: '在收藏册查看', exact: true }).click();
  await expect(card.getByRole('button', { name: '摆进花园', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  await expect(gardenSticker).toHaveCount(0);
});

test('小兔、风车、飞行物品与金牌使用各自动效，预览不发奖且返回保留分类和位置', async ({ page }) => {
  await openCollection(page);
  const before = await savedRewards(page);
  const cases = [
    ['hello-bunny', 'bunny', '.reward-art > g', 'viewer-hop'],
    ['paper-plane', 'plane', '.reward-plane', 'viewer-plane-orbit'],
    ['curious-glass', 'glass', '.reward-glass-content', 'viewer-magnify'],
    ['sections-6', 'map', '.reward-map-arrow', 'viewer-map-route'],
    ['first-topic-math', 'rocket', '.reward-rocket', 'viewer-rocket-launch'],
    ['first-topic-english', 'fairy', '.reward-fairy-wand', 'viewer-wand-wave'],
    ['first-topic-chinese', 'bookmark', '.reward-bookmark', 'viewer-bookmark'],
    ['star-tent', 'tent', '.reward-tent-star', 'viewer-starlight'],
    ['moon-bookmark', 'moon', '.reward-book-moon', 'viewer-starlight'],
    ['explorer', 'compass', '.reward-compass-needle', 'viewer-compass'],
    ['brave-mushroom', 'mushroom', '.reward-art > g', 'viewer-squish'],
    ['garden-pinwheel', 'pinwheel', '.reward-pinwheel-blades', 'gold-rays-turn'],
    ['stage-math-1-gold', 'gold', '.reward-viewer-character', 'gold-arrive'],
  ];
  for (const [id, effect, selector, animation] of cases) {
    await page.locator(`[data-action="reward-detail"][data-id="${id}"]`).click();
    await expect(page.locator('.reward-viewer')).toHaveAttribute('data-effect', effect);
    await expect(page.locator('.reward-viewer')).toHaveClass(/viewer-motion/);
    await expect(page.locator(`.reward-viewer ${selector}`)).toHaveCSS('animation-name', animation);
    await expect(page.locator('.gold-celebration')).toHaveCount(0);
    await page.getByRole('button', { name: '关闭弹窗', exact: true }).click();
  }
  await page.locator('[data-action="reward-filter"][data-id="medal"]').click();
  const trigger = page.locator('.reward-preview-trigger').last();
  const content = page.locator('.collection-body');
  await trigger.scrollIntoViewIfNeeded();
  const scroll = await content.evaluate(element => element.scrollTop);
  expect(scroll).toBeGreaterThan(0);
  await trigger.click();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-action="reward-filter"][data-id="medal"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(trigger).toBeFocused();
  expect(await content.evaluate(element => element.scrollTop)).toBeCloseTo(scroll, 0);
  expect(await savedRewards(page)).toEqual(before);
});

for (const viewport of [{ width: 1440, height: 1100 }, { width: 390, height: 844 }]) {
  test(`纸飞机沿椭圆飞远缩小、飞回放大，放大镜仅放大镜内图案（${viewport.width}px）`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openCollection(page);
    const before = await savedRewards(page);
    await page.locator('[data-action="reward-detail"][data-id="paper-plane"]').click();
    const points = await page.locator('.reward-plane').evaluate(async element => {
      const animation = element.getAnimations()[0];
      const body = element.querySelector('.reward-plane-body');
      const depth = body.getAnimations()[0];
      animation.pause();
      depth.pause();
      await Promise.all([animation.ready, depth.ready]);
      return [0, 750, 1500, 2250, 3000, 3750, 4500, 5250, 6000].map(time => {
        animation.currentTime = time;
        depth.currentTime = time;
        const matrix = new DOMMatrix(getComputedStyle(element).transform);
        const size = new DOMMatrix(getComputedStyle(body).transform);
        const bounds = body.getBoundingClientRect();
        const scene = element.closest('.reward-viewer-scene').getBoundingClientRect();
        return {
          horizontal: matrix.e, vertical: matrix.f, size: Math.hypot(size.a, size.b),
          visible: bounds.left >= scene.left && bounds.right <= scene.right && bounds.top >= scene.top && bounds.bottom <= scene.bottom,
        };
      });
    });
    expect(points[0].horizontal).toBeCloseTo(0, 3);
    expect(points[0].vertical).toBeCloseTo(0, 3);
    for (const point of points) {
      const tilt = 25 * Math.PI / 180;
      const horizontal = point.horizontal * Math.cos(tilt) - point.vertical * Math.sin(tilt);
      const vertical = point.horizontal * Math.sin(tilt) + point.vertical * Math.cos(tilt);
      expect(((horizontal - 22) / 22) ** 2 + (vertical / 11) ** 2).toBeCloseTo(1, 3);
      expect(point.visible).toBe(true);
    }
    expect(points[4].horizontal).toBeGreaterThan(39);
    expect(points[4].vertical).toBeLessThan(-18);
    expect(points[4].size).toBeCloseTo(.4, 3);
    for (let index = 1; index <= 4; index++) expect(points[index].size).toBeLessThan(points[index - 1].size);
    for (let index = 5; index <= 8; index++) expect(points[index].size).toBeGreaterThan(points[index - 1].size);
    expect(points[8]).toEqual(points[0]);
    await page.locator('[data-viewer-action="motion"]').click();
    await expect(page.locator('.reward-plane-body')).toHaveCSS('animation-play-state', 'paused');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('.reward-plane')).toHaveCSS('animation-name', 'none');
    await expect(page.locator('.reward-plane-body')).toHaveCSS('animation-name', 'none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.getByRole('button', { name: '关闭弹窗', exact: true }).click();
    await page.locator('[data-action="reward-detail"][data-id="curious-glass"]').click();
    const lens = page.locator('.reward-glass-content');
    const magnification = await lens.evaluate(async element => {
      const animation = element.getAnimations()[0];
      animation.pause();
      await animation.ready;
      return [0, 2340].map(time => {
        animation.currentTime = time;
        const content = element.getBoundingClientRect();
        const frame = element.parentElement.querySelector('circle').getBoundingClientRect();
        return {
          width: content.width, height: content.height,
          centerX: content.x + content.width / 2, centerY: content.y + content.height / 2,
          frame: { x: frame.x, y: frame.y, width: frame.width, height: frame.height },
        };
      });
    });
    expect(magnification[1].width / magnification[0].width).toBeCloseTo(1.35 / .35, 2);
    expect(magnification[1].height / magnification[0].height).toBeCloseTo(1.35 / .35, 2);
    expect(magnification[1].centerX).toBeCloseTo(magnification[0].centerX, 2);
    expect(magnification[1].centerY).toBeCloseTo(magnification[0].centerY, 2);
    expect(magnification[1].frame).toEqual(magnification[0].frame);
    await page.screenshot({ path: `artifacts/reward-glass-${viewport.width}.png` });
    await page.locator('[data-viewer-action="motion"]').click();
    await expect(lens).toHaveCSS('animation-play-state', 'paused');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(lens).toHaveCSS('animation-name', 'none');
    expect(await savedRewards(page)).toEqual(before);
  });

  test(`地图箭头沿虚线走，其余物品只播放指定部位动效（${viewport.width}px）`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openCollection(page);
    const before = await savedRewards(page);
    await page.locator('[data-action="reward-detail"][data-id="sections-6"]').click();
    const routeSamples = await page.locator('.reward-map-arrow').evaluate(async element => {
      const route = element.parentElement.querySelector('.reward-map-route');
      const animation = element.getAnimations()[0];
      animation.pause();
      await animation.ready;
      return [.05, .25, .5, .75, .95].map(progress => {
        animation.currentTime = 4000 * progress;
        const expected = route.getPointAtLength(route.getTotalLength() * progress);
        const actual = new DOMPoint(0, 0).matrixTransform(element.getScreenCTM());
        const expectedScreen = new DOMPoint(expected.x, expected.y).matrixTransform(route.getScreenCTM());
        return { distance: Math.hypot(actual.x - expectedScreen.x, actual.y - expectedScreen.y), horizontal: actual.x };
      });
    });
    for (const sample of routeSamples) expect(sample.distance).toBeLessThan(1);
    expect(routeSamples.at(-1).horizontal - routeSamples[0].horizontal).toBeGreaterThan(100);
    await page.screenshot({ path: `artifacts/reward-map-motion-${viewport.width}.png` });
    await page.getByRole('button', { name: '关闭弹窗', exact: true }).click();
    const cases = [
      ['first-topic-math', '.reward-rocket', 'launch'],
      ['first-topic-english', '.reward-fairy-wand', 'wave'],
      ['first-topic-chinese', '.reward-bookmark', 'bookmark'],
      ['star-tent', '.reward-tent-star', 'glow'],
      ['moon-bookmark', '.reward-book-moon', 'glow'],
      ['explorer', '.reward-compass-needle', 'compass'],
    ];
    for (const [id, selector, effect] of cases) {
      await page.locator(`[data-action="reward-detail"][data-id="${id}"]`).click();
      const target = page.locator(`.reward-viewer ${selector}`);
      await expect(page.locator('.reward-viewer-character')).toHaveCSS('animation-name', 'none');
      const samples = await target.evaluate(async element => {
        const animation = element.getAnimations()[0];
        animation.pause();
        await animation.ready;
        const duration = animation.effect.getTiming().duration;
        return [0, .3, .5, .7].map(progress => {
          animation.currentTime = duration * progress;
          const style = getComputedStyle(element);
          const matrix = new DOMMatrix(style.transform);
          return {
            horizontal: matrix.e, vertical: matrix.f,
            angle: Math.atan2(matrix.b, matrix.a) * 180 / Math.PI,
            opacity: Number(style.opacity), glow: style.filter,
          };
        });
      });
      if (effect === 'launch') {
        expect(samples[3].vertical).toBeLessThan(-70);
        expect(samples[3].horizontal).toBe(0);
      } else if (effect === 'wave') {
        expect(samples[0].angle).toBeLessThan(0);
        expect(samples[1].angle).toBeGreaterThan(15);
      } else if (effect === 'bookmark') {
        expect(samples[2].vertical).toBeCloseTo(-9, 2);
        expect(samples[2].horizontal).toBe(0);
      } else if (effect === 'glow') {
        expect(samples[2].opacity).toBeGreaterThan(samples[0].opacity);
        expect(samples[2].glow).not.toEqual(samples[0].glow);
      } else {
        expect(samples[0].angle).toBeLessThan(-30);
        expect(samples[2].angle).toBeGreaterThan(30);
      }
      await page.locator('[data-viewer-action="motion"]').click();
      await expect(target).toHaveCSS('animation-play-state', 'paused');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect(target).toHaveCSS('animation-name', 'none');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.getByRole('button', { name: '关闭弹窗', exact: true }).click();
    }
    expect(await savedRewards(page)).toEqual(before);
  });
}

test('主题徽章共用学习图标，从花园和分类详情定位到收藏册预览', async ({ page }) => {
  const id = 'topic-hanzi-structure';
  await seed(page, { obtained: [id], equipped: { badge: id }, pending: [id] });
  await page.goto('/');
  const gardenItem = page.locator('.garden-display [data-action="equipped-reward-preview"]');
  const gardenIcon = gardenItem.locator('.reward-topic-icon');
  await expect(gardenIcon).toHaveAttribute('data-icon', 'pen');
  const expected = await gardenIcon.innerHTML();
  const notice = page.locator('.reward-notice');
  expect(await notice.locator('.reward-topic-icon').innerHTML()).toEqual(expected);
  await notice.getByRole('button', { name: '知道了', exact: true }).click();
  const before = await savedRewards(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const collection = page.getByRole('dialog', { name: '我的奖励收藏册' });
  const preview = collection.locator(`[data-action="reward-detail"][data-id="${id}"]`);
  const all = collection.getByRole('button', { name: '全部', exact: true });
  const badge = collection.getByRole('button', { name: '徽章', exact: true });
  await gardenItem.click();
  for (const source of ['花园', '徽章分类']) {
    expect(await page.locator('.reward-viewer .reward-topic-icon').innerHTML(), source).toEqual(expected);
    await page.getByRole('button', { name: '在收藏册查看', exact: true }).click();
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    await expect(preview).toBeFocused();
    await expect(preview).toBeInViewport({ ratio: 1 });
    await expect(collection.locator('.reward-card.highlighted')).toHaveAttribute('data-reward', id);
    await expect(collection.locator('.viewer-motion')).toHaveCount(0);
    expect(await collection.locator('.collection-body').evaluate(element => element.scrollTop)).toBeGreaterThan(0);
    expect(await preview.locator('.reward-topic-icon').innerHTML()).toEqual(expected);
    if (source === '花园') {
      await badge.click();
      await expect(badge).toHaveAttribute('aria-pressed', 'true');
      await preview.click();
    }
  }
  expect(await savedRewards(page)).toEqual(before);
});

for (const width of [390, 1440]) {
  test(`奖励收藏册在 ${width}px 从分隔线下方滚动，标题和关闭按钮固定`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await openCollection(page);
    const collection = page.getByRole('dialog', { name: '我的奖励收藏册' });
    const header = collection.locator('.dialog-heading');
    const content = collection.locator('.collection-body');
    const close = header.getByRole('button', { name: '关闭弹窗' });
    const initial = await header.boundingBox();
    expect((await content.boundingBox()).y).toBeCloseTo(initial.y + initial.height, 0);
    expect(initial.width).toBeCloseTo(await collection.evaluate(element => element.clientWidth), 0);
    await content.evaluate(element => { element.scrollTop = element.scrollHeight; });
    expect(await content.evaluate(element => element.scrollTop)).toBeGreaterThan(500);
    expect(await collection.evaluate(element => element.scrollTop)).toBe(0);
    expect((await header.boundingBox()).y).toBeCloseTo(initial.y, 0);
    await expect(close).toBeInViewport({ ratio: 1 });
    await close.click();
    await expect(collection).toBeHidden();
  });
}

test('预览中可以查看未获得奖牌的条件，返回后继续操作且不消费待颁奖队列', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-action="known"]').click();
  await openMyMenu(page, '[data-action="reward-collection"]');
  const before = await savedRewards(page);
  await page.locator('[data-action="reward-detail"][data-id="stage-math-1-gold"]').click();
  await page.getByRole('button', { name: '查看数与运算金牌获得条件', exact: true }).click();
  await expect(page.locator('.reward-scope')).toContainText('混合运算');
  await page.getByRole('button', { name: '返回物品展示', exact: true }).click();
  await expect(page.locator('.reward-detail-dialog')).toBeVisible();
  await page.getByRole('button', { name: '向左旋转', exact: true }).click();
  await expect(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '-30');
  await expect(page.locator('.reward-notice')).toHaveCount(0);
  expect(await savedRewards(page)).toEqual(before);
});

test('全局关闭动效或系统减少动态效果时静态预览，仍能手动旋转', async ({ page }) => {
  await seed(page, { animations: false });
  await openCollection(page);
  await page.locator('[data-action="reward-detail"][data-id="hello-bunny"]').click();
  await expect(page.locator('.reward-viewer')).not.toHaveClass(/viewer-motion/);
  await expect(page.locator('[data-viewer-action="motion"]')).toBeDisabled();
  await expect(page.locator('.reward-viewer .reward-art > g')).toHaveCSS('animation-name', 'none');
  await page.getByRole('button', { name: '向右旋转', exact: true }).click();
  await expect(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '30');
  await expect(page.locator('.reward-viewer-motion-note')).toContainText('学习设置');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.reward-viewer-motion-note')).toContainText('系统减少动态效果');
});

test('植物贴纸和摆件各有独立图案，预览和花园展示沿用收藏册图案', async ({ page }) => {
  const items = [
    ['little-sprout', 'sticker'],
    ['garden-sprout', 'decoration'],
    ['rainbow-flower', 'sticker'],
    ['garden-flower', 'decoration'],
  ];
  await seed(page, {
    obtained: items.map(([id]) => id),
    equipped: { sticker: 'little-sprout', decoration: 'garden-sprout' },
  });
  await openCollection(page);

  const illustrations = new Set();
  for (const [id, type] of items) {
    const card = page.locator(`[data-reward="${id}"]`);
    const illustration = await card.locator('.reward-art > g').innerHTML();
    illustrations.add(illustration);
    await card.locator('.reward-preview-trigger').click();
    const preview = page.locator('.reward-viewer .reward-art > g');
    expect(await preview.innerHTML()).toEqual(illustration);
    if (id === 'rainbow-flower') {
      await expect(preview).toHaveCSS('animation-name', 'none');
      await expect(preview.locator('.reward-flower-petals')).toHaveCSS('animation-name', 'gold-rays-turn');
    } else {
      await expect(preview).toHaveCSS('animation-name', 'viewer-sway');
    }
    await page.getByRole('button', { name: '关闭弹窗', exact: true }).click();
    await expect(page.locator('.collection-dialog')).toBeVisible();

    const equip = card.locator('[data-action="equip-reward"]');
    if (await equip.getAttribute('aria-pressed') === 'false') await equip.click();
    const displayed = page.locator(`.garden-display .equipped-item.${type}`);
    await expect(displayed).toHaveAttribute('data-id', id);
    expect(await displayed.locator('.reward-art > g').innerHTML()).toEqual(illustration);
  }
  expect(illustrations.size).toBe(items.length);
});

test('摆件只动画草叶、箱盖或烟雾，烟雾在关闭动效时隐藏', async ({ page }) => {
  await openCollection(page);
  const trigger = id => page.locator(`.reward-preview-trigger[data-id="${id}"]`);
  const viewer = page.locator('.reward-viewer');
  await trigger('garden-chest').click();
  const lid = viewer.locator('.world-chest-lid');
  const [closed, open, reclosed] = await lid.evaluate(async element => {
    const [animation] = element.getAnimations();
    animation.pause();
    await animation.ready;
    return [0, .5, .96].map(fraction => {
      animation.currentTime = animation.effect.getTiming().duration * fraction;
      const { top, bottom } = element.getBoundingClientRect();
      return { top, bottom };
    });
  });
  expect(open.bottom).toBeCloseTo(closed.top, 1);
  expect(closed.top - open.top).toBeGreaterThan(60);
  expect(reclosed).toEqual(closed);
  await expect(viewer.locator('.world-figure')).toHaveCSS('animation-name', 'none');
  await page.getByRole('button', { name: '关闭弹窗', exact: true }).click();

  await trigger('garden-grass').hover();
  await expect(trigger('garden-grass').locator('.world-grass-blade').first()).toHaveCSS('animation-name', 'world-grass-sway');
  await expect(trigger('garden-grass').locator('.world-figure')).toHaveCSS('animation-name', 'none');

  await trigger('garden-house').click();
  const smoke = viewer.locator('.reward-chimney-smoke').first();
  await expect(smoke).toHaveCSS('animation-name', 'viewer-chimney-smoke');
  await expect(viewer.locator('.reward-viewer-character')).toHaveCSS('animation-name', 'none');
  const rises = await smoke.evaluate(async element => {
    const [animation] = element.getAnimations();
    animation.pause();
    await animation.ready;
    animation.currentTime = 0;
    const initial = element.getBoundingClientRect();
    animation.currentTime = animation.effect.getTiming().duration * .57;
    const puff = element.getBoundingClientRect();
    return puff.top < initial.top && puff.width > initial.width && Number(getComputedStyle(element).opacity) > .5;
  });
  expect(rises).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(smoke).toHaveCSS('opacity', '0');
  await expect(smoke).toHaveCSS('animation-name', 'none');
});

test('猪猫牛原地摆尾，怪物分别投掷三叉戟、挥斧和吐火球', async ({ page }) => {
  await openCollection(page);
  await page.locator('[data-action="reward-filter"][data-id="world"]').click();
  const art = id => page.locator(`.reward-preview-trigger[data-id="world-${id}"]`);
  async function hoverPart(id, selector, animation) {
    const trigger = art(id);
    await trigger.hover();
    await expect(trigger.locator('.world-figure')).toHaveCSS('animation-name', 'none');
    const target = trigger.locator(selector);
    await expect(target).toHaveCSS('animation-name', animation);
    return target;
  }

  for (const id of ['pig', 'cat', 'cow']) {
    await hoverPart(id, '.world-tail', 'world-tail-wag');
    await expect(art(id).locator('.world-face')).toHaveCSS('animation-name', 'none');
  }
  await page.locator('[data-action="reward-series"][data-id="monsters"]').click();
  for (const id of ['piglin-brute', 'vindicator']) {
    await hoverPart(id, '.world-weapon-arm', 'world-axe-swing');
  }
  const trident = await hoverPart('drowned', '.world-held-trident', 'world-trident-throw');
  const [held, thrown, returning, caught] = await trident.evaluate(async element => {
    const arm = element.parentElement;
    const animations = [element.getAnimations()[0], arm.getAnimations()[0]];
    await Promise.all(animations.map(animation => {
      animation.pause();
      return animation.ready;
    }));
    return [0, .52, .66, .9].map(fraction => {
      for (const animation of animations) animation.currentTime = animation.effect.getTiming().duration * fraction;
      const grip = new DOMPoint(91, 66).matrixTransform(element.getScreenCTM());
      const hand = new DOMPoint(91, 66).matrixTransform(arm.getScreenCTM());
      return Math.hypot(grip.x - hand.x, grip.y - hand.y);
    });
  });
  expect(held).toBeCloseTo(0);
  expect(thrown).toBeGreaterThan(20);
  expect(returning).toBeLessThan(thrown);
  expect(caught).toBeCloseTo(0);

  const fireball = await hoverPart('ghast', '.world-fireball', 'world-fireball');
  const fireballFrames = await fireball.evaluate(async element => {
    const [animation] = element.getAnimations();
    animation.pause();
    await animation.ready;
    return [0, .41, .62, .84].map(fraction => {
      animation.currentTime = animation.effect.getTiming().duration * fraction;
      return { x: element.getBoundingClientRect().x, opacity: Number(getComputedStyle(element).opacity) };
    });
  });
  const [hidden, launch, flying, faded] = fireballFrames;
  expect(hidden.opacity).toBe(0);
  expect(launch.opacity).toBe(1);
  expect(flying.x - launch.x).toBeGreaterThan(20);
  expect(faded.opacity).toBe(0);
});

test.describe('手机预览', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('触控拖动旋转，动态偏好即时生效，界面没有横向溢出', async ({ page }) => {
    await seed(page, { obtained: ['hello-bunny'] });
    await openCollection(page);
    await page.locator('[data-action="reward-detail"][data-id="hello-bunny"]').tap();
    const stage = page.getByRole('slider');
    const bounds = await stage.boundingBox();
    const session = await page.context().newCDPSession(page);
    const horizontal = bounds.x + bounds.width / 2;
    const vertical = bounds.y + bounds.height / 2;
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: horizontal, y: vertical }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: horizontal + 50, y: vertical - 15 }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(stage).toHaveAttribute('aria-valuenow', '40');
    await page.getByRole('button', { name: '回正', exact: true }).tap();
    await expect(stage).toHaveAttribute('aria-valuenow', '0');
    await page.getByRole('button', { name: '向右旋转', exact: true }).tap();
    await expect(stage).toHaveAttribute('aria-valuenow', '30');
    await page.getByRole('button', { name: '回正', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(stage).toHaveAttribute('aria-valuenow', '0');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('.reward-viewer')).not.toHaveClass(/viewer-motion/);
    await expect(page.locator('.reward-viewer .reward-art > g')).toHaveCSS('animation-name', 'none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('.reward-viewer')).toHaveClass(/viewer-motion/);
    await expect(page.locator('.reward-viewer .reward-art > g')).toHaveCSS('animation-name', 'viewer-hop');
    expect(await page.locator('.reward-detail-dialog').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: 'artifacts/reward-preview-mobile.png' });
  });
});
