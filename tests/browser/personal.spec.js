import { test, expect } from '@playwright/test';
import { createRound, defaultState } from '../../src/engine.js';
import { grantRewards, initializeRewards } from '../../src/rewards.js';
import { chooseMode, openMyMenu, seedStoredState, stored, setRoundLength } from './helpers.js';

async function stars(page) { return page.locator('.topbar .star-counter b').textContent(); }

test('拼音玩法按分类单行显示，保存选择，常用复习入口及字号可见', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.play-selector')).not.toContainText('今天，想怎么玩？');
  await expect(page.getByRole('tab', { name: '学习', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.mode-navigation .nav-tabs .play-mode')).toHaveCount(9);
  await expect(page.locator('[data-action="toggle-modes"]')).toHaveCount(0);
  await expect(page.locator('.play-selector')).not.toContainText('声母学习');
  await page.locator('.my-menu-toggle').click();
  const records = page.locator('.my-menu [data-id="records"]');
  expect(await records.evaluate(element => parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(14);
  await records.click();
  await expect(page.locator('.review-library')).toContainText('练习记录');
  await page.locator('[data-action="library-exit"]').click();
  await page.reload();
  await expect(page.getByRole('tab', { name: '学习', exact: true })).toHaveAttribute('aria-selected', 'true');
  await chooseMode(page, 'hanzi');
  await expect(page.locator('.play-selector .nav-tabs .selected')).toContainText('看字选拼音');
  await page.reload();
  await expect(page.getByRole('tab', { name: '练习', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.play-selector .nav-tabs .selected')).toContainText('看字选拼音');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.mode-navigation .nav-tabs .selected')).toContainText('看字选拼音');
  await chooseMode(page, 'sequence');
  await expect(page.getByRole('tab', { name: '学习', exact: true })).toHaveAttribute('aria-selected', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('头像一致，昵称保存且按文本显示，错题从我的菜单打开', async ({ page }) => {
  await page.goto('/');
  const source = await page.locator('.brand img').getAttribute('src');
  await expect(page.locator('.my-menu-toggle img')).toHaveAttribute('src', source);
  await page.locator('.my-menu-toggle').click();
  const menu = page.locator('.my-menu');
  await expect(menu.getByRole('button', { name: '设置昵称' })).toHaveCount(0);
  await menu.getByRole('button', { name: '学习设置' }).click();
  const settings = page.getByRole('dialog', { name: '学习设置' });
  const nicknameRow = settings.getByRole('button', { name: /昵称/ });
  await nicknameRow.click();
  await page.locator('#nickname').fill('不保存');
  await page.getByRole('button', { name: '返回学习设置' }).click();
  await expect(nicknameRow).toBeFocused();
  await expect(nicknameRow).not.toContainText('不保存');
  await nicknameRow.click();
  await page.locator('#nickname').fill('你'.repeat(13));
  await page.locator('#nickname-form [type="submit"]').click();
  await expect(page.locator('#nickname-error')).toContainText('1–12');
  await page.locator('#nickname').fill('<b>小兔</b>');
  await page.locator('#nickname-form [type="submit"]').click();
  await expect(nicknameRow).toBeFocused();
  await expect(nicknameRow.locator('.setting-value')).toHaveText('<b>小兔</b>');
  await expect(nicknameRow.locator('.setting-value b')).toHaveCount(0);
  await page.locator('[data-action="close-dialog"]').click();
  await page.reload();
  await expect(page.locator('.my-menu-toggle')).toContainText('<b>小兔</b>');
  await chooseMode(page, 'rules');
  await page.locator('[data-action="skip"]').click();
  await openMyMenu(page, '[data-id="mistakes"]');
  await expect(page.locator('#library-title')).toHaveText('错题本');
  await expect(page.locator('.my-menu')).not.toHaveAttribute('open', '');
  await page.setViewportSize({ width: 390, height: 844 });
  const returnButton = page.getByRole('button', { name: '返回课程' });
  await expect(returnButton).toHaveCSS('font-size', '16px');
  expect((await returnButton.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await returnButton.click();
  await expect(page.locator('.review-library')).toHaveCount(0);
});

test('认读星星去重、规则流水可查、贴纸展示与收藏册定位不再次发奖', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-action="known"]').click();
  expect(await stars(page)).toBe('1');
  await expect(page.locator('.reward-notice')).toContainText('出发小兔');
  await page.locator('[data-action="previous"]').click();
  await page.locator('[data-action="practice-later"]').click();
  await page.locator('[data-action="previous"]').click();
  await page.locator('[data-action="known"]').click();
  expect(await stars(page)).toBe('1');
  await page.reload();
  await page.locator('.star-counter').click();
  await expect(page.locator('.reward-ledger')).toContainText('认识学习项目：a');
  await expect(page.locator('.reward-rule-list')).toContainText('每天奖励一次');
  await page.locator('dialog [data-action="reward-collection"]').click();
  await expect(page.locator('.reward-card')).toHaveCount(214);
  await expect(page.locator('[data-reward="hello-bunny"]')).toHaveClass(/unlocked/);
  await page.locator('[data-action="equip-reward"][data-id="hello-bunny"]').click();
  await expect(page.locator('[data-reward="hello-bunny"]')).toContainText('展示中');
  const preview = page.getByRole('button', { name: '放大查看出发小兔', exact: true });
  await preview.click();
  await page.getByRole('button', { name: '在收藏册查看', exact: true }).click();
  await expect(preview).toBeFocused();
  expect(await stars(page)).toBe('1');
  await page.locator('[data-action="close-dialog"]').click();
  await expect(page.locator('.garden-display')).toContainText('出发小兔');
  await page.reload();
  await expect(page.locator('.garden-display')).toContainText('出发小兔');
});

test('答错重试可收获新题星，完成有效练习每日加星，错题独立改正再奖励', async ({ page }) => {
  await page.goto('/');
  await chooseMode(page, 'rules');
  await setRoundLength(page, 5);
  const sessionKey = 'rules:all:all:retroflex:5';
  const questions = (await stored(page)).sessions[sessionKey].questions;
  for (let index = 0; index < 5; index++) {
    const question = questions[index];
    if (index === 0) await page.locator(`[data-action="answer"][data-value="${question.options.find(option => option !== question.answer)}"]`).click();
    await page.locator(`[data-action="answer"][data-value="${question.answer}"]`).click();
    if (index < 4) await page.locator('[data-action="next-question"]').click();
  }
  expect(await stars(page)).toBe('8');
  await page.getByRole('button', { name: '查看本轮结果', exact: true }).click();
  expect(await stars(page)).toBe('8');
  await expect(page.locator('.my-menu [data-id="mistakes"]')).toHaveText('错题本（1）');
  await chooseMode(page, 'mistakes');
  await page.locator(`[data-action="answer"][data-value="${questions[0].answer}"]`).click();
  expect(await stars(page)).toBe('10');
  expect((await stored(page)).rewards.unlocks['brave-mushroom']).toBeTruthy();
  expect((await stored(page)).rewards.unlocks['garden-sprout']).toBeTruthy();
  await page.locator('[data-action="library-next"]').click();
  await page.getByRole('button', { name: '回到错题本' }).click();
  await expect(page.locator('.my-menu [data-id="mistakes"]')).toHaveText('错题本（0）');
  expect(await stars(page)).toBe('10');
  await openMyMenu(page, '[data-action="reward-collection"]');
  await page.locator('[data-action="reward-filter"][data-id="decoration"]').click();
  await page.locator('[data-action="equip-reward"][data-id="garden-sprout"]').click();
  await page.locator('[data-action="close-dialog"]').click();
  await page.locator('[data-action="library-exit"]').click();
  await expect(page.locator('.garden-display')).toContainText('窗边小树苗');
});

test('错题复习底部奖励可收起和定位到收藏册，同一题只奖励一次独立改正', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  const state = defaultState();
  const round = createRound('rules', state, 10);
  const [question] = round.questions;
  initializeRewards(state);
  grantRewards(state, { type: 'answer', question });
  for (let index = 0; index < 7; index++) grantRewards(state, { type: 'answer', question: { id: `previous-answer-${index}` } });
  state.rewards.pending = [];
  state.mistakes = [{ question, attempts: 1, time: Date.now() }];
  state.mode = 'rules';
  state.sessions['rules:all:all:retroflex:10'] = round;
  await seedStoredState(page, state);
  await page.goto('/');
  await openMyMenu(page, '[data-action="reward-collection"]');
  const collection = page.getByRole('dialog', { name: '我的奖励收藏册' });
  await collection.getByRole('button', { name: '徽章', exact: true }).click();
  await collection.getByRole('button', { name: '关闭弹窗' }).click();

  const review = page.getByRole('dialog', { name: '错题复习' });
  const notice = review.locator('.reward-notice');
  const wrong = question.options.find(option => option !== question.answer);
  const answer = (container, value) => container.locator('[data-action="answer"]').filter({ has: page.getByText(value, { exact: true }) });
  const corrections = async () => (await stored(page)).rewards.events.filter(event => event.kind === 'review' && event.stars > 0);
  const complete = review.getByRole('button', { name: '完成复习' });
  const back = review.getByRole('button', { name: '回到错题本' });

  await chooseMode(page, 'mistakes');
  await answer(review, question.answer).click();
  await expect(notice).toContainText('勇气小蘑菇');
  await expect(notice).toHaveCSS('position', 'sticky');
  await expect(notice).toHaveCSS('bottom', '0px');
  await notice.evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)));
  const dialogBounds = await review.boundingBox();
  const noticeBounds = await notice.boundingBox();
  const bottomGap = dialogBounds.y + dialogBounds.height - noticeBounds.y - noticeBounds.height;
  expect(bottomGap).toBeGreaterThanOrEqual(0);
  expect(bottomGap).toBeLessThan(35);

  const acknowledge = notice.getByRole('button', { name: '知道了', exact: true });
  const view = notice.getByRole('button', { name: '查看', exact: true });
  await expect(acknowledge).toHaveCSS('text-decoration-line', 'underline');
  await expect(view).toHaveCSS('background-color', 'rgb(241, 228, 189)');
  expect((await acknowledge.boundingBox()).x).toBeLessThan((await view.boundingBox()).x);
  await acknowledge.click();
  await expect(notice).toContainText('窗边小树苗');
  expect((await stored(page)).rewards.pending).toEqual(['garden-sprout']);

  await view.click();
  await expect(page.locator('#reward-detail-name')).toHaveText('窗边小树苗');
  await page.getByRole('button', { name: '在收藏册查看', exact: true }).click();
  await expect(collection.getByRole('button', { name: '全部', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const item = collection.getByRole('button', { name: '放大查看窗边小树苗', exact: true });
  await expect(item).toBeFocused();
  await expect(item).toBeInViewport({ ratio: 1 });
  await expect(item.locator('.viewer-motion')).toHaveCount(1);
  const highlighted = collection.locator('.reward-card.highlighted');
  await expect(highlighted).toHaveAttribute('data-reward', 'garden-sprout');
  const other = collection.getByRole('button', { name: '放大查看晴天花盆', exact: true });
  await other.hover();
  await expect(other.locator('.viewer-motion')).toHaveCount(1);
  await expect(item.locator('.viewer-motion')).toHaveCount(0);
  await page.mouse.move(0, 0);
  await expect(collection.locator('.viewer-motion')).toHaveCount(0);
  await expect(highlighted).toHaveAttribute('data-reward', 'garden-sprout');
  expect(await collection.locator('.collection-body').evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  await collection.getByRole('button', { name: '关闭弹窗' }).click();
  await expect(complete).toBeVisible();
  await expect(notice).toHaveCount(0);
  await complete.click();
  await back.click();
  expect(await corrections()).toHaveLength(1);

  await page.getByRole('button', { name: '返回课程' }).click();
  await answer(page.locator('#main-content'), wrong).click();
  for (const attempt of [1, 2]) {
    await chooseMode(page, 'mistakes');
    await answer(review, wrong).click();
    if (attempt === 1) await answer(review, question.answer).click();
    else await review.getByRole('button', { name: '看答案' }).click();
    await expect(notice).toHaveCount(0);
    await complete.click();
    await back.click();
    expect(await corrections()).toHaveLength(1);
    expect((await stored(page)).mistakes.map(entry => entry.question.id)).toEqual([question.id]);
    expect((await stored(page)).history.filter(entry => entry.name === '拼音学习 · 错题复习' && entry.correct === 0)).toHaveLength(attempt);
  }

  await chooseMode(page, 'mistakes');
  await answer(review, question.answer).click();
  await complete.click();
  expect(await corrections()).toHaveLength(1);
  expect((await stored(page)).mistakes).toHaveLength(0);
});

test('末项发奖和本节练习同时可见，减少动态效果生效，清空记录包含奖励昵称', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('[data-action="map-group"][data-id="single"]').click();
  await page.locator('.learning-lesson-list [data-action="jump"][data-index="5"]').click();
  await page.locator('[data-action="known"]').click();
  await expect(page.locator('.card-navigation [data-action="pinyin-section-practice"]')).toBeVisible();
  await expect(page.locator('.reward-notice')).toContainText('出发小兔');
  const animation = await page.locator('.reward-notice').evaluate(element => getComputedStyle(element).animationName);
  expect(animation).toBe('none');
  await page.locator('.reward-notice-ack').click();
  await page.locator('[data-action="settings"]').click();
  await page.locator('input[data-setting="animations"]').uncheck();
  await page.locator('[data-action="reset-confirm"]').click();
  await expect(page.locator('dialog')).toContainText('昵称、星星、贴纸、徽章');
  await page.locator('[data-action="reset-all"]').click();
  expect(await stars(page)).toBe('0');
  expect((await stored(page)).nickname).toBe('小小探索家');
  expect(Object.keys((await stored(page)).rewards.unlocks)).toHaveLength(0);
});

test('手机个人中心、奖励收藏册可操作且没有横向溢出', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('tab', { name: '学习', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.mode-navigation .nav-rail')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.locator('.my-menu-toggle').click();
  await page.locator('.my-menu [data-action="profile"]').click();
  await expect(page.locator('.profile-heading')).toBeVisible();
  await page.locator('[data-action="close-dialog"]').click();
  await openMyMenu(page, '[data-action="reward-collection"]');
  await page.locator('[data-action="reward-filter"][data-id="badge"]').click();
  await expect(page.locator('.reward-card')).toHaveCount(55);
  expect(await page.locator('dialog').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
});
