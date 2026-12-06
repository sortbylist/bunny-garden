import { rewardTopics, rewardStages, phonicsRewardModules, curriculumProgress } from './reward-curriculum.js';
import { dailySeriesRewardLimit, effectivePracticeAnswers, rewardSeries, seriesRewards, weaponQuestionsPerReward } from './reward-series.js';

const topicNames = { chinese: '语文主题', math: '数学主题', english: '英语主题或自然拼读模块' };
const badgeTopics = [...rewardTopics.filter(topic => !topic.phonics), ...phonicsRewardModules];

export const rewardCatalog = [
  { id: 'hello-bunny', type: 'sticker', name: '出发小兔', art: 'bunny', description: '每一个新朋友，都是一次小小的出发。', metric: 'learned', target: 1, rule: '首次标记认识 1 个学习项目' },
  { id: 'little-sprout', type: 'sticker', name: '芽芽种子', art: 'seed', description: '你认识的朋友，正在慢慢发芽。', metric: 'learned', target: 6, rule: '累计首次标记认识 6 个不同项目' },
  { id: 'curious-glass', type: 'sticker', name: '好奇放大镜', art: 'glass', description: '仔细看、认真听，你找到了答案。', metric: 'solved', target: 1, rule: '累计答对 1 道不同的题，重试答对也算' },
  { id: 'paper-plane', type: 'sticker', name: '知识纸飞机', art: 'plane', description: '带着新知识，再飞远一点点。', metric: 'solved', target: 10, rule: '累计答对 10 道不同的题' },
  { id: 'brave-mushroom', type: 'sticker', name: '勇气小蘑菇', art: 'mushroom', description: '愿意再试一次，就是很棒的勇气。', metric: 'reviewed', target: 1, rule: '在错题本中首次独立改正 1 道错题' },
  { id: 'rainbow-flower', type: 'sticker', name: '彩虹小花', art: 'rainbow-flower', description: '一点点认识，开成了一朵花。', metric: 'learned', target: 20, rule: '累计首次标记认识 20 个不同项目' },
  { id: 'moon-bookmark', type: 'sticker', name: '月亮书签', art: 'book', description: '书签记得每一次认真学习的你。', metric: 'days', target: 3, rule: '累计 3 天完成有效练习，不要求连续' },
  { id: 'star-tent', type: 'sticker', name: '星光帐篷', art: 'tent', description: '给爱探索的自己，搭一个小营地。', metric: 'days', target: 7, rule: '累计 7 天完成有效练习，不要求连续' },
  { id: 'thoughtful', type: 'badge', name: '认真思考家', art: 'medal', description: '每一道题，都是思考留下的足迹。', metric: 'solved', target: 25, rule: '累计答对 25 道不同的题' },
  { id: 'try-again', type: 'badge', name: '勇敢再试家', art: 'medal', description: '把“还不会”，变成“再试试”。', metric: 'reviewed', target: 5, rule: '在错题本中首次独立改正 5 道不同错题' },
  { id: 'explorer', type: 'badge', name: '好奇探索家', art: 'compass', description: '用不同的方法，发现学习的乐趣。', metric: 'modes', target: 3, rule: '在 3 种不同玩法中完成有效练习' },
  { id: 'steady-grower', type: 'badge', name: '慢慢成长家', art: 'medal', description: '不用赶路，自己的节奏就很好。', metric: 'days', target: 7, rule: '累计 7 天完成有效练习，不要求连续' },
  { id: 'garden-sprout', type: 'decoration', name: '窗边小树苗', art: 'potted-sapling', description: '给你的成长花园添一抹绿色。', metric: 'stars', target: 10, rule: '累计获得 10 颗星星' },
  { id: 'garden-flower', type: 'decoration', name: '晴天花盆', art: 'sunny-pot', description: '让花园开出一朵属于你的花。', metric: 'stars', target: 30, rule: '累计获得 30 颗星星' },
  { id: 'garden-pinwheel', type: 'decoration', name: '彩色小风车', art: 'pinwheel', description: '让好奇心，像风车一样转起来。', metric: 'stars', target: 60, rule: '累计获得 60 颗星星' },
  { id: 'garden-house', type: 'decoration', name: '小兔阅读屋', art: 'house', description: '一座装满新知识和好故事的小屋。', metric: 'stars', target: 100, rule: '累计获得 100 颗星星' },
  { id: 'garden-grass', type: 'decoration', name: '草方块', art: 'world-grass', motion: 'grass-sway', description: '方块草地长出了嫩芽。', metric: 'stars', target: 20, rule: '累计获得 20 颗星星' },
  { id: 'garden-chest', type: 'decoration', name: '铜箱', art: 'world-chest', motion: 'chest-open', description: '打开箱盖，收藏学习中的发现。', metric: 'stars', target: 40, rule: '累计获得 40 颗星星' },
  ...[
    [50, '思考小能手'], [75, '解题小探险家'], [100, '百题小达人'], [150, '知识小航海家'],
    [200, '双百小能手'], [250, '智慧小探索家'], [300, '思考小领航员'],
  ].map(([target, name]) => ({ id: `solved-${target}`, type: 'badge', name, art: `thinking-${target}`, metric: 'solved', target, rule: `累计答对 ${target} 道不同的题。`, description: '每一道认真想过的题，都是前进的脚印。' })),
  ...[
    [1, '出发小脚印', 'footprints'], [3, '知识小背包', 'backpack'], [6, '探索小地图', 'map'],
  ].map(([target, name, art]) => ({ id: `sections-${target}`, type: 'sticker', name, art, metric: 'sections', target, rule: `${target === 1 ? '首次完成一个小节' : `累计完成 ${target} 个不同小节`}。`, description: '一步一步，走出属于你的学习小路。' })),
  ...[
    ['chinese', '故事小书签', 'bookmark'], ['math', '数字小火箭', 'rocket'], ['english', '字母小精灵', 'fairy'],
  ].map(([subject, name, art]) => ({ id: `first-topic-${subject}`, type: 'sticker', name, art, subject, metric: `topics-${subject}`, target: 1, rule: `获得首枚${topicNames[subject]}徽章。`, description: '一个新主题，一份值得珍藏的发现。' })),
  ...badgeTopics.map(topic => ({
    id: `topic-${topic.id}`, type: 'badge', name: `${topic.name}小能手`, art: `topic-${topic.subject}`,
    topicId: topic.id, subject: topic.subject, icon: topic.icon, metric: 'topic', target: 1,
    rule: `完成“${topic.name}”${phonicsRewardModules.includes(topic) ? '模块' : '主题'}的全部小节。`,
    description: '把一点一滴的练习，连成一份完整的收获。',
  })),
  ...rewardStages.flatMap(stage => [
    ['bronze', '铜牌', 1], ['silver', '银牌', 2], ['gold', '金牌', 3],
  ].map(([tier, label, portion]) => ({
    id: `stage-${stage.id}-${tier}`, type: 'medal', name: `${stage.name}${label}`, art: `medal-${tier}`,
    stageId: stage.id, tier, portion, metric: 'stage',
    rule: `完成${stage.label}${portion === 3 ? '全部小节' : `至少${portion === 1 ? '三分之一' : '三分之二'}的小节`}。`,
    description: `${stage.name}这一站，你又向前走了一大步！`, help: 'stage',
  }))),
  ...[
    ['chinese', 3, '书香小书架', 'bookshelf'], ['math', 2, '数字积木塔', 'blocks'], ['english', 2, '字母小路牌', 'signpost'],
  ].map(([subject, target, name, art]) => ({
    id: `garden-topics-${subject}`, type: 'decoration', name, art, metric: `topics-${subject}`, target,
    rule: `获得 ${target} 枚不同的${topicNames[subject]}徽章。`,
    description: '让学习的收获，在花园里留下小小的纪念。',
  })),
  { id: 'garden-golden-flower', type: 'decoration', name: '金色向日葵', art: 'sunflower', metric: 'gold', target: 1, rule: '获得首枚阶段金牌。', description: '向着阳光，记住这一刻的成长。' },
  { id: 'garden-three-colors', type: 'decoration', name: '三色花圃', art: 'flowerbed', metric: 'subjects', target: 3, help: 'three-subjects', rule: '语文、数学、英语各获得至少 1 枚主题或模块徽章。', description: '三种好奇心，开成三种颜色的花。' },
  ...seriesRewards,
];

export const rewardTypes = ['sticker', 'badge', 'medal', 'decoration'];
export const rewardDisplaySlots = [...rewardTypes, ...Object.keys(rewardSeries)];
export const rewardDisplaySlot = reward => reward.series || reward.type;
const starRewards = rewardCatalog.filter(reward => reward.metric === 'stars').sort((left, right) => left.target - right.target);

export function emptyRewards() {
  return { version: 2, events: [], unlocks: {}, mastery: {}, pending: [], unlockDetails: {},
    totals: { stars: 0, learned: 0, solved: 0, reviewed: 0, days: 0, modes: 0 },
    counters: {}, confirmed: [], claims: [], claimNotice: false, weaponSteps: 0, modes: [],
    equipped: Object.fromEntries(rewardDisplaySlots.map(slot => [slot, null])) };
}

export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function rewardStats(rewards) {
  return rewards.totals;
}

const currentWeaponSteps = rewards => rewards.weaponSteps < weaponQuestionsPerReward ? rewards.weaponSteps : 0;

export function rewardProgress(rewards, reward, progress = curriculumProgress(rewards), stats = rewardStats(rewards)) {
  if (reward.series === 'weapons') return { value: currentWeaponSteps(rewards), target: weaponQuestionsPerReward };
  if (reward.series) return { value: 0, target: 1 };
  if (rewards.counters && reward.metric !== 'stars' && !isCourseReward(reward)) return { value: rewards.counters[reward.id] ?? 0, target: reward.target };
  return measureReward(rewards, reward, progress, stats);
}

function measureReward(rewards, reward, progress, stats) {
  if (reward.metric === 'sections') return { value: progress.completed, target: reward.target };
  if (reward.metric === 'topic') {
    const topic = badgeTopics.find(item => item.id === reward.topicId);
    return { value: topic.sections.filter(section => progress.sections.get(section.id).complete).length, target: topic.sections.length };
  }
  if (reward.metric === 'stage') {
    const sections = rewardStages.find(stage => stage.id === reward.stageId).topics.flatMap(topic => topic.sections);
    return { value: sections.filter(section => progress.sections.get(section.id).complete).length, target: Math.ceil(sections.length * reward.portion / 3) };
  }
  const topicCount = subject => badgeTopics.filter(topic => topic.subject === subject && rewards.unlocks[`topic-${topic.id}`]).length;
  if (reward.metric.startsWith('topics-')) return { value: topicCount(reward.metric.slice(7)), target: reward.target };
  if (reward.metric === 'gold') return { value: rewardCatalog.filter(item => item.tier === 'gold' && rewards.unlocks[item.id]).length, target: 1 };
  if (reward.metric === 'subjects') return { value: ['chinese', 'math', 'english'].filter(subject => topicCount(subject) > 0).length, target: 3 };
  return { value: stats[reward.metric] || 0, target: reward.target };
}

export const detailDays = 90;
const detailCutoff = time => time - detailDays * 24 * 60 * 60 * 1000;
const isRecentDetail = (entry, cutoff) => Number.isFinite(entry.time) && entry.time > cutoff;
const isCourseReward = reward => ['topic', 'stage'].includes(reward.metric);
const counterRewards = () => rewardCatalog.filter(reward => !reward.series && reward.metric !== 'stars' && !isCourseReward(reward));
const isAchieved = condition => condition.target > 0 && condition.value >= condition.target;

function unlockReward(rewards, reward, time, notify = true) {
  rewards.unlocks[reward.id] = time;
  rewards.unlockDetails[reward.id] = { retroactive: false };
  if (notify) rewards.pending.push(reward.id);
  return reward.id;
}

function measureCounters(rewards, progress) {
  const stats = rewardStats(rewards);
  return Object.fromEntries(counterRewards().map(reward => [reward.id, measureReward(rewards, reward, progress, stats).value]));
}

function advanceCounters(rewards, before, progress) {
  const after = measureCounters(rewards, progress);
  for (const reward of counterRewards()) {
    const change = after[reward.id] - (before[reward.id] ?? after[reward.id]);
    if (change > 0 && !rewards.unlocks[reward.id]) rewards.counters[reward.id] = Math.min(reward.target, (rewards.counters[reward.id] || 0) + change);
  }
}

export function refreshRewards(rewards, time = Date.now(), progress = curriculumProgress(rewards), courses = true) {
  const unlocked = [];
  const before = measureCounters(rewards, progress);
  for (const reward of rewardCatalog.filter(isCourseReward)) {
    if (courses && !rewards.unlocks[reward.id] && !rewards.claims.includes(reward.id) && isAchieved(rewardProgress(rewards, reward, progress))) {
      unlocked.push(unlockReward(rewards, reward, time));
    }
  }
  advanceCounters(rewards, before, progress);
  for (const reward of counterRewards()) {
    if (!rewards.unlocks[reward.id] && isAchieved(rewardProgress(rewards, reward, progress))) unlocked.push(unlockReward(rewards, reward, time));
  }
  return unlocked;
}

export function claimReward(rewards, id, time = Date.now()) {
  const reward = rewardCatalog.find(item => item.id === id);
  if (!reward || !rewards.claims.includes(id) || rewards.unlocks[id]) return false;
  const progress = curriculumProgress(rewards);
  const before = measureCounters(rewards, progress);
  rewards.claims = rewards.claims.filter(claim => claim !== id);
  if (!rewards.claims.length) rewards.claimNotice = false;
  unlockReward(rewards, reward, time, false);
  advanceCounters(rewards, before, progress);
  refreshRewards(rewards, time, progress, false);
  return true;
}

export function pruneFarmSpending(farm, time = Date.now()) {
  if (!farm?.spending) return farm;
  const cutoff = detailCutoff(time);
  const spending = farm.spending.filter(entry => isRecentDetail(entry, cutoff));
  return spending.length === farm.spending.length ? farm : { ...farm, spending };
}

export function pruneRewardDetails(state, time = Date.now()) {
  const cutoff = detailCutoff(time);
  const recent = entry => isRecentDetail(entry, cutoff);
  const activeOrRecent = round => (!round.finished && !Number.isFinite(round.finishedAt)) || recent({ time: round.finishedAt });
  if (state.farm) state.farm = pruneFarmSpending(state.farm, time);
  state.rewards.events = state.rewards.events.filter(recent);
  state.history = state.history.filter(recent);
  state.phonics.history = state.phonics.history.filter(recent);
  for (const sessions of [state.sessions, state.phonics.sessions]) {
    for (const [key, round] of Object.entries(sessions)) if (!activeOrRecent(round)) delete sessions[key];
  }
  for (const topic of [state.hanzi, ...Object.values(state.topics)].filter(Boolean)) {
    for (const [key, round] of Object.entries(topic.rounds || {})) if (!activeOrRecent(round)) delete topic.rounds[key];
    if (topic.round && !activeOrRecent(topic.round)) {
      topic.round = null;
      if (topic.view === 'quiz') topic.view = 'learn';
    }
  }
}

export function initializeRewards(state, date = new Date()) {
  if (!state.rewards) state.rewards = emptyRewards();
  const rewards = state.rewards;
  pruneRewardDetails(state, date.getTime());
  const progress = curriculumProgress(rewards);
  const newlyClaimable = rewardCatalog.filter(reward => (isCourseReward(reward) || reward.metric === 'stars') && !rewards.unlocks[reward.id] &&
    !rewards.claims.includes(reward.id) && isAchieved(rewardProgress(rewards, reward, progress)));
  if (newlyClaimable.length) {
    rewards.claims.push(...newlyClaimable.map(reward => reward.id));
    rewards.claimNotice = true;
  }
  rewards.pending = [...new Set(rewards.pending)].filter(id => rewardCatalog.some(reward => reward.id === id) && rewards.unlocks[id]);
  for (const [slot, id] of Object.entries(rewards.equipped)) {
    if (!rewardCatalog.some(reward => reward.id === id && rewardDisplaySlot(reward) === slot && rewards.unlocks[id])) rewards.equipped[slot] = null;
  }
  return rewards;
}

export function grantFarmTestStars(state, date = new Date()) {
  const { rewards } = state;
  const stars = 100;
  const time = date.getTime();
  rewards.totals.stars += stars;
  rewards.events.push({
    id: `farm-test:${time}:${rewards.totals.stars}`, kind: 'farm-test',
    label: '农场测试领取', time, day: localDay(date), stars,
  });
  initializeRewards(state, date);
  return stars;
}

export function recordMastery(rewards, topicId, questions, responses, time = Date.now(), sectionId = null) {
  const topic = rewardTopics.find(item => item.id === topicId);
  if (!topic || !Array.isArray(questions) || !Array.isArray(responses) || !questions.length || questions.length !== responses.length || responses.some(response => !response)) return [];
  const passed = [];
  for (const section of topic.sections.filter(item => !sectionId || item.id === sectionId)) {
    const entries = questions.map((question, index) => ({ id: question.id, response: responses[index] })).filter(entry => section.questionIds.includes(entry.id));
    const required = Math.min(5, section.questionIds.length);
    if (!required || entries.length < required || new Set(entries.map(entry => entry.id)).size !== entries.length) continue;
    const correctIds = entries.filter(entry => entry.response.correct && !entry.response.skipped).map(entry => entry.id);
    if (correctIds.length < Math.ceil(entries.length * 0.8)) continue;
    rewards.mastery[section.id] = { version: 1, time, questionIds: entries.map(entry => entry.id), correctIds };
    passed.push(section.id);
  }
  return passed;
}

const eventTotals = { learn: 'learned', solve: 'solved', review: 'reviewed', daily: 'days', mode: 'modes' };
const nextSeriesReward = (rewards, series) => rewardCatalog.find(reward => reward.series === series && !rewards.unlocks[reward.id]);

function dailySeriesRewards(rewards, series, day, ready) {
  const items = rewardCatalog.filter(reward => reward.series === series);
  const alreadyGranted = items.filter(reward => {
    const time = rewards.unlocks[reward.id];
    return Number.isFinite(time) && localDay(new Date(time)) === day;
  }).length;
  const count = Math.min(ready, Math.max(0, dailySeriesRewardLimit - alreadyGranted));
  return items.filter(reward => !rewards.unlocks[reward.id]).slice(0, count);
}

export function nextStarGoal(rewards) {
  const stars = rewardStats(rewards).stars;
  const reward = starRewards.find(item => item.target > stars && !rewards.unlocks[item.id] && !rewards.claims.includes(item.id));
  return reward ? { reward, target: reward.target } : null;
}

export function mergeRewardResults(...results) {
  const rewards = results.filter(Boolean);
  return {
    stars: rewards.reduce((total, result) => total + result.stars, 0),
    unlocked: rewards.flatMap(result => result.unlocked),
    reasons: rewards.flatMap(result => result.reasons),
  };
}

export function grantSequentialPractice(state, round, history, mode = history.topicId) {
  state.history.push(history);
  return grantRewards(state, {
    type: 'round', topicId: history.topicId, mode, name: history.name, total: history.total,
    questions: round.questions, responses: round.responses, answered: history.total - history.skipped,
  }, new Date(history.time));
}

export function grantRewards(state, action, date = new Date()) {
  const rewards = state.rewards;
  const time = date.getTime();
  pruneRewardDetails(state, time);
  const day = localDay(date);
  if (action.type === 'answer' && action.correct === false) {
    const label = action.question.display || action.question.prompt || action.question.id;
    const kind = action.skipped ? 'skip' : 'answer';
    rewards.events.push({ id: `${kind}:${action.question.id}`, kind, label, time, day, stars: 0 });
    return { stars: 0, unlocked: [], reasons: [] };
  }
  const beforeProgress = curriculumProgress(rewards);
  const before = measureCounters(rewards, beforeProgress);
  const previousStars = rewards.totals.stars;
  const candidates = [];
  let passed = [];
  if (action.type === 'recognize') {
    if (!rewards.confirmed.includes(action.item.id)) rewards.confirmed.push(action.item.id);
    candidates.push({ id: `learn:${action.item.id}`, kind: 'learn', stars: 1, label: `认识学习项目：${action.item.text}` });
  }
  if (action.type === 'answer') {
    const label = action.question.display || action.question.prompt || action.question.id;
    candidates.push({ id: `solve:${action.question.id}`, kind: 'solve', stars: 1, label: `答对：${label}` });
    if (action.reviewed) candidates.push({ id: `review:${action.question.id}`, kind: 'review', stars: 2, label: `独立改正错题：${label}` });
  }
  if (action.type === 'round') {
    if (action.questions && action.responses) passed = recordMastery(rewards, action.topicId, action.questions, action.responses, time, action.sectionId);
    const qualifies = action.total >= effectivePracticeAnswers && action.answered >= effectivePracticeAnswers;
    if (qualifies) {
      candidates.push({ id: `daily:${day}`, kind: 'daily', stars: 3, label: `今日完成有效练习：${action.name}` });
      candidates.push({ id: `mode:${action.mode}`, kind: 'mode', stars: 0, label: `探索了新玩法：${action.name}` });
    }
  }
  const earned = [];
  for (const event of candidates) {
    const mode = event.kind === 'mode';
    const duplicate = mode ? rewards.modes.includes(action.mode) : rewards.events.some(existing => existing.id === event.id && existing.time <= time);
    const entry = { ...event, time, day, stars: duplicate ? 0 : event.stars };
    rewards.events.push(entry);
    if (duplicate) continue;
    if (mode) rewards.modes.push(action.mode);
    rewards.totals[eventTotals[event.kind]]++;
    rewards.totals.stars += event.stars;
    earned.push(entry);
  }
  const progress = curriculumProgress(rewards);
  advanceCounters(rewards, before, progress);
  const unlocked = refreshRewards(rewards, time, progress);
  let qualifiedSections = 0;
  for (const id of passed) {
    const eventId = `section:${id}:${day}`;
    if (rewards.events.some(event => event.id === eventId)) continue;
    rewards.events.push({ id: eventId, kind: 'section', time, day, stars: 0, label: '小节达标' });
    qualifiedSections++;
  }
  if (qualifiedSections) {
    for (const reward of dailySeriesRewards(rewards, 'animals', day, qualifiedSections)) {
      unlocked.push(unlockReward(rewards, reward, time));
    }
  }
  if (earned.some(event => event.kind === 'daily')) {
    const reward = nextSeriesReward(rewards, 'monsters');
    if (reward) unlocked.push(unlockReward(rewards, reward, time));
  }
  if (earned.some(event => event.kind === 'solve')) {
    const [reward] = dailySeriesRewards(rewards, 'weapons', day, 1);
    if (reward) {
      rewards.weaponSteps = currentWeaponSteps(rewards) + 1;
      if (rewards.weaponSteps === weaponQuestionsPerReward) {
        unlocked.push(unlockReward(rewards, reward, time));
        rewards.weaponSteps = 0;
      }
    }
  }
  for (const reward of starRewards) {
    if (previousStars < reward.target && reward.target <= rewards.totals.stars &&
      !rewards.unlocks[reward.id] && !rewards.claims.includes(reward.id)) {
      unlocked.push(unlockReward(rewards, reward, time));
    }
  }
  return { stars: rewards.totals.stars - previousStars, unlocked, reasons: earned.filter(event => event.stars > 0).map(event => event.label) };
}

export function equipReward(rewards, id) {
  const reward = rewardCatalog.find(item => item.id === id);
  if (!reward || !rewards.unlocks[id]) return false;
  const slot = rewardDisplaySlot(reward);
  rewards.equipped[slot] = rewards.equipped[slot] === id ? null : id;
  return true;
}

export function normalizeNickname(value) {
  const name = String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
  if (!name || [...name].length > 12) return null;
  return name;
}
