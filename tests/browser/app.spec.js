import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { chooseMode, stored, selectTopic, setRoundLength } from './helpers.js';

test('顺序学习、点读、收藏、进度恢复与学科切换', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('.pinyin-display')).toHaveText('a');
  await page.locator('[data-action="play-current"].sound-button').click();
  await expect(page.locator('.primary-audio')).toHaveClass(/playing/);
  await expect(page.locator('.primary-audio')).not.toHaveClass(/playing/, { timeout: 10000 });
  await page.locator('[data-action="favorite"]').click();
  await page.locator('[data-action="known"]').click();
  await expect(page.locator('.pinyin-display')).toHaveText('o');
  await page.reload();
  await expect(page.locator('.pinyin-display')).toHaveText('o');
  const state = await stored(page);
  expect(state.known).toContain('single-a');
  expect(state.favorites).toContain('single-a');
  await page.locator('[data-action="subject"][data-id="math"]').click();
  await expect(page.locator('.math-topic h1')).toHaveText('数的认识✿');
  await page.locator('[data-action="subject"][data-id="chinese"]').first().click();
  await expect(page.locator('.pinyin-display')).toHaveText('o');
  await page.getByRole('button', { name: '收起侧栏', exact: true }).click();
  await expect(page.locator('#app')).toHaveClass(/sidebar-collapsed/);
  expect(errors).toEqual([]);
});

test('所有练习方式可进入，随机范围不重复', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.my-menu [data-action="library-open"][data-id="mistakes"]')).toHaveText('错题本（0）');
  const modes = ['random', 'tones', 'listen', 'audio', 'blend', 'hanzi', 'pinyin', 'confusing', 'rules', 'match', 'challenge'];
  for (const id of modes) {
    await chooseMode(page, id);
    await expect(page.locator('.learning-main')).toHaveAttribute('aria-label', /.+/);
    await expect(page.locator('.learning-main>.section-title')).toHaveCount(0);
    await expect(page.locator('.learning-main [role="tabpanel"] > section').first()).toBeVisible();
    await expect(page.locator('dialog')).not.toBeVisible();
  }
  await chooseMode(page, 'random');
  await page.locator('[data-action="map-group"][data-id="single"]').click();
  const seen = [];
  for (let index = 0; index < 6; index++) {
    seen.push(await page.locator('.pinyin-display').textContent());
    if (index < 5) await page.locator('[data-action="next"]').click();
  }
  expect([...seen].sort()).toEqual(['a', 'e', 'i', 'o', 'u', 'ü']);
  await expect(page.locator('.card-navigation [data-action="pinyin-section-practice"]')).toBeVisible();
});

test('拼音答错后可以直接翻题，跳过和答错分别统计', async ({ page }) => {
  await page.goto('/');
  await chooseMode(page, 'rules');
  await setRoundLength(page, 5);
  let state = await stored(page);
  const sessionKey = `rules:all:all:retroflex:5`;
  const question = state.sessions[sessionKey].questions[0];
  const wrong = question.options.find(option => option !== question.answer);
  await page.locator('[data-action="answer"]').filter({ hasText: wrong }).click();
  await expect(page.locator('.answer-feedback')).toContainText('再试一次');
  await expect(page.locator('.answer-feedback')).not.toContainText('答对啦');
  await expect(page.locator('[data-action="next-question"]')).toHaveText('下一题');
  for (let index = 0; index < 5; index++) {
    if (index === 1) await expect(page.locator('[data-action="next-question"]')).toHaveText('先跳过');
    if (index > 1) {
      state = await stored(page);
      const current = state.sessions[sessionKey].questions[index];
      await page.locator('[data-action="answer"]').filter({ hasText: current.answer }).click();
    }
    await page.locator('[data-action="next-question"]').click();
  }
  await expect(page.locator('.result-card .result-stats b')).toHaveText(['5', '3', '1']);
  await expect(page.locator('.result-card')).toContainText('1 题未作答');
  state = await stored(page);
  expect(state.history.at(-1)).toMatchObject({ correct: 3, skipped: 1 });
  expect(state.mistakes).toHaveLength(1);
  await chooseMode(page, 'mistakes');
  await page.locator('[data-action="answer"]').filter({ hasText: question.answer }).click();
  expect((await stored(page)).mistakes).toHaveLength(0);
});

test('拼音配对四对算一题，答完五题自动结算并保存配对错题', async ({ page }) => {
  await page.goto('/');
  await chooseMode(page, 'match');
  const key = 'match:all:all:all:5';
  const value = (await stored(page)).sessions[key];
  await page.locator(`[data-action="match-left"][data-id="${value.pairs[0]}"]`).click();
  await page.locator(`[data-action="match-right"][data-id="${value.pairs[1]}"]`).click();
  expect((await stored(page)).mistakes).toHaveLength(1);
  for (let index = 0; index < 5; index++) {
    const { pairs } = (await stored(page)).sessions[key];
    for (const id of pairs) {
      await page.locator(`[data-action="match-left"][data-id="${id}"]`).click();
      await page.locator(`[data-action="match-right"][data-id="${id}"]`).click();
    }
    const { rewards } = await stored(page);
    expect(rewards.weaponSteps).toBe(index + 1);
    expect(rewards.totals.solved).toBe(index + 1);
    if (index < 4) {
      expect(rewards.unlocks['world-slime']).toBeUndefined();
      if (index === 0) await page.reload();
      await page.getByRole('button', { name: '下一题', exact: true }).click();
    }
  }
  expect((await stored(page)).rewards.unlocks['world-slime']).toBeTruthy();
  await page.getByRole('button', { name: '查看本轮结果', exact: true }).click();
  await expect(page.locator('.result-card .result-stats b')).toHaveText(['5', '4', '1']);
  const completed = await stored(page);
  expect(completed.history.at(-1).correct).toBe(4);
  expect(completed.rewards.unlocks['world-slime']).toBeTruthy();
});

test('拼音配对每题都试错后提前结束不算有效练习', async ({ page }) => {
  await page.goto('/');
  await chooseMode(page, 'match');
  const { pairs } = (await stored(page)).sessions['match:all:all:all:5'];
  for (const [index, id] of pairs.entries()) {
    const wrong = pairs[(index + 1) % pairs.length];
    await page.locator(`[data-action="match-left"][data-id="${id}"]`).click();
    await page.locator(`[data-action="match-right"][data-id="${wrong}"]`).click();
  }
  await page.getByRole('button', { name: '结束本轮' }).click();
  const completed = await stored(page);
  expect(completed.rewards.totals.days).toBe(0);
  expect(completed.rewards.weaponSteps).toBe(0);
  expect(completed.history.at(-1)).toMatchObject({ total: 5, skipped: 5 });
  expect(completed.rewards.unlocks['world-slime']).toBeUndefined();
});

test('拼音配对可选题量、跳题查答案，并在刷新后恢复另一题的配对状态', async ({ page }) => {
  await page.goto('/');
  await chooseMode(page, 'match');
  await setRoundLength(page, 10);
  const questions = page.getByRole('group', { name: '本轮题目' });
  await expect(questions.getByRole('button')).toHaveCount(10);
  const key = 'match:all:all:all:10';
  const { pairs, right } = (await stored(page)).sessions[key];
  await page.locator(`[data-action="match-left"][data-id="${pairs[0]}"]`).click();
  await page.locator(`[data-action="match-right"][data-id="${pairs[0]}"]`).click();
  await questions.getByRole('button', { name: '第 3 题，未作答' }).click();
  await page.getByRole('button', { name: '看答案', exact: true }).click();
  await expect(page.locator('.gentle-note')).toContainText('按行显示正确配对');
  await page.reload();
  await expect(questions.getByRole('button', { name: '第 3 题，已跳过' })).toHaveAttribute('aria-current', 'step');
  await questions.getByRole('button', { name: '第 1 题，未作答' }).click();
  expect((await stored(page)).sessions[key]).toMatchObject({ index: 0, matched: [pairs[0]], pairs, right });
  await setRoundLength(page, 5);
  await expect(questions.getByRole('button')).toHaveCount(5);
  await page.getByRole('button', { name: '继续上次练习 · 10 题' }).click();
  expect((await stored(page)).sessions[key].matched).toEqual([pairs[0]]);
});

test('拼音、汉字和数学的题号可跳到未作答的题，也可回看首次成绩', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const scenarios = [
    {
      open: () => chooseMode(page, 'rules'),
      round: state => state.sessions['rules:all:all:retroflex:10'],
      answers: '[data-action="answer"]',
    },
    {
      open: async () => {
        await selectTopic(page, '汉字笔画与结构');
        await page.getByRole('tab', { name: '练习', exact: true }).click();
      },
      round: state => state.hanzi.round,
      answers: '[data-action="hz-answer"]',
    },
    {
      open: async () => {
        await page.locator('.subjects [data-id="math"]').click();
        await page.getByRole('tab', { name: '练习', exact: true }).click();
      },
      round: state => state.topics['math-numbers'].round,
      answers: '[data-action="ct-answer"]',
    },
  ];
  const questions = page.getByRole('group', { name: '本轮题目' });
  for (const scenario of scenarios) {
    await scenario.open();
    const first = questions.getByRole('button', { name: /^第 1 题/ });
    await questions.getByRole('button', { name: '第 3 题，未作答' }).click();
    await page.reload();
    const third = questions.getByRole('button', { name: /^第 3 题/ });
    await expect(third).toHaveAttribute('aria-current', 'step');
    const round = scenario.round(await stored(page));
    const options = page.locator(scenario.answers);
    const answer = round.questions[2].answer;
    const values = await options.evaluateAll(elements => elements.map(element => element.dataset.value));
    await options.nth(values.findIndex(value => value !== answer)).click();
    await expect(third).toHaveAccessibleName('第 3 题，首次答错');
    await first.click();
    await third.click();
    await expect(page.locator('.answer-feedback')).toContainText('再试');
    await options.nth(values.indexOf(answer)).click();
    await first.click();
    await page.reload();
    await third.click();
    await expect(options.nth(values.indexOf(answer))).toHaveClass(/correct-answer/);
    await expect(third).toHaveAccessibleName('第 3 题，首次答错');
    expect(scenario.round(await stored(page)).responses[2].correct).toBe(false);
  }
});

test('分类、主题、学习操作和刷新保持各自选择与进度', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-action="next"]').click();
  await expect(page.locator('.pinyin-display')).toHaveText('o');
  await selectTopic(page, '近义词与反义词');
  await expect(page.locator('.feature-navigation').getByRole('tab')).toHaveCount(7);
  await page.reload();
  await expect(page.getByRole('tab', { name: '近义词与反义词', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.locator('[data-action="subject"][data-id="english"]').click();
  await page.locator('[data-action="subject"][data-id="chinese"]').click();
  await expect(page.getByRole('tab', { name: '近义词与反义词', exact: true })).toHaveAttribute('aria-selected', 'true');
  await selectTopic(page, '拼音学习');
  await expect(page.locator('.pinyin-display')).toHaveText('o');
});

test('关于学习乐园概述音频来源并链接到完整署名', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '关于学习乐园' }).click();
  const dialog = page.getByRole('dialog', { name: '关于小兔学习乐园' });
  await expect(dialog).toContainText('拼音录音主要来自 audio-cmn');
  await expect(dialog).toContainText('Wikimedia Commons 和英国开放大学 OpenLearn');
  await expect(dialog).toContainText('古诗朗读和部分拼音读音由微软慧慧语音合成，英语音频使用 WordAudio 和 gTTS 生成');
  for (const [name, url] of [
    ['audio-cmn', 'https://github.com/hugolpz/audio-cmn'],
    ['Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Zh-m%C3%A1.ogg'],
    ['英国开放大学 OpenLearn', 'https://www.open.edu/openlearn/mod/oucontent/view.php?id=106435&section=1.1'],
    ['微软慧慧', 'https://support.microsoft.com/zh-cn/accessibility/windows/narrator/appendix-a-supported-languages-and-voices'],
    ['WordAudio', 'https://github.com/mrcraked/WordAudio'],
    ['gTTS', 'https://gtts.readthedocs.io/en/stable/'],
    ['查看音频来源与署名说明', '/audio/ATTRIBUTION.md'],
    ['Bunny Math', 'https://bunnyland.app/'],
  ]) {
    const link = dialog.getByRole('link', { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', url);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener');
  }
  const attribution = await page.request.get('/audio/ATTRIBUTION.md');
  expect(attribution.ok()).toBe(true);
  const details = await attribution.text();
  for (const credit of ['Chen Wang', 'Yue Tan', 'Hugo Lopez', 'Nicolas Vion', 'CC BY-SA', 'CC BY-NC-SA 4.0', 'WordAudio', '自然拼读']) {
    expect(details).toContain(credit);
  }
});

test('ong 学习卡和本节听辨均播放独立韵母音频', async ({ page }) => {
  await page.goto('/');
  const cardAudio = page.waitForResponse('**/audio/ong-openlearn.mp3');
  await page.locator('[data-action="map-group"][data-id="back"]').click();
  await page.getByRole('region', { name: '本节学习卡' }).getByRole('button', { name: 'ong', exact: true }).click();
  await expect(page.locator('.memory-tip')).toContainText('用后鼻音 ng 收尾');
  await page.getByRole('button', { name: '听 ong 的读音' }).click();
  const audio = await cardAudio;
  expect(audio.ok()).toBe(true);
  expect(audio.headers()['content-type']).toMatch(/^audio\/(?:mpeg|mp3)/);
  await expect(page.locator('.primary-audio')).toHaveClass(/playing/);
  await expect(page.locator('.primary-audio')).not.toHaveClass(/playing/);

  await page.locator('.card-navigation [data-action="pinyin-section-practice"]').click();
  const round = (await stored(page)).sessions['section-practice:back:all:retroflex:10'];
  expect(round.questions).toHaveLength(4);
  for (const question of round.questions) {
    if (question.answer === 'ong') break;
    await page.locator(`[data-action="answer"][data-value="${question.answer}"]`).click();
    await page.locator('[data-action="next-question"]').click();
  }
  await expect(page.locator('[data-action="answer"][data-value="ong"]')).toBeVisible();
  await page.getByRole('button', { name: '再听一遍' }).click();
  await expect(page.locator('.primary-audio')).toHaveClass(/playing/);
});

test('设置弹窗、清空确认与键盘关闭', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-action="known"]').click();
  await page.locator('[data-action="settings"]').click();
  await page.locator('input[data-setting="slow"]').check();
  expect((await stored(page)).settings.slow).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog')).not.toBeVisible();
  await page.locator('[data-action="settings"]').click();
  await page.locator('[data-action="reset-confirm"]').click();
  await expect(page.locator('dialog')).toContainText('无法恢复');
  await page.locator('[data-action="reset-all"]').click();
  expect((await stored(page)).known).toHaveLength(0);
});

test('取消清空、右上角关闭和 Esc 都返回学习设置原位', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 620 });
  await page.goto('/');
  await page.locator('.my-menu-toggle').click();
  await page.locator('.my-menu').getByRole('button', { name: '学习设置' }).click();
  const settings = page.getByRole('dialog', { name: '学习设置' });
  await settings.locator('input[data-setting="slow"]').check();
  const before = await stored(page);
  const clear = settings.getByRole('button', { name: '清空本机学习记录' });
  const confirmation = page.getByRole('dialog', { name: '确定清空本机记录吗？' });
  const cancel = confirmation.getByRole('button', { name: '取消', exact: true });
  const dismissals = [
    () => cancel.click(),
    () => confirmation.getByRole('button', { name: '关闭弹窗' }).click(),
    () => page.keyboard.press('Escape'),
  ];

  for (const dismiss of dismissals) {
    await clear.scrollIntoViewIfNeeded();
    const scrollTop = await settings.evaluate(element => element.scrollTop);
    expect(scrollTop).toBeGreaterThan(0);
    await clear.click();
    await expect(cancel).toBeFocused();
    await dismiss();
    await expect(clear).toBeFocused();
    expect(await settings.evaluate(element => element.scrollTop)).toBe(scrollTop);
    expect(await stored(page)).toEqual(before);
  }

  await settings.getByRole('button', { name: '关闭弹窗' }).click();
  await expect(settings).not.toBeVisible();
});

test('学习设置的开关行与操作行沿用下拉菜单悬停样式', async ({ page }) => {
  await page.goto('/');
  await page.locator('.my-menu-toggle').click();
  const menuSettings = page.locator('.my-menu').getByRole('button', { name: '学习设置' });
  await menuSettings.hover();
  const hoverStyle = element => {
    const css = getComputedStyle(element);
    return [css.backgroundColor, css.borderRadius];
  };
  await expect.poll(() => menuSettings.evaluate(hoverStyle)).toEqual(['rgb(247, 237, 243)', '9px']);
  const expected = await menuSettings.evaluate(hoverStyle);
  await menuSettings.click();
  const settings = page.getByRole('dialog', { name: '学习设置' });
  for (const row of [settings.locator('label.setting-row').first(), settings.getByRole('button', { name: '清空本机学习记录' })]) {
    await row.hover();
    await expect.poll(() => row.evaluate(hoverStyle)).toEqual(expected);
  }
});

test('桌面、平板和手机没有横向溢出，生成预览截图', async ({ page }) => {
  await mkdir('artifacts', { recursive: true });
  for (const viewport of [{ width: 1440, height: 1100, name: 'desktop' }, { width: 820, height: 1180, name: 'tablet' }, { width: 390, height: 844, name: 'mobile' }]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
    await page.screenshot({ path: `artifacts/${viewport.name}.png`, fullPage: true, animations: 'disabled' });
    if (viewport.name === 'mobile') {
      await page.locator('[data-action="mobile-menu"].mobile-toggle').click();
      await page.locator('[data-action="subject"][data-id="english"]').click();
      await expect(page.locator('.phonics-page')).toBeVisible();
    }
  }
});

test('声调听辨可答题并显示声调解释', async ({ page }) => {
  await page.goto('/');
  await chooseMode(page, 'tones');
  await page.locator('[data-action="pinyin-section-practice"][data-id="tones"]').click();
  const value = (await stored(page)).sessions['tonequiz:all:all:retroflex:10'];
  await page.locator('[data-action="answer"]').filter({ hasText: value.questions[0].answer }).click();
  await expect(page.locator('.answer-feedback')).toContainText('音高的变化');
  await expect(page.locator('[data-action="next-question"]')).toBeFocused();
});
