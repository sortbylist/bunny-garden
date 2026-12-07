import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { mathTopics } from '../../src/math-topics.js';
import { appStorageKey } from '../../src/storage.js';
import { chooseLearningCategory, openMyMenu, selectTopic, stored, setRoundLength, startCombinedPractice } from './helpers.js';

async function subject(page, id) {
  const button = page.locator(`.subjects [data-action="subject"][data-id="${id}"]`);
  if (await page.locator('.mobile-toggle').isVisible() && !await page.locator('#app').evaluate(element => element.classList.contains('mobile-open'))) await page.locator('.mobile-toggle').click();
  await button.click();
}

test('数位与组成跳过题目后序号保持纯数字并单独显示状态', async ({ page }) => {
  await page.goto('/');
  await subject(page, 'math');
  await selectTopic(page, '数的认识', 'math');
  await chooseLearningCategory(page, 'ct', 'place');
  await page.getByRole('tab', { name: '练习', exact: true }).click();

  const questionNumbers = page.locator('.practice-question-map .practice-question-dot');
  await expect(questionNumbers.nth(0)).not.toHaveAttribute('title', '已跳过');
  await page.locator('[data-action="ct-skip"]').click();
  await page.locator('[data-action="ct-advance"]').click();
  await page.locator('[data-action="ct-skip"]').click();

  for (const number of [1, 2]) {
    const skipped = questionNumbers.nth(number - 1);
    await expect(skipped).toHaveText(String(number));
    await expect(skipped).toHaveAccessibleName(`第 ${number} 题，已跳过`);
    await expect(skipped).toHaveClass(/is-skipped/);
    await expect(skipped).toHaveAttribute('title', '已跳过');
  }
});

const paint = locator => locator.evaluate(element => {
  const style = getComputedStyle(element);
  return { background: style.backgroundColor, border: style.border, radius: style.borderRadius, shadow: style.boxShadow };
});

test('数学复用语文的学习卡、练习选项、布局和成长花园', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await selectTopic(page, '标点符号');
  const card = await paint(page.locator('.ct-lesson'));
  const mode = await paint(page.locator('.nav-tabs .play-mode.selected'));
  const garden = await paint(page.locator('.growth-card'));
  const layout = await page.locator('.learning-layout').evaluate(element => getComputedStyle(element).gridTemplateColumns);
  await startCombinedPractice(page);
  const option = await paint(page.locator('.answer-option').first());
  await subject(page, 'math');
  for (const topic of mathTopics) {
    await selectTopic(page, topic.name, 'math');
    await expect(page.locator('.learning-main > .section-title')).toHaveCount(0);
    expect(await paint(page.locator('.ct-lesson'))).toEqual(card);
    expect(await paint(page.locator('.nav-tabs .play-mode.selected'))).toEqual(mode);
    expect(await paint(page.locator('.growth-card'))).toEqual(garden);
    expect(await page.locator('.learning-layout').evaluate(element => getComputedStyle(element).gridTemplateColumns)).toEqual(layout);
    await expect(page.locator('.eyebrow')).toContainText('第一阶段 · 数与运算');
    await expect(page.getByRole('switch', { name: '拼音辅助' })).toHaveCount(0);
    await startCombinedPractice(page);
    expect(await paint(page.locator('.answer-option').first())).toEqual(option);
    await page.locator('[data-action="ct-learn"]').click();
  }
  expect(errors).toEqual([]);
});

for (const topic of mathTopics) {
  test(`${topic.name}的所有小分类都有学习卡、参考思路和专项练习`, async ({ page }) => {
    await page.goto('/');
    await subject(page, 'math');
    await selectTopic(page, topic.name, 'math');
    await expect(page.locator('.round-settings')).toHaveCount(0);
    await startCombinedPractice(page);
    await setRoundLength(page, 20);
    await page.locator('[data-action="ct-learn"]').click();
    for (const category of topic.categories) {
      await chooseLearningCategory(page, 'ct', category.id);
      await expect(page.locator('.ct-lesson .category-badge')).toHaveText(`学习 · ${category.name}`);
      await expect(page.locator('.learning-lesson-list button')).toHaveCount(2);
      await page.locator('[data-action="ct-activity-example"]').click();
      await expect(page.locator('.ct-sample')).not.toBeEmpty();
      await page.locator('[data-action="ct-next"]').click();
      await expect(page.locator('.ct-lesson-intro h3')).toContainText('举一反三');
      await page.locator('[data-action="ct-previous"]').click();
      await page.getByRole('tab', { name: '练习', exact: true }).click();
      await expect(page.locator('.ct-quiz')).toBeVisible();
      const state = await stored(page);
      expect(state.topics[topic.id].round.questions).toHaveLength(12);
      expect(state.topics[topic.id].round.questions.every(question => question.category === category.id)).toBe(true);
      await page.locator('[data-action="ct-skip"]').click();
      await expect(page.locator('.answer-feedback')).toContainText('先认识答案');
      await expect(page.locator('.answer-feedback p')).not.toBeEmpty();
      await page.locator('[data-action="ct-learn"]').click();
    }
  });
}

test('数学自评、首次成绩、刷新、错题复习和学习记录完整可用', async ({ page }) => {
  await page.goto('/');
  await subject(page, 'math');
  const topic = mathTopics[1];
  await selectTopic(page, topic.name, 'math');
  await page.locator('[data-action="ct-known"]').click();
  const stars = await page.locator('.star-counter b').textContent();
  await page.locator('[data-action="ct-lesson"]').first().click();
  await page.locator('[data-action="ct-known"]').click();
  await expect(page.locator('.star-counter b')).toHaveText(stars);
  await page.locator('[data-action="ct-activity-example"]').click();
  await startCombinedPractice(page);
  let state = await stored(page);
  const first = state.topics[topic.id].round.questions[0];
  await page.getByRole('button', { name: first.options.find(option => option !== first.answer), exact: true }).click();
  await page.reload();
  await expect(page.locator('.ct-quiz')).toBeVisible();
  await page.getByRole('button', { name: first.answer, exact: true }).click();
  expect((await stored(page)).topics[topic.id].round.responses[0].correct).toBe(false);
  await page.locator('[data-action="ct-learn"]').click();
  await expect(page.locator('.ct-sample')).toBeVisible();
  await expect(page.locator('.round-settings')).toHaveCount(0);
  await startCombinedPractice(page);
  await setRoundLength(page, 30);
  expect((await stored(page)).topics[topic.id].round.questions).toHaveLength(30);
  await setRoundLength(page, 10);
  const resumed = (await stored(page)).topics[topic.id].round;
  expect(resumed.questions[0]).toEqual(first);
  expect(resumed.responses[0].correct).toBe(false);
  for (let index = 0; index < 10; index++) {
    if (index) {
      state = await stored(page);
      const current = state.topics[topic.id].round.questions[index];
      await page.getByRole('button', { name: current.answer, exact: true }).click();
    }
    await page.locator('[data-action="ct-advance"]').click();
  }
  await expect(page.locator('.result-card .result-stats b')).toHaveText(['10', '9', '1']);
  expect((await stored(page)).history.at(-1).name).toBe('加减法');
  const variant = await page.locator('.result-card .result-art').innerHTML();
  await page.reload();
  expect(await page.locator('.result-card .result-art').innerHTML()).toBe(variant);
  await page.getByRole('button', { name: '复习本轮错题' }).click();
  await expect(page.locator('dialog .learning-position')).toHaveText('第 1 / 1 题');
  await page.locator('dialog').getByRole('button', { name: first.answer, exact: true }).click();
  expect((await stored(page)).topics[topic.id].mistakes).toEqual([]);
  await page.locator('[data-action="library-next"]').click();
  await expect(page.locator('dialog .result-stats b')).toHaveText(['1', '1', '0']);
  await expect(page.locator('dialog').getByRole('button', { name: '复习本轮错题' })).toHaveCount(0);
  await page.getByRole('button', { name: '返回练习' }).click();
  await openMyMenu(page, '[data-id="records"]');
  await expect(page.locator('.review-library')).toContainText('自评确认 1 项');
  await expect(page.locator('.history-list')).toContainText('加减法 · 错题复习');
});

test('数学与语文进度隔离，主题选择恢复，损坏题目恢复原始内容并支持清空', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-action="known"]').click();
  await subject(page, 'math');
  const topic = mathTopics[3];
  await selectTopic(page, topic.name, 'math');
  await page.locator('.nav-tabs [data-action="ct-category"][data-id="zero"]').click();
  await page.locator('[data-action="ct-known"]').click();
  await startCombinedPractice(page);
  await page.locator('[data-action="ct-skip"]').click();
  const mathState = (await stored(page)).topics[topic.id];
  await subject(page, 'chinese');
  await expect(page.locator('.pinyin-display')).toHaveText('o');
  await selectTopic(page, '查字典');
  expect((await stored(page)).topics.dictionary.mistakes).toEqual([]);
  await subject(page, 'math');
  expect((await stored(page)).topics[topic.id]).toEqual(mathState);
  await page.evaluate(({ topicId, key }) => {
    const saved = JSON.parse(localStorage.getItem(key));
    const question = saved.subjects.math.stages['math-1'].topics[topicId].round.questions[0];
    question.prompt = '外来题目';
    question.answer = '外来答案';
    localStorage.setItem(key, JSON.stringify(saved));
  }, { topicId: topic.id, key: appStorageKey });
  await page.reload();
  await expect(page.locator('.math-topic h1')).toHaveText('除法✿');
  await expect(page.locator('.ct-prompt')).not.toContainText('外来题目');
  await expect(page.locator('.ct-lesson')).toHaveCount(0);
  expect((await stored(page)).topics[topic.id].round.questions[0].answer).not.toBe('外来答案');
  await page.locator('[data-action="settings"]').click();
  await page.locator('[data-action="reset-confirm"]').click();
  await page.locator('[data-action="reset-all"]').click();
  const reset = await stored(page);
  expect(reset.known).toEqual([]);
  for (const mathTopic of mathTopics) {
    expect(reset.topics[mathTopic.id].known).toEqual([]);
    expect(reset.topics[mathTopic.id].mistakes).toEqual([]);
    expect(reset.topics[mathTopic.id].round).toBeNull();
  }
});

for (const width of [1440, 820, 320]) {
  test(`数学 ${width}px 图解、学习与练习布局保持统一且无溢出`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    await subject(page, 'math');
    for (const topic of mathTopics) {
      await selectTopic(page, topic.name, 'math');
      const category = topic.lessons.find(lesson => lesson.visual)?.category;
      if (category) await page.locator(`.nav-tabs [data-action="ct-category"][data-id="${category}"]`).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const card = await page.locator('.ct-lesson').boundingBox();
      const garden = await page.locator('.growth-card').boundingBox();
      expect(card.width).toBeGreaterThan(240);
      if (width === 1440) expect(garden.x).toBeGreaterThan(card.x + card.width);
      else expect(garden.y).toBeGreaterThan(card.y);
      await startCombinedPractice(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.locator('[data-action="ct-skip"]').focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('[data-action="ct-advance"]')).toBeFocused();
      await page.locator('[data-action="ct-learn"]').click();
    }
    await selectTopic(page, '乘法', 'math');
    await page.locator('.nav-tabs [data-action="ct-category"][data-id="double"]').click();
    await mkdir('artifacts', { recursive: true });
    await page.screenshot({ path: `artifacts/math-learning-${width}.png`, fullPage: true });
    await startCombinedPractice(page);
    await page.screenshot({ path: `artifacts/math-practice-${width}.png`, fullPage: true });
  });
}
