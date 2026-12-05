import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultState } from '../src/engine.js';
import { detailDays, initializeRewards } from '../src/rewards.js';
import { appStorageKey, loadState, saveFarmAction, saveState } from '../src/storage.js';
import { createBackup, parseBackup, restoreBackup } from '../src/backup.js';
import { applyFarmAction } from '../src/farm/farm.js';

const adopt = id => ({ type: 'adopt', id });
const care = (id, stage) => ({ type: 'care', id, stage });
const frog = 'black-spotted-frog';

test('首次领养和每次照料都扣可用星，跨阶段的旧操作不重复扣星', () => {
  assert.equal(applyFarmAction(null, 0, adopt(frog)).error, '还差 2 颗成长星。');
  assert.equal(applyFarmAction(null, 0, adopt('lotus')).error, '还差 3 颗成长星。');
  const adopted = applyFarmAction(null, 2, adopt(frog));
  let { farm } = adopted;
  assert.equal(adopted.starChange, -2);
  assert.equal(farm.spent, 2);
  assert.ok(applyFarmAction(farm, 2, care(frog, 'tadpole')).error);
  assert.ok(applyFarmAction(farm, 3, adopt('mallard')).error);
  assert.ok(applyFarmAction(farm, 9, adopt(frog)).error);
  ({ farm } = applyFarmAction(farm, 5, adopt('lotus')));
  assert.equal(farm.spent, 5);
  for (let index = 1; index <= 6; index++) {
    const result = applyFarmAction(farm, 11, care(frog, 'tadpole'));
    assert.equal(Boolean(result.transition), index === 6);
    assert.equal(result.starChange, -1);
    assert.equal(result.farm.spent, index + 5);
    farm = result.farm;
  }
  assert.deepEqual(farm.adopted[frog], { stage: 'young-frog', progress: 0 });
  assert.ok(applyFarmAction(farm, 30, care(frog, 'tadpole')).error);
  assert.ok(applyFarmAction(farm, 30, care(frog, 'young-frog')).error);
  assert.equal(applyFarmAction(farm, 15, adopt('mallard')).farm.spent, 15);
});

test('本机农场延续旧档星数，保存失败保留记录，旧页面保存和备份保留新进度', () => {
  const state = defaultState();
  initializeRewards(state);
  const stored = new Map();
  const storage = {
    getItem: key => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value),
  };
  saveState(storage, state);
  const stale = loadState(storage).state;
  state.rewards.totals.stars = 5;
  saveState(storage, state);
  assert.equal(loadState(storage).state.farm, null);
  saveFarmAction(storage, state, adopt('lotus'));
  saveFarmAction(storage, state, care('lotus', 'lotus-leaves'));
  const before = stored.get(appStorageKey);
  assert.throws(() => saveFarmAction({ ...storage, setItem() { throw new Error('storage unavailable'); } }, state, care('lotus', 'lotus-leaves')));
  assert.equal(stored.get(appStorageKey), before);
  stale.nickname = '星星';
  saveState(storage, stale, { preserveFarm: true });
  const restored = loadState(storage).state;
  assert.equal(restored.nickname, '星星');
  assert.equal(restored.rewards.totals.stars, 5);
  assert.equal(restored.farm.spent, 4);
  assert.deepEqual(restored.farm.adopted, { lotus: { stage: 'lotus-leaves', progress: 1 } });
  assert.deepEqual(restored.farm.spending.map(({ time, ...entry }) => entry), [
    { type: 'adopt', speciesId: 'lotus', stars: 3 },
    { type: 'care', speciesId: 'lotus', stars: 1 },
  ]);
  const backup = parseBackup(createBackup(restored));
  saveState(storage, defaultState());
  assert.equal(loadState(storage).state.farm, null);
  restoreBackup(storage, backup);
  assert.deepEqual(loadState(storage).state.farm, restored.farm);

  const olderBackup = structuredClone(backup);
  olderBackup.data.profile.farm.spending[0].time -= (detailDays + 1) * 86_400_000;
  restoreBackup(storage, olderBackup);
  const recentFarm = { ...restored.farm, spending: restored.farm.spending.slice(1) };
  assert.deepEqual(loadState(storage).state.farm, recentFarm);
  assert.deepEqual(JSON.parse(stored.get(appStorageKey)).profile.farm, recentFarm);

  const invalidBackup = structuredClone(backup);
  invalidBackup.data.profile.farm.spending[0].stars = 5;
  assert.throws(() => restoreBackup(storage, invalidBackup));
  assert.deepEqual(loadState(storage).state.farm, recentFarm);

  delete backup.data.profile.farm.spending;
  backup.data.profile.farm.spent = 1;
  restoreBackup(storage, backup);
  const legacy = loadState(storage).state;
  assert.deepEqual(legacy.farm, { spent: 1, adopted: restored.farm.adopted });
  const reset = { type: 'reset', id: 'pond' };
  const beforeReset = stored.get(appStorageKey);
  assert.throws(() => saveFarmAction({ ...storage, setItem() { throw new Error('storage unavailable'); } }, legacy, reset));
  assert.equal(stored.get(appStorageKey), beforeReset);
  assert.ok(saveFarmAction(storage, legacy, { ...reset, id: 'unknown' }).error);
  assert.equal(stored.get(appStorageKey), beforeReset);
  assert.deepEqual(saveFarmAction(storage, legacy, reset).farm, { spent: 1, adopted: {} });
  saveState(storage, legacy, { preserveFarm: true });
  assert.deepEqual(loadState(storage).state.farm, { spent: 1, adopted: {} });
  assert.ok(saveFarmAction(storage, legacy, reset).error);
  const adoptedAgain = saveFarmAction(storage, legacy, adopt('lotus')).farm;
  assert.equal(adoptedAgain.spent, 4);
  assert.deepEqual(adoptedAgain.adopted, { lotus: { stage: 'lotus-leaves', progress: 0 } });
  assert.deepEqual(adoptedAgain.spending.map(({ time, ...entry }) => entry),
    [{ type: 'adopt', speciesId: 'lotus', stars: 3 }]);
});
