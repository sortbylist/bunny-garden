import { defaultState } from './engine.js';
import { dataVersion, encodeLearningData, readFarm } from './learning-data-codec.js';
import { initializeRewards, pruneFarmSpending, pruneRewardDetails } from './rewards.js';
import { loadLocalLearningData, serializeLocalLearningData, storageKeyForVersion } from './storage-migrations.js';
import { applyFarmAction } from './farm/farm.js';

export const appStorageKey = storageKeyForVersion(dataVersion);
export { clearMigrationSource } from './storage-migrations.js';

export function saveState(storage, state, { preserveFarm = false } = {}) {
  if (!state.rewards) initializeRewards(state);
  pruneRewardDetails(state);
  const { farm, stars } = preserveFarm ? readFarmAccount(storage, state) : stateFarmAccount(state);
  const rewards = { ...state.rewards, totals: { ...state.rewards.totals, stars } };
  writeLearningData(storage, encodeLearningData({ ...state, farm, rewards }));
  state.farm = farm;
  state.rewards.totals.stars = stars;
}

function stateFarmAccount(state) {
  const stars = state.rewards.totals.stars;
  return { stars, farm: state.farm ? pruneFarmSpending(readFarm(state.farm, stars)) : null };
}

export function readFarmAccount(storage, state) {
  const raw = storage.getItem(appStorageKey);
  if (raw === null) return stateFarmAccount(state);
  const profile = JSON.parse(raw).profile;
  const savedStars = profile.rewards.totals.stars;
  const farm = Object.hasOwn(profile, 'farm') ? pruneFarmSpending(readFarm(profile.farm, savedStars)) : null;
  const stars = Math.max(state.rewards.totals.stars, farm ? savedStars : 0);
  return { stars, farm };
}

export function saveFarmAction(storage, state, action) {
  const raw = storage.getItem(appStorageKey);
  const stored = raw === null ? null : JSON.parse(raw);
  const data = stored ?? encodeLearningData(state);
  const stars = data.profile.rewards.totals.stars;
  const current = Object.hasOwn(data.profile, 'farm') ? readFarm(data.profile.farm, stars) : null;
  const time = Date.now();
  const result = applyFarmAction(pruneFarmSpending(current, time), stars, action, time);
  if (!result.error) {
    data.profile.farm = result.farm;
    writeLearningData(storage, data);
  }
  return { ...result, farm: result.farm ?? current, stars };
}

export function writeLearningData(storage, data) {
  storage.setItem(appStorageKey, serializeLocalLearningData(data));
}

export function loadState(storage) {
  try {
    const raw = storage.getItem(appStorageKey);
    return { state: loadLocalLearningData(storage, raw) || defaultState(), available: true };
  } catch {
    return { state: defaultState(), available: false };
  }
}
