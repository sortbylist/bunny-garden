import { dataVersion, decodeCurrentLearningData, encodeLearningData, encodeVersionTwoLearningData, invalidData, isRecord, readLearningDocument, readRewardFields } from './learning-data-codec.js';
import { defaultState } from './engine.js';
import { curriculumProgress, phonicsRewardModules, rewardStages, rewardTopics } from './reward-curriculum.js';
import { emptyRewards, pruneRewardDetails, rewardCatalog } from './rewards.js';

const versionOneSlots = ['sticker', 'badge', 'medal', 'decoration'];
const versionOneTargets = {
  learned: { 'hello-bunny': 1, 'little-sprout': 6, 'rainbow-flower': 20 },
  solved: { 'curious-glass': 1, 'paper-plane': 10, thoughtful: 25,
    ...Object.fromEntries([50, 75, 100, 150, 200, 250, 300].map(target => [`solved-${target}`, target])) },
  reviewed: { 'brave-mushroom': 1, 'try-again': 5 },
  days: { 'moon-bookmark': 3, 'star-tent': 7, 'steady-grower': 7 },
  modes: { explorer: 3 },
  sections: { 'sections-1': 1, 'sections-3': 3, 'sections-6': 6 },
  chinese: { 'first-topic-chinese': 1, 'garden-topics-chinese': 3 },
  math: { 'first-topic-math': 1, 'garden-topics-math': 2 },
  english: { 'first-topic-english': 1, 'garden-topics-english': 2 },
  gold: { 'garden-golden-flower': 1 },
  subjects: { 'garden-three-colors': 3 },
};

function readVersionOneRewards(rewards) {
  readRewardFields(rewards, 1, [], versionOneSlots);
  return rewards;
}

function migrateVersionOneRewards(state) {
  const old = state.rewards;
  const eventIds = kind => old.events.filter(event => event.kind === kind).map(event => event.id.slice(kind.length + 1));
  const count = kind => old.events.filter(event => event.kind === kind).length;
  const confirmed = [...new Set([
    ...eventIds('learn'),
    ...Object.values(state.topics).flatMap(topic => topic.known),
    ...state.hanzi.known.map(id => `hanzi:${id}`),
    ...state.phonics.known.map(id => `english:${id}`),
  ])];
  const totals = {
    stars: old.events.reduce((sum, event) => sum + event.stars, 0),
    learned: count('learn'), solved: count('solve'), reviewed: count('review'), days: count('daily'), modes: count('mode'),
  };
  const badges = [...rewardTopics.filter(topic => !topic.phonics), ...phonicsRewardModules];
  const [chinese, math, english] = ['chinese', 'math', 'english'].map(subject =>
    badges.filter(topic => topic.subject === subject && old.unlocks[`topic-${topic.id}`]).length);
  const values = {
    ...totals, chinese, math, english,
    sections: curriculumProgress({ ...old, confirmed }).completed,
    gold: rewardStages.filter(stage => old.unlocks[`stage-${stage.id}-gold`]).length,
    subjects: [chinese, math, english].filter(Boolean).length,
  };
  const counters = Object.fromEntries(Object.entries(versionOneTargets).flatMap(([metric, targets]) =>
    Object.entries(targets).map(([id, target]) => [id, Math.min(target, values[metric])])));
  const events = old.events.filter(event => Number.isFinite(event.time)).map(event => ({
    ...event, day: typeof event.day === 'string' && event.day ? event.day : new Date(event.time).toISOString().slice(0, 10),
  }));
  return { ...old, version: 2, totals, counters, confirmed, events, modes: [...new Set(eventIds('mode'))],
    claims: [], claimNotice: false, weaponSteps: 0 };
}

function recoverFinishedTimes(state) {
  const withFinishedTime = (round, time) =>
    round?.finished && Number.isFinite(time) ? { ...round, finishedAt: time } : round;
  for (const [key, round] of Object.entries(state.phonics.sessions)) {
    state.phonics.sessions[key] = withFinishedTime(round, state.phonics.history.find(entry => entry.id === round.id)?.time);
  }
  for (const [topicId, topic] of [...Object.entries(state.topics), ['hanzi-structure', state.hanzi]]) {
    const latest = state.history.findLast(entry => entry.topicId === topicId);
    if (topic.round?.scope === (latest?.category || 'all')) {
      const updated = withFinishedTime(topic.round, latest?.time);
      for (const [key, round] of Object.entries(topic.rounds || {})) {
        if (round === topic.round) topic.rounds[key] = updated;
      }
      topic.round = updated;
    }
  }
  const lastPinyin = state.history.findLast(entry => !entry.topicId);
  const mode = state.mode === 'tones' && state.tonePractice ? 'tonequiz' : state.mode;
  const roundKey = `${mode}:${state.group}:${state.wordScope}:${state.confusion}:${state.length}`;
  if (Object.hasOwn(state.sessions, roundKey)) {
    state.sessions[roundKey] = withFinishedTime(state.sessions[roundKey], lastPinyin?.time);
  }
}

function migrateVersionOne(data) {
  const state = readLearningDocument(data, 1, readVersionOneRewards);
  state.rewards = migrateVersionOneRewards(state);
  recoverFinishedTimes(state);
  return encodeVersionTwoLearningData(state);
}

const migrations = new Map([[1, migrateVersionOne]]);
export const supportsDataVersion = version => version === dataVersion || migrations.has(version);

function restoreDisplaySlots(equipped) {
  const slots = { ...emptyRewards().equipped, ...equipped };
  if (!Object.hasOwn(equipped, 'animals') &&
      rewardCatalog.some(reward => reward.series === 'animals' && reward.id === slots.decoration)) {
    slots.animals = slots.decoration;
    slots.decoration = null;
  }
  return slots;
}

export function decodeLearningData(data, time = Date.now()) {
  if (!supportsDataVersion(data?.version)) invalidData();
  const state = decodeCurrentLearningData(migrateLearningDocument(data, dataVersion, migrations));
  state.rewards.equipped = restoreDisplaySlots(state.rewards.equipped);
  pruneRewardDetails(state, time);
  return state;
}

export function migrateLearningDocument(data, targetVersion, steps) {
  while (data.version < targetVersion) {
    const version = data.version;
    const migrate = steps.get(version);
    if (!migrate) invalidData();
    data = migrate(data);
    if (data.version !== version + 1) invalidData();
  }
  if (data.version !== targetVersion) invalidData();
  return data;
}

export const storageKeyForVersion = version => `bunny-garden-v${version}`;
const migrationMarker = version => `${storageKeyForVersion(version)}-migrated`;

export function serializeLocalLearningData(data) {
  return JSON.stringify({ ...data, legacyRecoveryComplete: true });
}

function parseLocalLearningData(raw) {
  const parsed = JSON.parse(raw);
  if (!isRecord(parsed)) invalidData();
  const { legacyRecoveryComplete, ...data } = parsed;
  if (legacyRecoveryComplete !== undefined && legacyRecoveryComplete !== true) invalidData();
  return { data, legacyRecoveryComplete };
}

export function readMigrationSource(storage, targetVersion) {
  for (let version = targetVersion - 1; version >= 1; version--) {
    const raw = storage.getItem(storageKeyForVersion(version));
    if (raw === null) continue;
    if (storage.getItem(migrationMarker(version))) return null;
    const { data } = parseLocalLearningData(raw);
    if (data.version !== version) invalidData();
    return data;
  }
  return null;
}

function initialBrowsingOnly(state) {
  const initial = defaultState();
  const initialKey = [initial.mode, initial.group, initial.wordScope, initial.confusion, initial.length].join(':');
  const { [initialKey]: browsing, ...sessions } = state.sessions;
  if (browsing && browsing.index !== 0) return false;
  const canonical = value => JSON.stringify(value, (_, entry) =>
    isRecord(entry) ? Object.fromEntries(Object.entries(entry).sort(([left], [right]) => left.localeCompare(right))) : entry);
  return canonical(encodeLearningData({ ...state, seen: [], sessions })) === canonical(encodeLearningData(initial));
}

function recoverExistingState(current, legacy) {
  if (initialBrowsingOnly(current)) {
    return { ...legacy, seen: [...new Set([...legacy.seen, ...current.seen])] };
  }
  const old = legacy.rewards;
  const rewards = current.rewards;
  const highest = (previous, existing) => {
    const merged = { ...existing };
    for (const [key, value] of Object.entries(previous)) merged[key] = Math.max(value, merged[key] ?? 0);
    return merged;
  };
  const recovered = new Set(Object.keys(old.unlocks).filter(id => !Object.hasOwn(rewards.unlocks, id)));
  const claims = rewards.claims.filter(id => !recovered.has(id));
  const eventKey = event => JSON.stringify([event.kind, event.id, event.time]);
  const currentEvents = new Set(rewards.events.map(eventKey));
  const events = [...old.events.filter(event => !currentEvents.has(eventKey(event))), ...rewards.events]
    .sort((first, second) => first.time - second.time);
  const equipped = { ...rewards.equipped };
  for (const [slot, id] of Object.entries(old.equipped)) {
    if (equipped[slot] === null && recovered.has(id)) equipped[slot] = id;
  }
  return { ...current, rewards: {
    ...rewards, events, equipped, claims, claimNotice: rewards.claimNotice && claims.length > 0,
    unlocks: { ...old.unlocks, ...rewards.unlocks },
    unlockDetails: { ...old.unlockDetails, ...rewards.unlockDetails },
    totals: highest(old.totals, rewards.totals),
    counters: highest(old.counters, rewards.counters),
    confirmed: [...new Set([...old.confirmed, ...rewards.confirmed])],
    modes: [...new Set([...old.modes, ...rewards.modes])],
    mastery: { ...old.mastery, ...rewards.mastery },
  } };
}

function writeVerifiedMigration(storage, data) {
  const key = storageKeyForVersion(dataVersion);
  const serialized = serializeLocalLearningData(data);
  decodeCurrentLearningData(parseLocalLearningData(serialized).data);
  storage.setItem(key, serialized);
  if (storage.getItem(key) !== serialized) invalidData();
}

function markMigrationSource(storage, version) {
  try {
    storage.setItem(migrationMarker(version), '1');
  } catch {
    return;
  }
}

function repairEarlyVersionTwo(storage, data) {
  const incompleteUpgrade = data.profile?.rewards?.version === 1;
  const current = decodeLearningData(incompleteUpgrade ? { ...data, version: 1 } : data);
  let legacy;
  try {
    const previous = readMigrationSource(storage, 2);
    if (previous) legacy = decodeLearningData(previous);
  } catch (error) {
    if (incompleteUpgrade) throw error;
    return current;
  }
  if (legacy || incompleteUpgrade) {
    const state = legacy ? recoverExistingState(current, legacy) : current;
    writeVerifiedMigration(storage, encodeLearningData(state));
    if (legacy) markMigrationSource(storage, 1);
    return state;
  }
  try {
    if (storage.getItem(migrationMarker(1))) writeVerifiedMigration(storage, data);
  } catch {
    return current;
  }
  return current;
}

export function loadLocalLearningData(storage, raw) {
  if (raw !== null) {
    const { data, legacyRecoveryComplete } = parseLocalLearningData(raw);
    if (data.version !== dataVersion) invalidData();
    if (dataVersion === 2 && !legacyRecoveryComplete) return repairEarlyVersionTwo(storage, data);
    return decodeLearningData(data);
  }
  const previous = readMigrationSource(storage, dataVersion);
  if (!previous) return null;
  const state = decodeLearningData(previous);
  writeVerifiedMigration(storage, encodeLearningData(state));
  markMigrationSource(storage, previous.version);
  return state;
}

export function markImportedMigrationSources(storage) {
  for (const version of migrations.keys()) {
    const marker = migrationMarker(version);
    try {
      if (storage.getItem(marker) === null && storage.getItem(storageKeyForVersion(version)) !== null) {
        storage.setItem(marker, '1');
      }
    } catch {
      return;
    }
  }
}

export function clearMigrationSource(storage) {
  for (const version of migrations.keys()) {
    storage.removeItem(storageKeyForVersion(version));
    storage.removeItem(migrationMarker(version));
  }
}
