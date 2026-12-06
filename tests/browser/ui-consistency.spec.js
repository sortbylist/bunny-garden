import { test, expect } from '@playwright/test';
import { chooseMode, selectTopic, stored } from './helpers.js';

const frame = locator => locator.evaluate(element => {
  const style = getComputedStyle(element);
  return Object.fromEntries(['backgroundColor', 'border', 'borderRadius', 'boxShadow'].map(property => [property, style[property]]));
});

const feedbackStyle = locator => locator.evaluate(element => {
  const style = getComputedStyle(element);
  return Object.fromEntries(['backgroundColor', 'color', 'border', 'borderRadius', 'padding', 'minHeight', 'fontSize', 'lineHeight'].map(property => [property, style[property]]));
});

async function chooseSubject(page, subject) {
  if (await page.locator('.mobile-toggle').isVisible()) await page.locator('.mobile-toggle').click();
  await page.locator(`.subjects [data-id="${subject}"]`).click();
}

for (const width of [1440, 1050, 1000, 820, 390, 320]) {
  test(`${width}px 三学科学习卡、布局和目录使用统一规范`, async ({ page }, testInfo) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    const reference = await frame(page.locator('.study-card'));
    const columns = async selector => page.locator(selector).evaluate(element => getComputedStyle(element).gridTemplateColumns.split(' ').length);
    const expectedColumns = width > 1000 ? 2 : 1;
    const cardList = page.getByRole('region', { name: '本节学习卡' });
    const selectedCard = cardList.locator('[aria-current="true"]');
    await selectTopic(page, '词语积累与分类');
    const selectedFrame = await frame(selectedCard);
    const cardSize = width <= 600 ? '16px' : '18px';
    const expectCardList = async label => {
      await expect(cardList.getByRole('heading', { name: '本节学习卡' }), label).toBeVisible();
      await expect(selectedCard, label).toHaveCount(1);
      await expect(selectedCard, label).toHaveCSS('font-size', cardSize);
      expect(await frame(selectedCard), label).toEqual(selectedFrame);
      if (width <= 440) {
        const widthDifference = await selectedCard.evaluate(button => {
          const list = button.parentElement;
          const style = getComputedStyle(list);
          return button.getBoundingClientRect().width - (list.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight));
        });
        expect(Math.abs(widthDifference), label).toBeLessThan(1);
      }
    };
    for (const [subject, topic, selector] of [
      ['chinese', '拼音学习', '.learning-layout'],
      ['chinese', '汉字笔画与结构', '.hanzi-page .learning-layout'],
      ['chinese', '查字典', '.chinese-topic .learning-layout'],
      ['chinese', '句式积累与仿写', '.chinese-topic .learning-layout'],
      ['math', '数的认识', '.chinese-topic .learning-layout'],
    ]) {
      if (subject === 'math') await chooseSubject(page, subject);
      await selectTopic(page, topic, subject);
      expect(await frame(page.locator(`${selector} .study-card`)), topic).toEqual(reference);
      expect(await columns(selector), topic).toBe(expectedColumns);
      await expect(page.locator(`${selector} .study-card .category-badge`)).toHaveText(/^学习 · /);
      await expectCardList(topic);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), topic).toBe(true);
    }
    await chooseSubject(page, 'english');
    const wordCard = page.locator('.ph-word-card');
    expect(await frame(wordCard)).toEqual({ ...reference, borderRadius: '22px' });
    await expect(page.locator('.learning-book-panel > .ph-rule')).toHaveCSS('border-top-left-radius', '0px');
    await expect(page.locator('.ph-word-card .ph-badge')).toHaveText(/^学习 · /);
    expect(await columns('.ph-layout')).toBe(expectedColumns);
    await expectCardList('自然拼读');
    await expect(page.locator('.ph-word-navigation .solid-button')).toHaveCount(0);
    await expect(page.locator('[data-action="ph-known"] .icon')).toHaveCount(1);
    const picker = page.locator('.curriculum-navigation .course-picker.active');
    await expect(picker.locator('summary.nav-select')).toContainText('第 1 课');
    const directory = picker.locator('.course-picker-panel');
    await expect(directory).toBeHidden();
    await picker.locator('summary.nav-select').click();
    await expect(directory).toBeVisible();
    await picker.locator('summary.nav-select').click();
    await expect(directory).toBeHidden();
    const map = page.locator('.ph-learning-map');
    if (width > 1000) {
      await expect(map.locator('.ph-map-toggle')).toBeHidden();
      await expect(map.locator('.ph-course-list')).toBeVisible();
    } else {
      await expect(map.locator('.ph-map-toggle')).toHaveAttribute('aria-expanded', 'false');
      await expect(map.locator('.ph-course-list')).toBeHidden();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('english-learning.png') });
    for (const topic of ['主题词汇', '听力理解', '情景口语']) {
      await selectTopic(page, topic, 'english');
      await expectCardList(topic);
      await page.getByRole('tab', { name: '练习', exact: true }).click();
      await expect(cardList).toHaveCount(0);
    }
  });
}

test('学习辅助、选择题和反馈状态跨模块统一，首次成绩及恢复规则不变', async ({ page }, testInfo) => {
  test.setTimeout(90000);
  await page.goto('/');
  let referenceOption;
  const referenceFeedback = {};
  const expectFeedbackStyle = async (feedback, status, topic) => {
    const style = await feedbackStyle(feedback);
    referenceFeedback[status] ??= style;
    expect(style, `${topic} ${status}`).toEqual(referenceFeedback[status]);
  };
  let referenceTools;
  for (const [topic, prefix] of [['句式积累与仿写', 'ct'], ['查字典', 'ct'], ['汉字笔画与结构', 'hz']]) {
    await selectTopic(page, topic);
    await page.getByRole('tab', { name: '练习', exact: true }).click();
    await expect(page.locator('.quiz-card .category-badge')).toHaveText(/^练习 · /);
    await expect(page.locator('.answer-feedback + .quiz-actions').getByRole('button', { name: '回到学习' })).toHaveClass('text-button');
    const option = page.locator(`[data-action="${prefix}-answer"]`).first();
    const feedback = page.locator('.answer-feedback');
    await page.locator('.round-settings summary').click();
    const tools = page.getByLabel('每轮题数');
    await expect(option.locator('.option-letter')).toHaveText('A');
    if (!referenceOption) {
      referenceOption = await frame(option);
      referenceTools = await frame(tools);
    }
    expect(await frame(option), topic).toEqual(referenceOption);
    await expectFeedbackStyle(feedback, 'pending', topic);
    expect(await frame(tools), topic).toEqual(referenceTools);
    await expect(tools).toHaveCSS('min-height', '44px');
    const root = await stored(page);
    const state = prefix === 'hz' ? root.hanzi : root.topics[await page.locator('[data-topic]').getAttribute('data-topic')];
    const question = state.round.questions[state.round.index];
    const wrong = question.options.find(option => option !== question.answer);
    await page.getByRole('button', { name: wrong, exact: true }).click();
    await expect(feedback).toHaveClass(/warning/);
    await expectFeedbackStyle(feedback, 'warning', topic);
    await page.getByRole('button', { name: question.answer, exact: true }).click();
    await expect(feedback).toHaveClass(/success/);
    await expectFeedbackStyle(feedback, 'success', topic);
    await page.reload();
    await expect(feedback).toHaveClass(/success/);
    await page.screenshot({ path: testInfo.outputPath(`${prefix}-${topic}-feedback.png`) });
  }
  await chooseSubject(page, 'english');
  await page.locator('[data-action="ph-page"][data-id="practice"]').click();
  const english = (await stored(page)).phonics;
  const round = english.sessions[`mixed:lesson:${english.lessonId}:${english.length}`];
  await page.locator(`.ph-question-map [data-index="${round.ids.indexOf('rule-1')}"]`).click();
  await expect(page.locator('.ph-main [role="tabpanel"] .ph-quiz .ph-badge')).toHaveText(/^练习 · /);
  await expect(page.locator('.ph-quiz .answer-feedback + .quiz-actions').getByRole('button', { name: '回到学习' })).toHaveClass('text-button');
  const option = page.locator('.ph-quiz .ph-option').first();
  await expect(option.locator('.option-letter')).toHaveText('A');
  await expect(option.locator('.option-content')).toHaveCSS('font-size', '18px');
  expect(await frame(option)).toEqual(referenceOption);
  const feedback = page.locator('.ph-quiz .answer-feedback');
  await expect(feedback).toContainText('想一想');
  await expectFeedbackStyle(feedback, 'pending', '自然拼读');
  await page.locator('.ph-option').filter({ hasText: 'zip' }).click();
  await expect(feedback).toHaveClass(/warning/);
  await expectFeedbackStyle(feedback, 'warning', '自然拼读');
  await page.locator('.ph-option').filter({ hasText: 'zed' }).click();
  await expect(feedback).toHaveClass(/success/);
  await expectFeedbackStyle(feedback, 'success', '自然拼读');
});

test('拼音配对复用卡内标题，返回按钮在配对题下方', async ({ page }) => {
  await page.goto('/');
  await chooseMode(page, 'match');
  await expect(page.locator('.learning-main [role="tabpanel"] .match-card .category-badge')).toHaveText('练习 · 牵起拼音的小手');
  const returnToStudy = page.getByRole('button', { name: '回到学习' });
  await expect(returnToStudy).toHaveCount(1);
  await expect(page.locator('.match-card .gentle-note + .quiz-actions').getByRole('button', { name: '回到学习' })).toHaveClass('text-button');
  await returnToStudy.click();
  const studyTitle = page.locator('.study-card .category-badge');
  await expect(studyTitle).toHaveText(/^学习 · /);
  await expect(studyTitle).toBeFocused();
});

test('本节练习在卡片标明范围，综合练习只高亮固定练习分类', async ({ page }) => {
  await page.goto('/');
  for (const [subject, topic, prefix] of [
    ['chinese', '汉字笔画与结构', 'hz'],
    ['math', '数的认识', 'ct'],
  ]) {
    await chooseSubject(page, subject);
    await selectTopic(page, topic, subject);
    const categories = page.locator(`.nav-tabs [data-action="${prefix}-category"]`);
    const practiceCategory = categories.first();
    const otherCategory = categories.nth(1);
    await practiceCategory.click();
    const name = await practiceCategory.textContent();
    await page.getByRole('tab', { name: '练习', exact: true }).click();
    await expect(page.locator('.quiz-card .category-badge')).toContainText(name);
    await expect(practiceCategory).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('tab', { name: '学习', exact: true }).click();
    await otherCategory.click();
    await expect(otherCategory).toHaveAttribute('aria-pressed', 'true');
    const combined = page.locator('.nav-tabs').getByRole('button', { name: '综合练习', exact: true });
    await combined.click();
    await expect(combined).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('tab', { name: '学习', exact: true })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: '练习', exact: true })).toHaveAttribute('aria-selected', 'true');
  }
});

test('切换学科和主题回到内容顶部，同一学习卡操作不强制回页首', async ({ page }) => {
  await page.goto('/');
  await selectTopic(page, '查字典');
  await page.evaluate(() => scrollTo(0, 600));
  await page.locator('.subjects [data-id="english"]').click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.evaluate(() => scrollTo(0, 600));
  await page.locator('.subjects [data-id="chinese"]').click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.evaluate(() => scrollTo(0, 600));
  await selectTopic(page, '词语积累与分类');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.evaluate(() => scrollTo(0, 300));
  await page.locator('[data-action="ct-known"]').scrollIntoViewIfNeeded();
  const previousScroll = await page.evaluate(() => scrollY);
  expect(previousScroll).toBeGreaterThan(0);
  await page.locator('[data-action="ct-known"]').click();
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
  expect(Math.abs(await page.evaluate(() => scrollY) - previousScroll)).toBeLessThan(80);
});
