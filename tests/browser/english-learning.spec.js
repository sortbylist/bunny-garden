import { test, expect } from '@playwright/test';

import { stored } from './helpers.js';

const topicState = async (page, id) => (await stored(page)).topics[id];

async function openTopic(page, id) {
  await page.goto('/');
  await page.locator('.subjects [data-id="english"]').click();
  await expect(page.locator('.phonics-page')).toBeVisible();
  const navigation = page.locator('[data-navigation="features-english"]');
  await navigation.locator(`.nav-tabs [data-id="${id}"]`).click();
  await expect(page.locator(`[data-topic="${id}"]`)).toBeVisible();
}

test('本地听题音频可播放，揭晓后显示原文并保留首次成绩', async ({ page }) => {
  await openTopic(page, 'english-listening');
  await page.getByRole('tab', { name: '练习', exact: true }).click();
  const quiz = page.locator('.en-topic .quiz-card');
  await expect(quiz).toBeVisible();
  const question = (await topicState(page, 'english-listening')).round.questions[0];
  await expect(quiz.getByText(question.clip.text, { exact: true })).toHaveCount(0);
  await expect(quiz.locator('.answer-option').first()).toBeDisabled();
  const response = page.waitForResponse(result => result.url().endsWith(`/audio/english/${question.clip.id}.mp3`) && result.ok());
  await quiz.getByRole('button', { name: '播放题目' }).click();
  expect((await response).headers()['content-type']).toContain('audio');
  const answer = quiz.locator(`[data-value="${question.answer}"]`);
  await expect(answer).toBeEnabled({ timeout: 12000 });
  const wrong = question.options.find(option => option !== question.answer);
  await quiz.locator(`[data-value="${wrong}"]`).click();
  await answer.click();
  await expect(quiz.getByText(question.clip.text, { exact: true })).toBeVisible();
  await page.screenshot({ path: 'artifacts/english-listening-1440.png', fullPage: true });
  await page.reload();
  await expect(quiz.getByText(question.clip.text, { exact: true })).toBeVisible();
  const restored = await topicState(page, 'english-listening');
  expect(restored.round.responses[0].correct).toBe(false);
  expect(restored.mistakes).toEqual([question.id]);
  await expect(page.locator('.my-menu [data-id="mistakes"]')).toHaveText('错题本（1）');
  await page.locator('[data-action="ct-advance"]').click();
  await expect(page.getByRole('button', { name: '先跳过' })).toBeEnabled();
  await expect(page.getByRole('button', { name: '看答案' })).toBeDisabled();
  for (let index = 1; index < restored.round.questions.length; index++) {
    await page.locator('[data-action="ct-advance"]').click();
  }
  await expect(page.locator('.result-stats b')).toHaveText([String(restored.round.questions.length), '0', '1']);
  await page.getByRole('button', { name: '复习本轮错题' }).click();
  await page.getByRole('button', { name: '跳过并完成复习' }).click();
  await expect(page.locator('dialog .result-stats b')).toHaveText(['1', '0', '0']);
  await expect(page.locator('dialog')).toContainText('1 题未作答');
  expect((await topicState(page, 'english-listening')).mistakes).toEqual([question.id]);
});

test('音频失败可转文字学习，口语自评独立记录，320px 无整页溢出', async ({ page }) => {
  await openTopic(page, 'english-listening');
  await page.route('**/audio/english/*.mp3', route => route.abort());
  await page.getByRole('tab', { name: '练习', exact: true }).click();
  await page.getByRole('button', { name: '播放题目' }).click();
  await expect(page.locator('[data-en-audio-status]')).toContainText('暂时无法播放');
  await expect(page.locator('.answer-option').first()).toBeDisabled();
  await page.getByRole('button', { name: '看文字去学习' }).click();
  await expect(page.getByRole('button', { name: '我能听懂啦' })).toBeVisible();
  expect((await topicState(page, 'english-listening')).mistakes).toEqual([]);
  expect((await topicState(page, 'english-listening')).round.responses.filter(Boolean)).toEqual([]);
  await page.setViewportSize({ width: 320, height: 800 });
  const navigation = page.locator('[data-navigation="features-english"]');
  await navigation.locator('.nav-catalog-picker summary').click();
  await navigation.getByRole('button', { name: '情景口语' }).click();
  await expect(page.getByRole('heading', { name: '情景口语' })).toBeVisible();
  await expect(page.getByRole('list', { name: '示范对话' })).toContainText('Can I borrow your pencil, please?');
  await page.getByRole('button', { name: '我能说啦' }).click();
  await expect(page.locator('.learning-position b')).toHaveText('2');
  await page.locator('[data-action="ct-previous"]').click();
  await expect(page.getByRole('button', { name: /已自评能说/ })).toHaveAttribute('aria-pressed', 'true');
  expect((await topicState(page, 'english-speaking')).round).toBeNull();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.screenshot({ path: 'artifacts/english-speaking-320.png', fullPage: true });
});
