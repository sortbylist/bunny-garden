import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultState } from '../src/engine.js';
import { detailDays, initializeRewards } from '../src/rewards.js';
import { appStorageKey, loadState, saveFarmAction, saveState } from '../src/storage.js';
import { createBackup, parseBackup, restoreBackup } from '../src/backup.js';
import { applyFarmAction, farmCareAnimationLead, farmSpeciesById } from '../src/farm/farm.js';

const adopt = id => ({ type: 'adopt', id });
const care = (id, stage) => ({ type: 'care', id, stage });
const frog = 'black-spotted-frog';

test('首版新增物种按形态门槛成长，自动羽化不会扣星或重复发放', () => {
  const routes = [
    ['sunflower', ['sunflower-seedling', 'sunflower-bud', 'sunflower-bloom', 'sunflower-seeds'], [2, 1, 2], 6],
    ['peanut', ['peanut-seedling', 'peanut-bloom', 'peanut-peg', 'peanut-pods'], [2, 2, 2], 13],
    ['cicada', ['cicada-nymph', 'cicada-adult'], [3], 8],
    ['lime-swallowtail', ['swallowtail-caterpillar', 'swallowtail-chrysalis'], [4], 10],
  ];
  const now = Date.UTC(2026, 11, 6);
  for (const [id, stages, thresholds, cost] of routes) {
    const adoption = applyFarmAction(null, cost, adopt(id), now);
    let { farm } = adoption;
    assert.equal(farm.adopted[id].stage, stages[0]);
    for (const [index, threshold] of thresholds.entries()) {
      for (let count = 1; count <= threshold; count++) {
        const result = applyFarmAction(farm, cost, { ...care(id, stages[index]), animate: true }, now);
        assert.equal(Boolean(result.transition), count === threshold);
        assert.equal(result.starChange, -1);
        farm = result.farm;
      }
      assert.equal(farm.adopted[id].stage, stages[index + 1]);
    }
    assert.equal(farm.spent, cost);
    assert.ok(applyFarmAction(farm, cost + 1, care(id, stages.at(-1)), now).error);
    if (id !== 'lime-swallowtail') continue;
    const [, chrysalis, adult] = farmSpeciesById.get(id).stages;
    const readyAt = now + farmCareAnimationLead + chrysalis.growthDuration + adult.automaticAfter;
    const advance = { type: 'advance', id, readyAt };
    assert.equal(farm.adopted[id].readyAt, readyAt);
    assert.ok(applyFarmAction(farm, cost, advance, readyAt - 1).error);
    assert.ok(applyFarmAction(farm, cost, { ...advance, readyAt: readyAt - 1 }, readyAt).error);
    const emerged = applyFarmAction(farm, cost, advance, readyAt);
    assert.equal(emerged.transition.from, chrysalis);
    assert.equal(emerged.transition.to, adult);
    assert.deepEqual(emerged.farm.adopted[id], { stage: adult.id, progress: 0 });
    assert.equal(emerged.farm.spending, farm.spending);
    assert.equal(emerged.farm.spent, cost);
    assert.ok(applyFarmAction(emerged.farm, cost, advance, readyAt).error);
  }
});

test('未结束的蛹期随存档和备份恢复，拒绝缺少或错用完成时间的存档', () => {
  const stored = new Map();
  const storage = { getItem: key => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) };
  const state = defaultState();
  initializeRewards(state);
  state.rewards.totals.stars = 10;
  const id = 'lime-swallowtail';
  saveFarmAction(storage, state, adopt(id));
  for (let count = 0; count < 4; count++) saveFarmAction(storage, state, care(id, 'swallowtail-caterpillar'));
  const pending = loadState(storage).state;
  assert.equal(pending.farm.adopted[id].stage, 'swallowtail-chrysalis');
  assert.ok(pending.farm.adopted[id].readyAt > Date.now());
  const backup = parseBackup(createBackup(pending));
  saveState(storage, defaultState());
  restoreBackup(storage, backup);
  assert.deepEqual(loadState(storage).state.farm, pending.farm);
  const brokenBackup = structuredClone(backup);
  delete brokenBackup.data.profile.farm.adopted[id].readyAt;
  assert.throws(() => restoreBackup(storage, brokenBackup));
  brokenBackup.data.profile.farm.adopted[id] = { stage: 'swallowtail-adult', progress: 0, readyAt: Date.now() };
  assert.throws(() => restoreBackup(storage, brokenBackup));
  assert.deepEqual(loadState(storage).state.farm, pending.farm);
});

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
