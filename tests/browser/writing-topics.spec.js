import { test, expect } from '@playwright/test';
import { chineseTopics } from '../../src/chinese-topics.js';
import { writingStage } from '../../src/writing-content.js';
import { chooseLearningCategory, openMyMenu, selectTopic, stored } from './helpers.js';

const topics = chineseTopics.filter(topic => topic.stage === writingStage);
const sharedStyles = ['.study-card', '.ct-examples', '.ct-activity', '#ct-draft'];
const appearance = locator => locator.evaluate(element => {
  const style = getComputedStyle(element);
  return [style.backgroundColor, style.border, style.borderRadius, style.boxShadow, style.fontSize];
});
const practiceTab = page => page.getByRole('tab', { name: '练习', exact: true });

for (const width of [320, 820, 1440]) {
  test(`表达与写作在 ${width}px 沿用语文学习卡和练习样式`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    await selectTopic(page, '句式积累与仿写');
    const learningStyle = await Promise.all(sharedStyles.map(selector => appearance(page.locator(selector))));
    await practiceTab(page).click();
    const optionStyle = await appearance(page.locator('.answer-option').first());

    for (const topic of topics) {
      await selectTopic(page, topic.name);
      await expect(page.getByRole('heading', { name: topic.name, level: 1, exact: false })).toBeVisible();
      await expect(page.locator('.ct-example-heading')).toHaveText('读一读范例');
      expect(await Promise.all(sharedStyles.map(selector => appearance(page.locator(selector))))).toEqual(learningStyle);
      await expect(page.getByRole('region', { name: '本节学习卡' })).toBeVisible();
      if (topic.lessons[0].image) {
        const { alt, width: imageWidth, height: imageHeight } = topic.lessons[0].image;
        const image = page.getByRole('img', { name: alt });
        await expect(image).toBeVisible();
        await expect(image).toHaveJSProperty('naturalWidth', imageWidth);
        await expect(image).toHaveJSProperty('naturalHeight', imageHeight);
      }
      await page.getByRole('button', { name: '看看参考表达' }).click();
      await expect(page.locator('.ct-sample p')).toHaveCSS('white-space', 'pre-line');
      if (topic.id === 'practical-writing') {
        expect((await page.locator('.ct-sample p').innerText()).split('\n')).toHaveLength(4);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await practiceTab(page).click();
      expect(await appearance(page.locator('.answer-option').first())).toEqual(optionStyle);
      await expect(page.locator('.ct-quiz .option-letter')).toHaveText(['A', 'B', 'C']);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  });
}

test('写作草稿按分类恢复，开放表达无自动得分，方法练习保存错题和进度', async ({ page }) => {
  await page.goto('/');
  await selectTopic(page, '简单应用文');
  const text = '小雨：\n我把照片交给奶奶了。\n小林\n5月9日';
  const draft = page.getByRole('textbox', { name: '我的草稿（最多 500 字）' });
  await draft.fill(text);
  await page.getByRole('button', { name: '看看参考表达' }).click();
  await page.reload();
  await expect(draft).toHaveValue(text);
  await expect(page.getByRole('button', { name: '收起参考表达' })).toHaveAttribute('aria-expanded', 'true');
  expect((await stored(page)).rewards.events).toEqual([]);
  await chooseLearningCategory(page, 'ct', 'diary');
  await expect(draft).toBeEmpty();
  await expect(page.locator('.ct-sample')).toHaveCount(0);
  await draft.fill('今天我看见豆苗长出了一片新叶子。');
  await chooseLearningCategory(page, 'ct', 'note');
  await expect(draft).toHaveValue(text);

  await practiceTab(page).click();
  const options = page.locator('.ct-quiz');
  await expect(options).toBeVisible();
  const topicId = 'practical-writing';
  const { questions } = (await stored(page)).topics[topicId].round;
  expect(questions).toHaveLength(2);
  const [first, second] = questions;
  await options.getByRole('button', { name: first.options.find(option => option !== first.answer), exact: true }).click();
  await expect(page.locator('.answer-feedback')).toContainText('再试一次');
  await options.getByRole('button', { name: first.answer, exact: true }).click();
  await expect(page.locator('.answer-feedback.success')).toContainText('答对啦');
  await page.reload();
  expect((await stored(page)).topics[topicId].mistakes).toEqual([first.id]);
  await page.locator('[data-action="ct-advance"]').click();
  await options.getByRole('button', { name: second.answer, exact: true }).click();
  await page.locator('[data-action="ct-advance"]').click();
  await expect(page.locator('.result-card')).toBeVisible();
  await page.locator('[data-action="ct-learn"]').click();
  await expect(draft).toHaveValue(text);
});

test('收藏回看的草稿与课程共用存档，并保留开头的空行', async ({ page }) => {
  await page.goto('/');
  await selectTopic(page, '简单应用文');
  await page.locator('.ct-lesson .learning-favorite').click();
  await openMyMenu(page, '[data-id="favorites"]');
  const favorite = page.locator('.review-items button');
  await favorite.click();
  const dialog = page.getByRole('dialog', { name: '收藏回看' });
  const draft = dialog.locator('#ct-draft');
  const text = '\n小雨：\n活动照片在奶奶那里。';
  await draft.fill(text);
  await dialog.getByRole('button', { name: '看看参考表达' }).click();
  await expect(draft).toHaveValue(text);
  await page.reload();
  await favorite.click();
  await expect(draft).toHaveValue(text);
  await dialog.getByRole('button', { name: '去这一节' }).click();
  await expect(page.locator('#ct-draft')).toHaveValue(text);
});

test('新旧练习的独立题干统一居中加粗，只有提问的练习沿用原样式', async ({ page }) => {
  await page.goto('/');
  await selectTopic(page, '观察与片段描写');
  await chooseLearningCategory(page, 'ct', 'animals');
  await practiceTab(page).click();
  const card = page.locator('.ct-quiz');
  await expect(card).toBeVisible();
  const { questions } = (await stored(page)).topics['observation-writing'].round;
  const previewIndex = questions.findIndex(question => question.id.endsWith(':duck-actions-action'));
  const questionMap = card.locator('[data-action="ct-question"]');
  await questionMap.nth(previewIndex).click();
  const context = card.locator(':scope > .ct-context');
  await expect(context).toHaveText('院子里有一只小鸡。');
  const heading = card.locator(':scope > .ct-prompt');
  await expect(heading).toHaveText('哪一句把啄米的动作写具体了？');
  for (const [width, contextSize, promptSize] of [[1440, '30px', '23px'], [390, '24px', '20px']]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(context).toHaveCSS('background-color', 'rgb(255, 244, 247)');
    await expect(heading).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(context).toHaveCSS('text-align', 'center');
    await expect(heading).toHaveCSS('text-align', 'center');
    await expect(context).toHaveCSS('font-weight', '700');
    await expect(context).toHaveCSS('font-size', contextSize);
    await expect(heading).toHaveCSS('font-size', promptSize);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  const answer = questions[previewIndex].answer;
  await card.getByRole('button', { name: answer, exact: true }).click();
  await expect(card.locator('.answer-feedback.success')).toContainText('答对啦');
  await questionMap.nth(1 - previewIndex).click();
  await expect(context).toHaveCSS('text-align', 'center');
  await expect(context).toHaveCSS('font-weight', '700');

  await selectTopic(page, '扩句与句子修改');
  await chooseLearningCategory(page, 'ct', 'expand');
  await practiceTab(page).click();
  await expect(context).toHaveCSS('text-align', 'center');
  await expect(context).toHaveCSS('font-weight', '700');
  await expect(context).toHaveCSS('font-size', '24px');

  await selectTopic(page, '查字典');
  await chooseLearningCategory(page, 'ct', 'sound');
  await practiceTab(page).click();
  await expect(context).toHaveCount(0);
  await expect(heading).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(heading).toHaveCSS('font-size', '20px');
});
