import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createBackup, parseBackup, restoreBackup, appVersion } from '../src/backup.js';
import { appStorageKey, clearMigrationSource, loadState, saveState } from '../src/storage.js';
import { encodeLearningData } from '../src/learning-data.js';
import { migrateLearningDocument, readMigrationSource } from '../src/storage-migrations.js';
import { defaultState, createRound, recordAnswer } from '../src/engine.js';
import { createPhonicsRound, phonicsQuestions } from '../src/phonics-engine.js';
import { advanceTopic, answerTopic, startTopicRound, topicDefaults } from '../src/chinese-engine.js';
import { createHanziState } from '../src/hanzi-engine.js';
import { hanziLessons } from '../src/hanzi-data.js';
import { chineseTopics } from '../src/chinese-topics.js';
import { mathTopics } from '../src/math-topics.js';
import { phonicsLessons } from '../src/phonics-data.js';
import { initializeRewards, grantRewards, equipReward, rewardCatalog, rewardProgress } from '../src/rewards.js';
import { basics } from '../src/data.js';

function memoryStorage(entries = []) {
  const values = new Map(entries);
  return {
    values, getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
}

const topicNode = (data, subject, stage, topic) => data.subjects[subject].stages[stage].topics[topic];
const phonicsNode = data => topicNode(data, 'english', 'english-1', 'phonics');
const phonicsCategory = data => phonicsNode(data).categories['lesson-1'];
const pinyinNode = data => topicNode(data, 'chinese', 'chinese-1', 'pinyin');

function completeBackup() {
  const state = defaultState();
  state.nickname = '备份小兔';
  state.known = [basics[0].id];
  state.favorites = [basics[1].id];
  state.hanzi = createHanziState();
  state.hanzi.known.push(hanziLessons[0].id);
  state.settings.animations = false;
  const writing = chineseTopics.find(topic => topic.id === 'sentence-building');
  const lesson = writing.lessons.find(item => item.activity?.type === 'write');
  state.topics[writing.id] = topicDefaults(writing);
  state.topics[writing.id].activities[lesson.id] = { text: '我的草稿', order: [], checked: false, showExample: false };
  state.savedContent.push(`chinese/${writing.id}/lesson/${lesson.id}`);
  const math = mathTopics[0];
  const category = math.categories[0].id;
  const progress = state.topics[math.id] = topicDefaults(math);
  progress.known.push(math.lessons[0].id);
  startTopicRound(math, progress, category);
  recordAnswer(progress.round, progress.round.questions[0].answer);
  state.history.push({ topicId: math.id, category, name: math.name, time: Date.now(), correct: 1, total: 1 });
  const round = createRound('rules', state, 5);
  recordAnswer(round, round.questions[0].answer);
  state.sessions['rules:all:all:retroflex:10'] = round;
  state.phonics.known.push(phonicsLessons[0].words[0].id);
  state.phonics.sessions['rules:lesson:lesson-1:10'] = createPhonicsRound(phonicsQuestions.slice(0, 1));
  state.phonics.sessions['rules:all:lesson-1:10'] = createPhonicsRound(phonicsQuestions.slice(0, 3));
  state.phonics.reviews['rule-1'] = { success: 1, due: 12345 };
  initializeRewards(state);
  grantRewards(state, { type: 'recognize', item: basics[0] });
  equipReward(state.rewards, 'hello-bunny');
  state.rewards.mastery[`${math.id}/${category}`] = {
    version: 1, questionIds: [progress.round.questions[0].id], correctIds: [progress.round.questions[0].id], time: 12,
  };
  return { state, writing, lesson, math, category, text: createBackup(state, new Date('2026-11-18T00:00:00.000Z'), '9.9.9') };
}

test('本机和备份共用四层结构，恢复学习进度、断点、草稿和奖励', () => {
  const { state, writing, lesson, math, category, text } = completeBackup();
  const backup = parseBackup('\uFEFF' + text);
  const { data } = backup;
  assert.equal(appStorageKey, 'bunny-garden-v2');
  assert.equal(backup.version, 2);
  assert.equal(data.version, 2);
  const mathCategory = topicNode(data, 'math', 'math-1', math.id).categories[category];
  const writingCategory = topicNode(data, 'chinese', 'chinese-2', writing.id).categories[lesson.category];
  assert.deepEqual(Object.keys(data), ['version', 'profile', 'settings', 'navigation', 'subjects']);
  assert.equal(data.profile.nickname, state.nickname);
  assert.equal(data.profile.rewards.equipped.sticker, 'hello-bunny');
  assert.equal(Object.keys(data.subjects.chinese.stages['chinese-1'].topics)[0], 'pinyin');
  assert.equal(data.subjects.math.selectedStage, 'math-1');
  assert.equal(data.subjects.math.stages['math-1'].selectedTopic, math.id);
  assert.deepEqual(Object.keys(data.subjects.english.stages), ['english-1']);
  assert.deepEqual(Object.keys(data.subjects.english.stages['english-1'].topics), ['phonics', 'english-vocabulary', 'english-listening', 'english-speaking']);
  assert.equal(Object.keys(phonicsNode(data).categories).length, 48);
  assert.deepEqual(pinyinNode(data).categories.single.known, state.known);
  assert.equal(Object.keys(pinyinNode(data).categories.rules.sessions).length, 1);
  assert.equal(writingCategory.activities[lesson.id].text, '我的草稿');
  assert.deepEqual(writingCategory.savedContent, state.savedContent);
  assert.deepEqual(mathCategory.known, state.topics[math.id].known);
  assert.ok(mathCategory.round.questions.every(question => !('prompt' in question)));
  assert.equal(mathCategory.history[0].correct, 1);
  assert.ok(mathCategory.mastery);
  assert.deepEqual(phonicsCategory(data).known, state.phonics.known);
  assert.ok(phonicsCategory(data).reviews['rule-1']);
  assert.ok(phonicsCategory(data).sessions['rules:lesson:lesson-1:10']);
  assert.ok(phonicsNode(data).sessions['rules:all:lesson-1:10']);
  const local = memoryStorage();
  saveState(local, state);
  assert.deepEqual(JSON.parse(local.getItem(appStorageKey)), { ...data, legacyRecoveryComplete: true });
  const storage = memoryStorage([['unrelated-site-data', '保留']]);
  restoreBackup(storage, backup);
  assert.deepEqual(JSON.parse(storage.getItem(appStorageKey)), { ...data, legacyRecoveryComplete: true });
  const loaded = loadState(storage);
  assert.equal(loaded.available, true);
  assert.deepEqual(loaded.state.phonics.sessions, state.phonics.sessions);
  assert.deepEqual(loaded.state.history, state.history);
  assert.deepEqual(loaded.state.rewards, state.rewards);
  assert.deepEqual(loaded.state.topics[math.id].round.questions, state.topics[math.id].round.questions);
  assert.deepEqual(parseBackup(createBackup(loaded.state)).data, data);
  assert.equal(storage.values.size, 2);
  assert.equal(storage.getItem('unrelated-site-data'), '保留');
});

test('旧档武器进度可跨日累计，备份恢复后满十题发下一件', () => {
  const state = defaultState();
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  initializeRewards(state, yesterday);
  state.rewards.unlocks['world-wood-sword'] = yesterday.getTime();
  state.rewards.weaponSteps = 4;
  const storage = memoryStorage();
  restoreBackup(storage, parseBackup(createBackup(state, yesterday)));
  const { state: restored } = loadState(storage);
  const bow = rewardCatalog.find(reward => reward.id === 'world-bow');
  assert.deepEqual(rewardProgress(restored.rewards, bow), { value: 4, target: 10 });

  const answer = index => ({ type: 'answer', question: { id: `weapon-answer-${index}` }, correct: true });
  for (let index = 0; index < 5; index++) grantRewards(restored, answer(index), today);
  grantRewards(restored, answer(4), today);
  assert.equal(restored.rewards.unlocks[bow.id], undefined);
  assert.equal(restored.rewards.weaponSteps, 9);

  saveState(storage, restored);
  const reloaded = loadState(storage);
  assert.equal(reloaded.available, true);
  const backup = parseBackup(createBackup(reloaded.state, today));
  restoreBackup(storage, backup);
  const { state: imported } = loadState(storage);
  assert.equal(imported.rewards.weaponSteps, 9);
  assert.ok(grantRewards(imported, answer(5), today).unlocked.includes(bow.id));
  assert.equal(imported.rewards.weaponSteps, 0);
  assert.equal(imported.rewards.unlocks['world-wood-sword'], yesterday.getTime());
});

test('武器每日上限随备份恢复，封顶后的答对题不计入次日武器进度', () => {
  const state = defaultState();
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  initializeRewards(state, yesterday);
  const weaponIds = rewardCatalog.filter(reward => reward.series === 'weapons').map(reward => reward.id);
  const answer = index => ({ type: 'answer', question: { id: `weapon-answer-${index}` }, correct: true });

  for (let index = 0; index < 99; index++) grantRewards(state, answer(index), yesterday);
  assert.deepEqual(weaponIds.filter(id => state.rewards.unlocks[id]), weaponIds.slice(0, 5));
  assert.equal(state.rewards.weaponSteps, 0);
  assert.equal(state.rewards.totals.solved, 99);

  const storage = memoryStorage();
  restoreBackup(storage, parseBackup(createBackup(state, yesterday)));
  const reloaded = loadState(storage);
  assert.equal(reloaded.available, true);
  const practice = (index, date) => grantRewards(reloaded.state, answer(index), date).unlocked.filter(id => weaponIds.includes(id));
  assert.deepEqual(practice(99, yesterday), []);
  assert.equal(reloaded.state.rewards.weaponSteps, 0);
  assert.deepEqual(practice(99, today), []);
  assert.equal(reloaded.state.rewards.weaponSteps, 0);
  for (let index = 100; index < 109; index++) assert.deepEqual(practice(index, today), []);
  assert.equal(reloaded.state.rewards.weaponSteps, 9);
  assert.deepEqual(practice(109, today), weaponIds.slice(5, 6));
});

test('带有旧结转题数的备份仍可读取，答题按现行武器进度重新计算', () => {
  const state = defaultState();
  const today = new Date();
  initializeRewards(state, today);
  state.rewards.weaponSteps = 50;
  const storage = memoryStorage();
  restoreBackup(storage, parseBackup(createBackup(state, today)));
  const loaded = loadState(storage);
  assert.equal(loaded.available, true);
  const sword = rewardCatalog.find(reward => reward.id === 'world-wood-sword');
  assert.deepEqual(rewardProgress(loaded.state.rewards, sword), { value: 0, target: 10 });
  const result = grantRewards(loaded.state, { type: 'answer', question: { id: 'new-weapon-answer' }, correct: true }, today);
  assert.equal(result.unlocked.includes(sword.id), false);
  assert.equal(loaded.state.rewards.weaponSteps, 1);
});

test('抽题状态可备份、恢复旧档并保留跳题后的断点', () => {
  const { state, math } = completeBackup();
  const progress = state.topics[math.id];
  startTopicRound(math, progress, progress.round.scope);
  const first = progress.round.questions[0];
  answerTopic(progress, first.answer);
  advanceTopic(math, progress);
  advanceTopic(math, progress);
  const third = progress.round.questions[2];
  answerTopic(progress, third.options.find(option => option !== third.answer));
  advanceTopic(math, progress);

  const storage = memoryStorage();
  restoreBackup(storage, parseBackup(createBackup(state)));
  const restored = loadState(storage).state.topics[math.id];
  assert.deepEqual(restored.practiceCorrect, [first.id]);
  assert.deepEqual(restored.mistakes, [third.id]);
  assert.equal(restored.round.responses[1].skipped, true);
  assert.equal(restored.round.index, 3);

  const legacy = JSON.parse(createBackup(state));
  delete pinyinNode(legacy.data).practiceCorrect;
  delete phonicsNode(legacy.data).practiceCorrect;
  delete topicNode(legacy.data, 'math', 'math-1', math.id).practiceCorrect;
  restoreBackup(storage, parseBackup(JSON.stringify(legacy)));
  const loaded = loadState(storage).state;
  assert.deepEqual(loaded.topics[math.id].practiceCorrect, [first.id]);
  assert.deepEqual(loaded.phonics.practiceCorrect, ['rule-1']);
  assert.deepEqual(loaded.practiceCorrect, [Object.values(state.sessions)[0].questions[0].id]);
});

test('记录导出应用版本，导入只要求当前数据格式', () => {
  const { state, text } = completeBackup();
  const backup = parseBackup(text);
  assert.equal(backup.producerVersion, '9.9.9');
  assert.equal(new Date(backup.exportedAt).toISOString(), '2026-11-18T00:00:00.000Z');
  assert.equal(parseBackup(createBackup(state)).producerVersion, appVersion);
  for (const producerVersion of ['0.9.0', '999.0.0']) {
    assert.deepEqual(parseBackup(JSON.stringify({ ...backup, producerVersion })).data, backup.data);
  }
});

test('同版本扩课后可读取本机档和导入备份，仅为新增内容补默认值', () => {
  const { state, text, writing, lesson, math, category } = completeBackup();
  const backup = JSON.parse(text);
  delete backup.data.subjects.english;
  delete backup.data.subjects.chinese.stages['chinese-3'];
  delete backup.data.subjects.chinese.stages['chinese-4'];
  delete backup.data.subjects.chinese.stages['chinese-1'].topics['hanzi-structure'];
  const mathNode = topicNode(backup.data, 'math', 'math-1', math.id);
  const newCategory = Object.keys(mathNode.categories).find(id => id !== category);
  delete mathNode.categories[newCategory];
  delete backup.data.settings.showPinyin;

  const local = memoryStorage([[appStorageKey, JSON.stringify(backup.data)]]);
  const imported = memoryStorage();
  restoreBackup(imported, backup);
  const loaded = loadState(local);
  const full = loadState(memoryStorage([[appStorageKey, JSON.stringify(JSON.parse(text).data)]]));
  assert.equal(loaded.available, true);
  assert.deepEqual(loadState(imported).state.rewards, loaded.state.rewards);
  assert.deepEqual(loadState(imported).state.topics, loaded.state.topics);
  assert.deepEqual(loaded.state.topics[math.id].round, full.state.topics[math.id].round);
  assert.deepEqual(loaded.state.topics[writing.id].activities[lesson.id], state.topics[writing.id].activities[lesson.id]);
  assert.deepEqual(loaded.state.rewards, state.rewards);
  assert.equal(loaded.state.settings.animations, false);
  assert.equal(loaded.state.settings.showPinyin, defaultState().settings.showPinyin);
  for (const topic of chineseTopics.filter(item => item.stage.startsWith('第四阶段'))) {
    assert.deepEqual(loaded.state.topics[topic.id], topicDefaults(topic));
  }
  const exported = parseBackup(createBackup(loaded.state)).data;
  assert.deepEqual(phonicsCategory(exported), {});
  assert.deepEqual(topicNode(exported, 'math', 'math-1', math.id).categories[newCategory], {});
});

test('首发备份迁移后保留星数、未完成进度和已获收藏，旧明细过期', () => {
  const text = readFileSync(new URL('./fixtures/backup-v1.json', import.meta.url), 'utf8');
  const legacy = parseBackup(text);
  const original = JSON.stringify(legacy.data);
  const storage = memoryStorage([['bunny-garden-v1', original]]);
  const migrated = loadState(storage);
  assert.equal(migrated.available, true);
  assert.equal(migrated.state.rewards.totals.stars, 2);
  assert.equal(migrated.state.rewards.counters['paper-plane'], 1);
  assert.ok(migrated.state.rewards.unlocks['hello-bunny']);
  assert.deepEqual(migrated.state.rewards.events, []);
  assert.deepEqual(migrated.state.rewards.pending, []);
  assert.equal(storage.getItem('bunny-garden-v1'), original);
  assert.equal(storage.getItem('bunny-garden-v1-migrated'), '1');
  const imported = memoryStorage();
  restoreBackup(imported, legacy);
  assert.deepEqual(loadState(imported).state.rewards, loadState(storage).state.rewards);
  assert.equal(parseBackup(createBackup(migrated.state)).version, 2);
});

test('提前生成的 v2 浏览记录不会挡住迁移，旧存档、奖励和展示一起恢复', () => {
  const legacy = JSON.parse(readFileSync(new URL('./fixtures/backup-v1.json', import.meta.url), 'utf8'));
  const original = JSON.stringify(legacy.data);
  const source = 'bunny-garden-v1';
  const storage = memoryStorage([[source, original]]);
  const initial = defaultState();
  initial.seen = ['single-o'];
  initial.sessions['sequence:all:all:retroflex:10'] = { ids: ['single-o'], index: 0 };
  storage.setItem(appStorageKey, JSON.stringify(encodeLearningData(initial)));
  const recovered = loadState(storage);
  assert.equal(recovered.available, true);
  assert.equal(recovered.state.nickname, legacy.data.profile.nickname);
  assert.deepEqual(recovered.state.known, ['single-a']);
  assert.deepEqual(recovered.state.seen, ['single-o']);
  assert.equal(recovered.state.rewards.totals.stars, 2);
  assert.ok(recovered.state.rewards.unlocks['hello-bunny']);
  assert.equal(recovered.state.rewards.equipped.sticker, 'hello-bunny');
  assert.equal(storage.getItem(source), original);
  assert.equal(storage.getItem(`${source}-migrated`), '1');
  assert.deepEqual(loadState(storage).state, recovered.state);
});

test('未处理的 v1 补回已获奖品，保留 v2 新昵称、学习记录、奖励和展示选择', () => {
  const legacy = JSON.parse(readFileSync(new URL('./fixtures/backup-v1.json', import.meta.url), 'utf8'));
  const storage = memoryStorage([['bunny-garden-v1', JSON.stringify(legacy.data)]]);
  const current = defaultState();
  current.nickname = '新版昵称';
  current.known = ['single-o'];
  initializeRewards(current);
  grantRewards(current, { type: 'answer', question: { id: 'new-question' } });
  equipReward(current.rewards, 'curious-glass');
  storage.setItem(appStorageKey, JSON.stringify(encodeLearningData(current)));
  const { state, available } = loadState(storage);
  assert.equal(available, true);
  assert.equal(state.nickname, current.nickname);
  assert.deepEqual(state.known, current.known);
  assert.equal(state.rewards.equipped.sticker, 'curious-glass');
  assert.deepEqual(Object.keys(state.rewards.unlocks).sort(), ['curious-glass', 'hello-bunny']);
  assert.deepEqual(state.rewards.pending, current.rewards.pending);
  assert.equal(state.rewards.totals.stars, 2);
  assert.deepEqual(loadState(storage).state, state);
});

test('模拟版本 3 时从最新旧档开始，按相邻版本转换', () => {
  const storage = memoryStorage([['bunny-garden-v1', JSON.stringify({ version: 1, stars: 21 })]]);
  const applied = [];
  const step = data => {
    applied.push(data.version);
    return { ...data, version: data.version + 1 };
  };
  const steps = new Map([[1, step], [2, step]]);
  const upgrade = () => migrateLearningDocument(readMigrationSource(storage, 3), 3, steps);

  assert.deepEqual(upgrade(), { version: 3, stars: 21 });
  assert.deepEqual(applied.splice(0), [1, 2]);
  storage.setItem('bunny-garden-v1-migrated', '1');
  storage.setItem('bunny-garden-v2', JSON.stringify({ version: 2, stars: 28, legacyRecoveryComplete: true }));
  storage.removeItem('bunny-garden-v1-migrated');
  assert.deepEqual(upgrade(), { version: 3, stars: 28 });
  assert.deepEqual(applied.splice(0), [2]);
  storage.setItem('bunny-garden-v2-migrated', '1');
  assert.equal(readMigrationSource(storage, 3), null);
  assert.throws(() => migrateLearningDocument({ version: 1 }, 3, new Map([[1, () => ({ version: 3 })]])));
});

test('提前写入的 v2 外层和 v1 奖励结构仍走旧档迁移校验', () => {
  const legacy = JSON.parse(readFileSync(new URL('./fixtures/backup-v1.json', import.meta.url), 'utf8'));
  const incomplete = { ...legacy.data, version: 2 };
  const storage = memoryStorage([[appStorageKey, JSON.stringify(incomplete)]]);
  const { available, state } = loadState(storage);
  assert.equal(available, true);
  assert.equal(state.rewards.totals.stars, 2);
  assert.equal(state.rewards.equipped.sticker, 'hello-bunny');
  assert.equal(JSON.parse(storage.getItem(appStorageKey)).profile.rewards.version, 2);
});

test('确认导入后保留旧档备查，重载不会把旧奖品并回备份', () => {
  const legacy = JSON.parse(readFileSync(new URL('./fixtures/backup-v1.json', import.meta.url), 'utf8'));
  const original = JSON.stringify(legacy.data);
  const storage = memoryStorage([['bunny-garden-v1', original]]);
  restoreBackup(storage, parseBackup(createBackup(defaultState())));
  assert.deepEqual(loadState(storage).state.rewards.unlocks, {});
  assert.equal(storage.getItem('bunny-garden-v1'), original);
  assert.equal(storage.getItem('bunny-garden-v1-migrated'), '1');
  storage.removeItem('bunny-garden-v1-migrated');
  const before = storage.getItem(appStorageKey);
  assert.deepEqual(loadState(storage).state.rewards.unlocks, {});
  assert.equal(storage.getItem(appStorageKey), before);
  assert.equal(storage.getItem('bunny-garden-v1-migrated'), null);
});

test('已标记的早期 v2 在首次读取时记录迁移状态', () => {
  const { data } = JSON.parse(readFileSync(new URL('./fixtures/backup-v1.json', import.meta.url), 'utf8'));
  const current = encodeLearningData(defaultState());
  const storage = memoryStorage([
    ['bunny-garden-v1', JSON.stringify(data)],
    ['bunny-garden-v1-migrated', '1'],
    [appStorageKey, JSON.stringify(current)],
  ]);
  assert.deepEqual(loadState(storage).state.rewards.unlocks, {});
  assert.deepEqual(JSON.parse(storage.getItem(appStorageKey)), { ...current, legacyRecoveryComplete: true });
  storage.removeItem('bunny-garden-v1-migrated');
  assert.deepEqual(loadState(storage).state.rewards.unlocks, {});
});

test('目标档写入成功后，独立标记写入失败也能刷新恢复', () => {
  const { data } = JSON.parse(readFileSync(new URL('./fixtures/backup-v1.json', import.meta.url), 'utf8'));
  const marker = 'bunny-garden-v1-migrated';
  const storage = memoryStorage([['bunny-garden-v1', JSON.stringify(data)]]);
  const write = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === marker) throw new Error('QuotaExceededError');
    write(key, value);
  };
  const loaded = loadState(storage);
  assert.equal(loaded.available, true);
  assert.ok(loaded.state.rewards.unlocks['hello-bunny']);
  assert.equal(storage.getItem(marker), null);
  assert.deepEqual(loadState(storage), loaded);
});

test('迁移写入失败时保留旧档，成功后可清除恢复副本和迁移标记', () => {
  const legacy = JSON.parse(readFileSync(new URL('./fixtures/backup-v1.json', import.meta.url), 'utf8'));
  const original = JSON.stringify(legacy.data);
  const oldKey = 'bunny-garden-v1';
  const marker = `${oldKey}-migrated`;
  const storage = memoryStorage([[oldKey, original]]);
  const write = storage.setItem;
  storage.setItem = () => { throw new Error('QuotaExceededError'); };
  assert.equal(loadState(storage).available, false);
  assert.deepEqual([...storage.values], [[oldKey, original]]);
  storage.setItem = write;
  assert.equal(loadState(storage).available, true);
  assert.equal(storage.getItem(marker), '1');
  storage.removeItem(appStorageKey);
  assert.equal(loadState(storage).state.rewards, null);
  clearMigrationSource(storage);
  assert.deepEqual([...storage.values], []);
});

test('导入旧展示位时保留动物，新分组的展示位可分别备份和恢复', () => {
  const { text } = completeBackup();
  const backup = parseBackup(text);
  const rewards = backup.data.profile.rewards;
  for (const slot of ['animals', 'monsters', 'weapons']) delete rewards.equipped[slot];
  const items = { animals: 'world-chicken', monsters: 'world-creeper', weapons: 'world-wood-sword', decoration: 'garden-sprout' };
  for (const id of Object.values(items)) rewards.unlocks[id] = Date.now();
  rewards.equipped.decoration = items.animals;
  const original = memoryStorage([[appStorageKey, JSON.stringify(backup.data)]]);
  const { state } = loadState(original);
  initializeRewards(state);
  assert.equal(state.rewards.equipped.animals, items.animals);
  assert.equal(state.rewards.equipped.decoration, null);
  for (const slot of ['monsters', 'weapons', 'decoration']) assert.equal(equipReward(state.rewards, items[slot]), true);
  const copy = memoryStorage();
  restoreBackup(copy, parseBackup(createBackup(state)));
  assert.deepEqual(loadState(copy).state.rewards.equipped, { ...state.rewards.equipped, ...items });
});

test('损坏、未发布格式、未来版本、分类错位和危险字段均在写入前拒绝', () => {
  const { text, math, category } = completeBackup();
  const changes = [
    backup => { backup.data = { version: 1, settings: {}, sessions: {}, features: {} }; },
    backup => { backup.version = 999; },
    backup => { backup.data.version = 999; },
    backup => { backup.data.profile.rewards.version = 999; },
    backup => { delete backup.data; },
    backup => { backup.data.settings = []; },
    backup => { pinyinNode(backup.data).categories.single.known = '不是数组'; },
    backup => { pinyinNode(backup.data).categories.initial.known = ['single-a']; },
    backup => { phonicsNode(backup.data).options = []; },
    backup => { backup.data.settings.constructor = {}; },
    backup => { backup.data.subjects.math.selectedStage = 'english-1'; },
    backup => { backup.data.subjects.english.stages['english-1'].selectedTopic = math.id; },
    backup => { phonicsNode(backup.data).categories.unknown = {}; },
    backup => { delete topicNode(backup.data, 'math', 'math-1', math.id).categories[category]; },
  ];
  for (const change of changes) {
    const backup = JSON.parse(text);
    change(backup);
    const storage = memoryStorage([[appStorageKey, '原记录']]);
    assert.throws(() => restoreBackup(storage, backup));
    assert.deepEqual([...storage.values.values()], ['原记录']);
  }
  for (const invalidText of ['{broken', 'null', '{}']) assert.throws(() => parseBackup(invalidText));
});

test('导入使用单次写入，失败时保留原记录', () => {
  const { text } = completeBackup();
  const backup = parseBackup(text);
  const storage = memoryStorage([[appStorageKey, '原记录']]);
  let writes = 0;
  const write = storage.setItem;
  storage.setItem = () => { writes++; throw new Error('QuotaExceededError'); };
  assert.throws(() => restoreBackup(storage, backup), /原有记录已保留/);
  assert.equal(storage.getItem(appStorageKey), '原记录');
  assert.equal(writes, 1);
  storage.setItem = (key, value) => { writes++; write(key, value); };
  storage.getItem = () => { throw new Error('SecurityError'); };
  restoreBackup(storage, backup);
  assert.equal(writes, 2);
  assert.deepEqual(JSON.parse(storage.values.get(appStorageKey)), { ...backup.data, legacyRecoveryComplete: true });
});
