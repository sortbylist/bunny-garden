import { test, expect } from '@playwright/test';
import { defaultState } from '../../src/engine.js';
import { initializeRewards, grantRewards, rewardCatalog } from '../../src/rewards.js';
import { rewardTopics } from '../../src/reward-curriculum.js';
import { phonicsQuestionById } from '../../src/phonics-engine.js';
import { mathTopics } from '../../src/math-topics.js';
import { advanceTopic, answerTopic, startTopicRound, topicDefaults } from '../../src/chinese-engine.js';
import { openMyMenu, selectTopic, seedStoredState as seed, setRoundLength, stored } from './helpers.js';

function fresh() { const state = defaultState(); initializeRewards(state); return state; }

async function pauseRewardClock(page) {
  const now = Date.now();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 60_000);
}

test('收藏总则、分类和特例帮助支持摘要、全文、返回焦点与未解锁范围', async ({ page }) => {
  await page.goto('/');
  await openMyMenu(page, '[data-action="reward-collection"]');
  await expect(page.locator('.reward-card')).toHaveCount(rewardCatalog.length);
  const general = page.getByRole('button', { name: '查看收藏册规则', exact: true });
  await general.hover();
  await expect(page.locator('#reward-help-all')).toBeVisible();
  await expect(page.locator('#reward-help-all')).toContainText('点击查看完整说明。');
  expect([...(await page.locator('#reward-help-all').textContent())].length).toBeLessThanOrEqual(100);
  await expect(general).not.toContainText('点击查看完整说明');
  await general.click();
  await expect(page.locator('.reward-help-content')).toContainText('最近90天');
  expect(await page.locator('.reward-help-tooltip:popover-open').count()).toBe(0);
  for (const category of ['sticker', 'badge', 'medal', 'decoration', 'animals', 'monsters', 'weapons']) {
    const categoryButton = page.locator(`.reward-help-links [data-id="${category}"]`);
    const title = await categoryButton.textContent();
    await categoryButton.click();
    await expect(page.getByRole('dialog')).toHaveAccessibleName(title.trim());
    await expect(page.getByRole('button', { name: '返回上一级规则', exact: true })).toBeVisible();
    await page.getByRole('button', { name: '返回上一级规则', exact: true }).click();
    await expect(page.locator('.reward-help-content')).toContainText('最近90天');
    await expect(categoryButton).toBeFocused();
  }
  await page.getByRole('button', { name: '返回收藏册', exact: true }).click();
  await expect(general).toBeFocused();
  expect(await page.locator('.reward-help-tooltip:popover-open').count()).toBe(0);
  await page.mouse.move(0, 0);
  await general.hover();
  await expect(page.locator('#reward-help-all')).toBeVisible();
  await page.locator('[data-action="reward-filter"][data-id="medal"]').click();
  await expect(page.locator('.reward-card')).toHaveCount(15);
  await page.getByRole('button', { name: '查看奖牌规则', exact: true }).click();
  await expect(page.locator('.reward-help-content')).toContainText('12个小节');
  await page.getByRole('button', { name: '返回收藏册', exact: true }).click();
  const specific = page.getByRole('button', { name: '查看数与运算金牌获得条件', exact: true });
  await specific.click();
  await expect(page.locator('.reward-scope')).toContainText('混合运算');
  await expect(page.locator('.reward-scope')).toContainText('练习待达标');
  await page.getByRole('button', { name: '关闭弹窗', exact: true }).click();
  await expect(page.locator('[data-action="reward-filter"][data-id="medal"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(specific).toBeFocused();
});

test('从领奖提示打开预览，关闭后直接返回学习页并继续奖励队列', async ({ page }) => {
  const state = fresh();
  for (let index = 0; index < 10; index++) grantRewards(state, { type: 'answer', question: { id: `queued-${index}` } });
  await seed(page, state);
  await pauseRewardClock(page);
  await page.goto('/');
  await expect(page.locator('.reward-notice')).toContainText('好奇放大镜');
  await page.getByRole('button', { name: '知道了', exact: true }).click();
  await page.clock.runFor(250);
  await expect(page.locator('.reward-notice')).toContainText('木剑');
  await page.getByRole('button', { name: '知道了', exact: true }).click();
  await page.clock.runFor(250);
  await expect(page.locator('.reward-notice')).toContainText('知识纸飞机');
  await expect(page.locator('.reward-notice .reward-plane')).toHaveCSS('animation-name', 'viewer-plane-orbit');
  await page.locator('.reward-notice-view').click();
  await expect(page.locator('.reward-notice')).toHaveCount(0);
  expect((await stored(page)).rewards.pending).toEqual(['world-bow', 'garden-sprout']);
  await expect(page.locator('#reward-detail-name')).toHaveText('知识纸飞机');
  const plane = page.locator('.reward-detail .reward-plane');
  await expect(plane).toHaveCSS('animation-name', 'viewer-plane-orbit');
  await expect(plane).toHaveCSS('animation-iteration-count', '1');
  await page.locator('.reward-viewer-scene').evaluate(scene => {
    for (const animation of scene.getAnimations({ subtree: true })) animation.finish();
  });
  await expect(page.locator('[data-viewer-action="motion"]')).toHaveText('播放动效');
  await expect(plane).toHaveCSS('animation-name', 'none');
  await page.locator('[data-viewer-action="motion"]').click();
  await expect(plane).toHaveCSS('animation-name', 'viewer-plane-orbit');
  await page.clock.runFor(6_000);
  await expect(page.locator('#reward-detail-name')).toBeVisible();
  await expect(page.locator('.reward-notice')).toHaveCount(0);
  await page.getByRole('button', { name: '关闭弹窗', exact: true }).click();
  await expect(page.locator('#dialog')).toBeHidden();
  await expect(page.locator('.reward-notice')).toContainText('弓');
  await page.getByRole('button', { name: '知道了', exact: true }).click();
  await page.clock.runFor(250);
  await expect(page.locator('.reward-notice')).toContainText('窗边小树苗');
  await page.reload();
  await expect(page.locator('.reward-notice')).toContainText('窗边小树苗');
  expect((await stored(page)).rewards.pending).toEqual(['garden-sprout']);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.reward-notice .reward-art > g')).toHaveCSS('animation-name', 'none');
  await page.locator('.reward-notice-view').click();
  await expect(page.locator('#reward-detail-name')).toHaveText('窗边小树苗');
  await expect(page.locator('.reward-detail .reward-art > g')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('[data-viewer-action="motion"]')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.locator('#dialog')).toBeHidden();
  await expect(page.locator('.reward-notice')).toHaveCount(0);
});

test('单件和多件课程奖都手动领取，菜单、分类及红字持续提示', async ({ page }) => {
  const state = fresh();
  const topic = rewardTopics.find(item => item.id === 'math-multiplication');
  for (const section of topic.sections) {
    state.rewards.confirmed.push(...section.learnIds);
    const questionIds = section.questionIds.slice(0, 5);
    state.rewards.mastery[section.id] = { version: 1, time: Date.now(), questionIds, correctIds: questionIds };
  }
  await seed(page, state);
  await pauseRewardClock(page);
  await page.goto('/');
  await expect(page.locator('[data-reward-notice="claims"]')).toContainText('乘法小能手待领取');
  await page.getByRole('button', { name: '去领取' }).click();
  const claim = page.getByRole('button', { name: '领取乘法小能手' });
  await expect(claim).toBeFocused();
  await expect(page.locator('.collection-claim-summary')).toHaveText('乘法小能手待领取');
  await expect(page.locator('[data-action="reward-filter"][data-id="badge"] .reward-claim-dot')).toBeVisible();
  await expect(page.locator('.collection-grid .viewer-motion')).toHaveCount(0);
  await page.reload();
  await openMyMenu(page, '[data-action="reward-collection"]');
  await expect(claim).toBeVisible();
  await claim.click();
  await expect(claim).toHaveCount(0);
  await expect(page.locator('.collection-claim-summary')).toHaveCount(0);
  expect((await stored(page)).rewards.unlocks['topic-math-multiplication']).toBeTruthy();
  await page.getByRole('button', { name: '关闭弹窗' }).click();
  await page.locator('.my-menu-toggle').click();
  await expect(page.locator('.my-menu [data-action="reward-collection"] .reward-claim-dot')).toHaveCount(0);
});

test('待领奖跨分类时合并提示数量，领取后各分类提示独立更新', async ({ page }) => {
  const state = fresh();
  state.rewards.claims = ['topic-math-multiplication', 'stage-math-1-bronze'];
  state.rewards.totals.stars = 24;
  state.rewards.unlocks['garden-sprout'] = Date.now();
  state.rewards.claimNotice = true;
  await seed(page, state);
  await pauseRewardClock(page);
  await page.goto('/');
  await expect(page.locator('[data-reward-notice="claims"]')).toContainText('有 3 件奖品待领取');
  await page.getByRole('button', { name: '去领取' }).click();
  await expect(page.locator('[data-action="reward-filter"][data-id="all"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.collection-claim-summary')).toHaveText('有 3 件奖品待领取');
  await page.getByRole('button', { name: '领取乘法小能手' }).click();
  await expect(page.locator('.collection-claim-summary')).toHaveText('有 2 件奖品待领取');
  await page.getByRole('button', { name: '领取草方块' }).click();
  await expect(page.locator('.collection-claim-summary')).toHaveText('数与运算铜牌待领取');
  await expect(page.locator('[data-action="reward-filter"][data-id="badge"] .reward-claim-dot')).toHaveCount(0);
  await expect(page.locator('[data-action="reward-filter"][data-id="decoration"] .reward-claim-dot')).toHaveCount(0);
  await expect(page.locator('[data-action="reward-filter"][data-id="medal"] .reward-claim-dot')).toHaveCount(1);
});

test('已有 24 颗星时启动即提示领取草方块，刷新后仍可领取且不扣星', async ({ page }) => {
  const state = fresh();
  state.rewards.totals.stars = 24;
  state.rewards.unlocks['garden-sprout'] = Date.now();
  await seed(page, state);
  await pauseRewardClock(page);
  await page.goto('/');
  const notice = page.locator('[data-reward-notice="claims"]');
  const myMenu = page.locator('.my-menu-toggle');
  const myDot = myMenu.locator('small .reward-claim-dot');
  await expect(myDot).toBeVisible();
  await expect(myMenu).toHaveAccessibleName('打开我的菜单，有奖品待领取');
  await expect(notice).toContainText('草方块待领取');
  await notice.getByRole('button', { name: '去领取' }).click();
  const filter = page.locator('[data-action="reward-filter"][data-id="decoration"]');
  const claim = page.getByRole('button', { name: '领取草方块' });
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
  await expect(filter.locator('.reward-claim-dot')).toBeVisible();
  await expect(claim).toBeFocused();
  await expect(page.locator('.collection-claim-summary')).toHaveText('草方块待领取');
  await expect(page.locator('.collection-star-goal')).toHaveText('再得 6 星，可获得晴天花盆');

  await page.reload();
  await expect(notice).toHaveCount(0);
  await expect(myDot).toBeVisible();
  await myMenu.click();
  const collection = page.locator('.my-menu [data-action="reward-collection"]');
  await expect(collection.locator('.reward-claim-dot')).toBeVisible();
  await collection.click();
  await filter.click();
  await expect(claim).toBeVisible();
  await claim.click();
  await expect(claim).toHaveCount(0);
  await expect(filter.locator('.reward-claim-dot')).toHaveCount(0);
  await expect(page.locator('[data-reward="garden-grass"] [data-action="equip-reward"]')).toBeVisible();
  await page.getByRole('button', { name: '关闭弹窗' }).click();
  await expect(myDot).toHaveCount(0);
  await expect(myMenu).toHaveAccessibleName('打开我的菜单');
  await page.reload();
  await expect(myDot).toHaveCount(0);
  const saved = (await stored(page)).rewards;
  expect(saved.unlocks['garden-grass']).toBeTruthy();
  expect(saved.claims).toEqual([]);
  expect(saved.totals.stars).toBe(24);
});

test('新获得的成长星在右上角余额左侧短暂显示，点击余额打开明细', async ({ page }) => {
  const state = fresh();
  state.rewards.unlocks['hello-bunny'] = Date.now();
  await seed(page, state);
  await pauseRewardClock(page);
  await page.goto('/');
  await page.locator('[data-action="known"]').click();
  const counter = page.locator('.star-counter');
  const delta = page.locator('.star-counter-wrap > [data-star-delta]');
  await expect(delta).toHaveText('+1');
  await expect(counter.locator('b')).toHaveText('1');
  const deltaBounds = await delta.boundingBox();
  expect(deltaBounds.x + deltaBounds.width).toBeLessThan((await counter.boundingBox()).x);
  await expect(counter.locator('.icon').first()).toBeVisible();
  const rise = await delta.evaluate(element => {
    const [animation] = element.getAnimations();
    animation.pause();
    animation.currentTime = 0;
    const start = element.getBoundingClientRect().y;
    animation.currentTime = 1700;
    return { movedUp: element.getBoundingClientRect().y < start, fading: Number(getComputedStyle(element).opacity) < 1 };
  });
  expect(rise).toEqual({ movedUp: true, fading: true });
  await expect(page.locator('.reward-notice')).toHaveCount(0);
  await counter.click();
  const ledger = page.getByRole('dialog', { name: '每颗星星，都有来处' });
  await expect(ledger.locator('.reward-ledger')).toContainText('认识学习项目：a');
  await ledger.getByRole('button', { name: '关闭弹窗' }).click();
  await page.locator('[data-action="known"]').click();
  await expect(delta).toHaveText('+1');
  await expect(counter.locator('b')).toHaveText('2');
  await page.clock.runFor(1_000);
  await expect(delta).toBeVisible();
  await page.clock.runFor(900);
  await expect(delta).toBeHidden();
});

test('花掉部分成长星后，仍按累计星数解锁并说明达标原因', async ({ page }) => {
  const state = fresh();
  state.rewards.totals.stars = 99;
  for (const id of ['hello-bunny', 'garden-sprout', 'garden-grass', 'garden-flower', 'garden-chest', 'garden-pinwheel']) {
    state.rewards.unlocks[id] = Date.now();
  }
  state.farm = { spent: 90, adopted: {} };
  await seed(page, state);
  await pauseRewardClock(page);
  await page.goto('/');
  const counter = page.locator('.star-counter');
  await expect(counter).toHaveText('9');
  await page.locator('[data-action="known"]').click();
  await expect(counter).toHaveText('10');
  await expect(counter).toHaveAccessibleName('可用成长星 10');
  const notice = page.locator('[data-reward-notice="garden-house"]');
  await expect(notice).toContainText('解锁了小兔阅读屋');
  await expect(notice).toContainText('你一共攒到过 100 颗成长星！');
  await notice.getByRole('button', { name: '查看', exact: true }).click();
  await page.getByRole('button', { name: '在收藏册查看' }).click();
  await expect(page.locator('.stars-small')).toHaveText('累计获得 100 颗成长星');
  await page.getByRole('button', { name: '关闭弹窗' }).click();
  await counter.click();
  await expect(page.locator('.stars-total')).toHaveText('可用 10 颗成长星');
  const profile = await stored(page);
  expect(profile.rewards.totals.stars).toBe(100);
  expect(profile.farm.spent).toBe(90);
});

test('普通收藏奖励悬停和聚焦时仍在 5 秒自动收起并继续下一件', async ({ page }) => {
  const state = fresh();
  for (let index = 0; index < 10; index++) grantRewards(state, { type: 'answer', question: { id: `automatic-${index}` } });
  await seed(page, state);
  await pauseRewardClock(page);
  await page.goto('/');
  const notice = page.locator('.reward-notice');
  await expect(notice).toContainText('好奇放大镜');
  await notice.hover();
  await notice.getByRole('button', { name: '查看', exact: true }).focus();
  await page.clock.runFor(4_000);
  await expect(notice).toContainText('好奇放大镜');
  await page.clock.runFor(1_300);
  await expect(notice).toContainText('木剑');
});

test('金牌颁奖显示 5 秒后自动收起并继续队列', async ({ page }) => {
  const state = fresh();
  state.rewards.unlocks['stage-math-1-gold'] = Date.now();
  state.rewards.unlocks['garden-golden-flower'] = Date.now();
  state.rewards.pending = ['stage-math-1-gold', 'garden-golden-flower'];
  await seed(page, state);
  await pauseRewardClock(page);
  await page.goto('/');
  const gold = page.locator('.gold-celebration');
  await expect(gold).toBeVisible();
  await page.clock.runFor(4_999);
  await expect(gold).toBeVisible();
  await page.clock.runFor(251);
  await expect(gold).toHaveCount(0);
  await expect(page.locator('.reward-notice')).toContainText('金色向日葵');
});

test('金牌居中颁奖、主动收下后继续队列，支持手机与减少动态效果', async ({ page }) => {
  const state = fresh();
  state.rewards.unlocks['stage-math-1-gold'] = Date.now();
  state.rewards.unlocks['garden-golden-flower'] = Date.now();
  state.rewards.pending = ['stage-math-1-gold', 'garden-golden-flower'];
  await seed(page, state);
  await page.goto('/');
  const gold = page.locator('.gold-celebration');
  await expect(gold).toBeVisible();
  await expect(gold).toContainText('数与运算金牌');
  await expect(gold).toHaveClass(/gold-motion/);
  const animatedPrize = gold.locator('.gold-prize .reward-viewer-character');
  await expect(animatedPrize).toHaveCSS('animation-name', 'gold-arrive');
  await page.screenshot({ path: 'artifacts/reward-gold-desktop.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(animatedPrize).toHaveCSS('animation-name', 'none');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'artifacts/reward-gold-mobile.png' });
  await page.getByRole('button', { name: '太棒啦，收下金牌', exact: true }).click();
  await expect(gold).toHaveCount(0);
  await expect(page.locator('.reward-notice')).toContainText('金色向日葵');
  expect((await stored(page)).rewards.pending).toEqual(['garden-golden-flower']);
});

test('数学练习在最后一题作答时结算，查看结果和刷新不重复发奖', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '数学', exact: true }).click();
  await selectTopic(page, '数的认识', 'math');
  await page.locator('[data-action="ct-known"]').click();
  await page.locator('[data-action="ct-known"]').click();
  const shortcut = page.getByRole('tab', { name: '练习', exact: true });
  const sectionId = `math-numbers/${await shortcut.getAttribute('data-category')}`;
  await shortcut.click();
  await expect(page.locator('.ct-quiz')).toBeVisible();
  const questions = (await stored(page)).topics['math-numbers'].round.questions;
  expect(questions).toHaveLength(10);
  for (const [index, question] of questions.entries()) {
    if (index === questions.length - 1) await page.getByRole('button', { name: question.options.find(option => option !== question.answer), exact: true }).click();
    else await page.getByRole('button', { name: question.answer, exact: true }).click();
    if (index < questions.length - 1) await page.locator('[data-action="ct-advance"]').click();
  }
  const beforeResults = (await stored(page)).rewards;
  expect(beforeResults.weaponSteps).toBe(9);
  expect(beforeResults.unlocks['world-chicken']).toBeTruthy();
  expect(beforeResults.unlocks['world-slime']).toBeTruthy();
  expect(beforeResults.mastery[sectionId].correctIds).toHaveLength(9);
  await page.reload();
  const last = questions.at(-1);
  await page.getByRole('button', { name: last.answer, exact: true }).click();
  expect((await stored(page)).rewards.unlocks['world-wood-sword']).toBeTruthy();
  await page.getByRole('button', { name: '查看本轮结果', exact: true }).click();
  await expect(page.locator('.section-reward-panel')).toHaveCount(0);
  const saved = await stored(page);
  expect(saved.rewards.unlocks['world-chicken']).toBeTruthy();
  expect(saved.rewards.unlocks['world-slime']).toBeTruthy();
  expect(saved.rewards.mastery[sectionId].correctIds).toHaveLength(9);
  expect(saved.rewards.events.filter(event => event.kind === 'section')).toHaveLength(1);
  expect(saved.rewards.events.filter(event => event.kind === 'daily')).toHaveLength(1);
  expect(saved.rewards.unlocks['sections-1']).toBeTruthy();
  await page.reload();
  expect((await stored(page)).rewards.mastery[sectionId].correctIds).toHaveLength(9);
});

test('旧档已答最后一题的练习恢复时自动结算', async ({ page }) => {
  const state = fresh();
  const topic = mathTopics.find(item => item.id === 'math-addition');
  state.subject = 'math';
  state.features.math = topic.id;
  const progress = state.topics[topic.id] = topicDefaults(topic);
  startTopicRound(topic, progress, 'carry');
  for (const [index, question] of progress.round.questions.entries()) {
    answerTopic(progress, question.answer);
    if (index < progress.round.questions.length - 1) advanceTopic(topic, progress);
  }
  await seed(page, state);
  await page.goto('/');
  await expect(page.getByRole('button', { name: '查看本轮结果', exact: true })).toBeVisible();
  expect((await stored(page)).rewards.unlocks['world-chicken']).toBeTruthy();
  await page.reload();
  const restored = await stored(page);
  expect(restored.rewards.events.filter(event => event.kind === 'section')).toHaveLength(1);
  expect(restored.history.filter(entry => entry.topicId === topic.id)).toHaveLength(1);
});

test('英语认读与五题达标接入统一奖励，科目间共享每日星星', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '英语', exact: true }).click();
  await page.locator('[data-action="ph-known"]').click();
  expect((await stored(page)).rewards.events.some(event => event.id.startsWith('learn:english:'))).toBe(true);
  await page.getByRole('tab', { name: '练习', exact: true }).click();
  await setRoundLength(page, 5);
  for (let index = 0; index < 5; index++) {
    const english = (await stored(page)).phonics;
    const round = english.sessions[`mixed:lesson:${english.lessonId}:5`];
    const identifier = round.ids[round.index];
    const question = phonicsQuestionById.get(identifier);
    if (question.kind === 'spelling') {
      await page.locator('#ph-spelling-input').fill(question.answer);
      await page.locator('#ph-spelling-form button[type="submit"]').click();
    } else await page.locator(`[data-action="ph-answer"][data-value=${JSON.stringify(question.answer)}]`).click();
    if (index < 4) await page.locator('[data-action="ph-next-question"]').click();
  }
  const saved = await stored(page);
  expect(saved.rewards.mastery['english/lesson-1'].correctIds).toHaveLength(5);
  expect(saved.rewards.events.filter(event => event.kind === 'daily')).toHaveLength(1);
  expect(saved.rewards.events.filter(event => event.kind === 'solve' && event.id.startsWith('solve:english:'))).toHaveLength(5);
  await page.getByRole('button', { name: '查看本轮结果', exact: true }).click();
  expect((await stored(page)).rewards.events.filter(event => event.kind === 'daily')).toHaveLength(1);
});
