import { defaultState } from './engine.js';
import { dataVersion, encodeLearningData } from './learning-data-codec.js';
import { initializeRewards, pruneRewardDetails } from './rewards.js';
import { loadLocalLearningData, serializeLocalLearningData, storageKeyForVersion } from './storage-migrations.js';

export const appStorageKey = storageKeyForVersion(dataVersion);
export { clearMigrationSource } from './storage-migrations.js';

export function saveState(storage, state) {
  if (!state.rewards) initializeRewards(state);
  pruneRewardDetails(state);
  writeLearningData(storage, encodeLearningData(state));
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
