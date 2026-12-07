import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultState } from '../src/engine.js';
import { rewardCatalog, initializeRewards, grantRewards, recordMastery, refreshRewards, rewardProgress, rewardStats, equipReward, claimReward, nextStarGoal } from '../src/rewards.js';
import { rewardTopics, rewardStages, rewardSections, phonicsRewardModules, sectionProgress } from '../src/reward-curriculum.js';
import { rewardHelp } from '../src/reward-help.js';
import { subjects } from '../src/data.js';
import { phonicsModules } from '../src/phonics-data.js';
import { iconPaths } from '../src/icons.js';
import { rewardArt } from '../src/reward-art.js';

const date = new Date(2026, 10, 14, 12);
function fresh() { const state = defaultState(); initializeRewards(state, date); return state; }
function completeSection(rewards, section) {
  for (const id of section.learnIds) {
    if (!rewards.events.some(event => event.id === `learn:${id}`)) rewards.events.push({ id: `learn:${id}`, kind: 'learn', stars: 0, time: date.getTime() });
  }
  const questions = section.questionIds.slice(0, 5).map(id => ({ id }));
  recordMastery(rewards, section.topicId || rewardTopics.find(topic => topic.sections.includes(section)).id, questions, questions.map(() => ({ correct: true })), date.getTime(), section.id);
}

test('目录包含中间里程碑、三科主题与六套奖牌，标识唯一，摘要不超过100字', () => {
  assert.equal(new Set(rewardCatalog.map(reward => reward.id)).size, rewardCatalog.length);
  assert.deepEqual(new Set(rewardCatalog.flatMap(reward => reward.series ? [reward.series] : [])), new Set(['animals', 'monsters', 'weapons']));
  assert.deepEqual(rewardCatalog.filter(reward => reward.id.startsWith('solved-')).map(reward => reward.target), [50, 75, 100, 150, 200, 250, 300]);
  assert.equal(rewardCatalog.filter(reward => reward.type === 'medal').length, 18);
  assert.deepEqual(rewardStages.filter(stage => stage.subject === 'english').map(stage => stage.id), ['english-1']);
  const medal = rewardCatalog.find(reward => reward.id === 'stage-english-1-gold');
  assert.equal(rewardProgress(fresh().rewards, medal).target, 51);
  assert.equal(rewardSections.size, 175);
  for (const help of Object.values(rewardHelp)) assert.ok([...help.summary].length <= 100);
});

test('表达与写作奖牌独立按十五个分类计算，开放表达不替代分类练习', () => {
  const { rewards } = fresh();
  const stage = rewardStages.find(item => item.id === 'chinese-4');
  assert.deepEqual(stage.topics.map(topic => topic.id), [
    'picture-speaking', 'observation-writing', 'practical-writing', 'composition-writing', 'story-writing',
  ]);
  const sections = stage.topics.flatMap(topic => topic.sections);
  assert.equal(sections.length, 15);
  assert.ok(sections.every(section => section.learnIds.length === 1 && section.questionIds.length === 2));
  const medals = rewardCatalog.filter(reward => reward.stageId === stage.id);
  assert.deepEqual(medals.map(medal => rewardProgress(rewards, medal).target), [5, 10, 15]);
  const first = sections[0];
  rewards.confirmed.push(...first.learnIds);
  assert.equal(sectionProgress(rewards, first).complete, false);
  for (const section of sections) completeSection(rewards, section);
  assert.ok(sections.every(section => sectionProgress(rewards, section).complete));
  assert.deepEqual(medals.map(medal => rewardProgress(rewards, medal).value), [15, 15, 15]);
  assert.equal(rewardProgress(rewards, rewardCatalog.find(reward => reward.id === 'stage-chinese-3-gold')).value, 0);
});

test('词语和部首扩充同步登记学习确认、专项练习与阶段范围', () => {
  const words = rewardTopics.find(topic => topic.id === 'word-categories');
  assert.equal(words.sections.length, 12);
  for (const section of words.sections) {
    const count = ['people', 'animals', 'plants'].some(category => section.id.endsWith(`/${category}`)) ? 20 : 10;
    assert.equal(section.learnIds.length, count);
    assert.equal(section.questionIds.length, count * 3);
  }
  const radicals = rewardSections.get('hanzi-structure/radicals');
  assert.equal(radicals.learnIds.length, 30);
  assert.equal(radicals.questionIds.length, 210);
  assert.ok(rewardStages.find(stage => stage.id === 'chinese-1').topics.includes(words));
});

test('所有主题徽章复用学习入口图标，汉字结构用笔，英语模块支持独立图标', () => {
  for (const topic of [...rewardTopics.filter(item => !item.phonics), ...phonicsRewardModules]) {
    const subject = subjects.find(item => item.id === topic.subject);
    const expected = phonicsModules.find(module => module.id === topic.id)?.icon ||
      subject.features.find(feature => feature.id === topic.id)?.icon || subject.features[0].icon;
    const reward = rewardCatalog.find(item => item.topicId === topic.id);
    assert.equal(reward.icon, expected, topic.name);
    assert.ok(rewardArt(reward.art, '', reward.icon).includes(iconPaths(expected)), topic.name);
  }
  assert.equal(rewardCatalog.find(item => item.topicId === 'hanzi-structure').icon, 'pen');
});

test('后加90题徽章从零开始，近期答题仅用于去重', context => {
  const state = fresh();
  for (let index = 0; index < 100; index++) grantRewards(state, { type: 'answer', question: { id: `historical-${index}` } }, date);
  const stars = rewardStats(state.rewards).stars;
  const lateReward = { id: 'test-late-90', type: 'badge', name: '后来新增', metric: 'solved', target: 90 };
  rewardCatalog.push(lateReward);
  context.after(() => rewardCatalog.splice(rewardCatalog.indexOf(lateReward), 1));
  initializeRewards(state, date);
  assert.equal(state.rewards.unlocks[lateReward.id], undefined);
  assert.equal(rewardProgress(state.rewards, lateReward).value, 0);
  initializeRewards(state, date);
  assert.equal(rewardStats(state.rewards).stars, stars);
  const repeated = state.rewards.events.find(event => event.kind === 'solve').id.slice(6);
  grantRewards(state, { type: 'answer', question: { id: repeated } }, date);
  assert.equal(rewardProgress(state.rewards, lateReward).value, 0);
  grantRewards(state, { type: 'answer', question: { id: 'fresh-after-release' } }, date);
  assert.equal(rewardProgress(state.rewards, lateReward).value, 1);
});

test('小节必须同时学习确认和独立80%，重试正确不能覆盖首次失败，轮次不能拼接', () => {
  const { rewards } = fresh();
  const section = rewardSections.get('math-numbers/read-write') || [...rewardSections.values()].find(item => item.subject === 'math');
  const questions = section.questionIds.slice(0, 5).map(id => ({ id }));
  recordMastery(rewards, section.topicId, questions, questions.map((question, index) => ({ correct: index < 4 })));
  assert.equal(sectionProgress(rewards, section).passed, true);
  assert.equal(sectionProgress(rewards, section).complete, false);
  completeSection(rewards, section);
  assert.equal(sectionProgress(rewards, section).complete, true);
  delete rewards.mastery[section.id];
  for (let attempt = 0; attempt < 2; attempt++) recordMastery(rewards, section.topicId, questions, questions.map((question, index) => ({ correct: (index + attempt) % 2 === 0 })));
  assert.equal(sectionProgress(rewards, section).passed, false);
  recordMastery(rewards, section.topicId, questions.slice(0, 4), questions.slice(0, 4).map(() => ({ correct: true })));
  assert.equal(sectionProgress(rewards, section).passed, false);
});

test('少题向上取整、重复题和损坏证据不能达标', context => {
  const { rewards } = fresh();
  const topic = rewardTopics.find(item => item.subject === 'math');
  const section = { id: 'test-short', learnIds: ['short-learn'], questionIds: ['short-1', 'short-2', 'short-3'] };
  topic.sections.push(section);
  context.after(() => topic.sections.pop());
  const questions = section.questionIds.map(id => ({ id }));
  recordMastery(rewards, topic.id, questions, [{ correct: true }, { correct: true }, { correct: false }]);
  assert.equal(sectionProgress(rewards, section).passed, false);
  recordMastery(rewards, topic.id, questions, questions.map(() => ({ correct: true })));
  assert.equal(sectionProgress(rewards, section).passed, true);
  rewards.mastery[section.id] = { questionIds: 'broken', correctIds: [] };
  assert.equal(sectionProgress(rewards, section).passed, false);
  delete rewards.mastery[section.id];
  recordMastery(rewards, topic.id, [questions[0], questions[0], questions[1]], questions.map(() => ({ correct: true })));
  assert.equal(sectionProgress(rewards, section).passed, false);
});

test('阶段按小节数取整发铜银金，扩课统一当前分母，已有奖牌保留', context => {
  const { rewards } = fresh();
  const stage = rewardStages.find(item => item.id === 'math-1');
  const sections = stage.topics.flatMap(topic => topic.sections);
  const bronze = rewardCatalog.find(reward => reward.id === 'stage-math-1-bronze');
  const silver = rewardCatalog.find(reward => reward.id === 'stage-math-1-silver');
  assert.equal(rewardProgress(rewards, bronze).target, 11);
  for (const section of sections.slice(0, 11)) completeSection(rewards, section);
  refreshRewards(rewards);
  assert.ok(rewards.unlocks[bronze.id]);
  assert.equal(rewards.unlocks[silver.id], undefined);
  for (const section of sections.slice(11, 22)) completeSection(rewards, section);
  refreshRewards(rewards);
  assert.ok(rewards.unlocks[silver.id]);
  for (const section of sections.slice(22)) completeSection(rewards, section);
  refreshRewards(rewards);
  assert.ok(rewards.unlocks['stage-math-1-gold']);
  assert.ok(rewards.unlocks['garden-golden-flower']);
  assert.equal(equipReward(rewards, 'stage-math-1-gold'), true);
  stage.topics[0].sections.push({ id: 'future-section', learnIds: ['new-learning'], questionIds: ['new-question'] });
  context.after(() => stage.topics[0].sections.pop());
  assert.equal(rewardProgress(rewards, bronze).target, 11);
  assert.equal(rewardProgress(rewards, rewardCatalog.find(reward => reward.id === 'stage-math-1-gold')).target, 33);
  refreshRewards(rewards);
  assert.ok(rewards.unlocks['stage-math-1-gold']);
});

test('三色花圃按三科主题徽章计算，不以答题徽章或奖牌替代', () => {
  const { rewards } = fresh();
  rewards.unlocks['solved-100'] = date.getTime();
  rewards.unlocks['stage-english-1-gold'] = date.getTime();
  refreshRewards(rewards);
  assert.equal(rewards.unlocks['garden-three-colors'], undefined);
  for (const subject of ['chinese', 'math', 'english']) {
    const topic = rewardTopics.find(item => item.subject === subject && !item.phonics);
    rewards.claims.push(`topic-${topic.id}`);
    assert.equal(claimReward(rewards, `topic-${topic.id}`, date.getTime()), true);
  }
  refreshRewards(rewards);
  assert.ok(rewards.unlocks['garden-three-colors']);
});

test('启动不把曾经作答和自评状态补发为奖励', () => {
  const state = fresh();
  state.phonics.known = ['word-map'];
  initializeRewards(state, date);
  assert.equal(rewardStats(state.rewards).learned, 0);
  assert.equal(rewardStats(state.rewards).solved, 0);
  assert.equal(Object.keys(state.rewards.mastery).length, 0);
  assert.equal(rewardStats(state.rewards).stars, 0);
});

test('按实际发生时间保留重复明细，过期后不扣旧进度', () => {
  const state = fresh();
  const reward = rewardCatalog.find(item => item.id === 'paper-plane');
  const action = { type: 'answer', question: { id: 'same-question' } };
  const later = days => new Date(date.getTime() + days * 86_400_000);
  assert.equal(grantRewards(state, action, date).stars, 1);
  assert.equal(grantRewards(state, action, later(30)).stars, 0);
  assert.equal(state.rewards.events.filter(event => event.kind === 'solve').length, 2);
  assert.equal(grantRewards(state, action, later(91)).stars, 0);
  assert.equal(rewardProgress(state.rewards, reward).value, 1);
  initializeRewards(state, later(182));
  assert.equal(state.rewards.events.length, 0);
  assert.equal(rewardProgress(state.rewards, reward).value, 1);
  assert.equal(grantRewards(state, action, later(182)).stars, 1);
  assert.equal(rewardProgress(state.rewards, reward).value, 2);
});

test('已达标的课程奖启动时待领，点击一次后保留，无追加历史发奖', () => {
  const state = fresh();
  const topic = rewardTopics.find(item => item.id === 'math-multiplication');
  const id = `topic-${topic.id}`;
  for (const section of topic.sections) completeSection(state.rewards, section);
  initializeRewards(state, date);
  assert.ok(state.rewards.claims.includes(id));
  assert.equal(state.rewards.claimNotice, true);
  assert.equal(state.rewards.unlocks[id], undefined);
  assert.equal(state.rewards.pending.length, 0);
  grantRewards(state, { type: 'answer', question: { id: 'any-other' } }, date);
  assert.equal(state.rewards.unlocks[id], undefined);
  assert.equal(claimReward(state.rewards, id, date.getTime()), true);
  assert.equal(claimReward(state.rewards, id, date.getTime()), false);
  initializeRewards(state, date);
  assert.ok(state.rewards.unlocks[id]);
  assert.ok(!state.rewards.claims.includes(id));
});

test('已有成长星让达标摆件待领，学习只自动解锁新跨过的摆件门槛', () => {
  const state = fresh();
  const { rewards } = state;
  rewards.totals.stars = 24;
  rewards.unlocks['garden-sprout'] = date.getTime();
  initializeRewards(state, date);
  assert.deepEqual(rewards.claims, ['garden-grass']);
  assert.equal(rewards.claimNotice, true);
  assert.equal(rewards.unlocks['garden-grass'], undefined);
  assert.equal(nextStarGoal(rewards).reward.id, 'garden-flower');
  assert.equal(nextStarGoal(rewards).target, 30);

  rewards.totals.stars = 29;
  const result = grantRewards(state, { type: 'answer', question: { id: 'star-milestone-answer' } }, date);
  assert.ok(result.unlocked.includes('garden-flower'));
  assert.equal(rewards.unlocks['garden-grass'], undefined);
  assert.deepEqual(rewards.claims, ['garden-grass']);
  assert.equal(claimReward(rewards, 'garden-grass', date.getTime()), true);
  assert.equal(claimReward(rewards, 'garden-grass', date.getTime()), false);
  assert.equal(rewards.totals.stars, 30);
  assert.equal(rewards.unlocks['garden-sprout'], date.getTime());
  initializeRewards(state, date);
  assert.deepEqual(rewards.claims, []);
  assert.equal(nextStarGoal(rewards).target, 40);
});

test('小节练习达标即可获得动物，同一小节每天计一次', () => {
  const state = fresh();
  const section = rewardSections.get('math-addition/carry');
  const questions = section.questionIds.slice(0, 10).map(id => ({ id }));
  const action = {
    type: 'round', topicId: section.topicId, sectionId: section.id, questions,
    mode: section.topicId, name: section.name, total: questions.length, answered: questions.length,
    responses: questions.map((question, index) => ({ correct: index < 9 })),
  };
  const failed = grantRewards(state, { ...action, responses: questions.map((question, index) => ({ correct: index < 7 })) }, date);
  assert.ok(failed.unlocked.includes('world-slime'));
  assert.equal(state.rewards.unlocks['world-chicken'], undefined);
  const first = grantRewards(state, action, date);
  assert.ok(first.unlocked.includes('world-chicken'));
  assert.equal(sectionProgress(state.rewards, section).complete, false);
  assert.equal(state.rewards.unlocks['sections-1'], undefined);
  assert.deepEqual(grantRewards(state, action, date).unlocked, []);
  const next = grantRewards(state, action, new Date(date.getTime() + 86_400_000));
  assert.ok(next.unlocked.includes('world-pig'));
  assert.ok(next.unlocked.includes('world-creeper'));
});

test('动物每天最多发五件，综合练习超过剩余额度时仍记录各小节达标', () => {
  const state = fresh();
  const topic = rewardTopics.find(item => item.id === 'math-addition');
  const animalIds = rewardCatalog.filter(reward => reward.series === 'animals').map(reward => reward.id);
  const practice = (sections, practiceDate) => {
    const questions = sections.flatMap(section => section.questionIds.slice(0, 5).map(id => ({ id })));
    const { unlocked } = grantRewards(state, {
      type: 'round', topicId: topic.id, mode: topic.id, name: topic.name, questions,
      responses: questions.map(() => ({ correct: true })), total: questions.length, answered: questions.length,
    }, practiceDate);
    return unlocked.filter(id => animalIds.includes(id));
  };
  const lastSections = topic.sections.slice(4, 6);
  const nextDay = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 12);
  assert.deepEqual(practice(topic.sections.slice(0, 4), date), animalIds.slice(0, 4));
  assert.deepEqual(practice(lastSections, date), animalIds.slice(4, 5));
  assert.ok(lastSections.every(section => sectionProgress(state.rewards, section).passed));
  assert.deepEqual(practice(lastSections, date), []);
  assert.deepEqual(practice(lastSections, nextDay), animalIds.slice(5, 7));
});

test('每件方块奖励使用独立的贴纸插画，钻石镐在下界合金斧之后解锁', () => {
  const worldRewards = rewardCatalog.filter(reward => reward.art.startsWith('world-'));
  const weaponIds = rewardCatalog.filter(reward => reward.series === 'weapons').map(reward => reward.id);
  assert.deepEqual(
    weaponIds.filter(id => id === 'world-netherite-axe' || id === 'world-diamond-pickaxe'),
    ['world-netherite-axe', 'world-diamond-pickaxe'],
  );
  const drawings = new Set();
  for (const reward of worldRewards) {
    const output = rewardArt(reward.art);
    assert.match(output, /^<svg class="reward-art world-art/);
    assert.match(output, /fill="#fffaf0" stroke="#fff"/);
    const drawing = output.replace(/ data-subject="[^"]+"/, '');
    assert.ok(!drawings.has(drawing), reward.id);
    drawings.add(drawing);
  }
});
