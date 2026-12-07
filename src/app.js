import './style.css';
import './personal.css';
import './learning-ui.css';
import { observeReadingRows } from './reading-layout.js';
import { basics, groups, modes, playModes, subjects, featureGroups, vocabulary, marked, confusionSets, toneExamples, neutralToneExamples } from './data.js';
import { shuffle, studyPool, learningGroups, nextStudyGroup, visitQuestion, createRound, recordAnswer, roundStats, skipUnanswered, selectMatch, defaultState } from './engine.js';
import { icon, bunny } from './icons.js';
import { playAudio, preloadAudio, stopAudio, onAudioStatus, chime, hasAudio } from './audio.js';
import { createPoetryAudio } from './poetry-audio.js';
import { initializeRewards, grantRewards, grantSequentialPractice, mergeRewardResults, grantFarmTestStars, rewardStats, rewardCatalog, rewardProgress, equipReward, rewardDisplaySlot, normalizeNickname, claimReward, nextStarGoal, pruneRewardDetails } from './rewards.js';
import { effectivePracticeRule, pairsPerMatchQuestion, rewardSeries } from './reward-series.js';
import { rewardArt, rewardStamp } from './reward-art.js';
import { rewardStages, curriculumProgress } from './reward-curriculum.js';
import { rewardHelp } from './reward-help.js';
import { createRewardCelebration } from './reward-celebration.js';
import { rewardViewer, mountRewardViewer, mountRewardHover, rewardMotionArt } from './reward-viewer.js';
import { normalizeHanziState, startHanziRound, answerHanzi, settleHanziRound } from './hanzi-engine.js';
import { hanziLessons } from './hanzi-data.js';
import { libraryTitles, libraryItem, libraryItems, duePhonicsItems, reviewBatchSize, renderLibrary } from './review-library.js';
import { favoriteKey, favoriteQuestionRef } from './content-favorites.js';
import { renderHanzi, handleHanziAction, hanziLearningCard, hanziQuizCard } from './hanzi.js';
import { chineseTopics } from './chinese-topics.js';
import { mathTopics } from './math-topics.js';
import { englishTopics } from './english-topics.js';
import { createEnglishAudio } from './english-learning.js';
import { topicDefaults, startTopicRound, updateTopicActivity, answerTopic, settleTopicRound } from './chinese-engine.js';
import { renderTopic, handleTopicAction, topicLearningCard, topicQuizCard, dictionaryEntryCard, topicClassName } from './chinese.js';
import { readingText } from './chinese-reading.js';
import { createPhonicsView, syncPhonicsSpellingControls } from './phonics.js';
import { createPhonicsRound, answerPhonics, editPhonicsDraft } from './phonics-engine.js';
import { createNavigation, renderCoursePicker, renderCurriculum } from './navigation.js';
import { favoriteButton, learningBook, learningCardList, learningPosition, learningTokenClass, roundSettings, practiceLearningLink, practiceNext, practiceQuestionMap, practiceResult, practiceReveal, focusLearningActivity, sectionPracticeButton } from './learning-ui.js';
import { createBookTabs } from './book-tabs.js';
import { completeSequentialPractice, nextSequentialQuestion, markPracticeCompleted, practiceLengths, practiceResults, rememberPracticeAnswer, selectPractice } from './chinese-practice.js';
import './ui-theme.css';
import './book-tabs.css';
import { backupFilename, createBackup, parseBackup, restoreBackup, maxBackupBytes } from './backup.js';
import { loadState, saveState, clearMigrationSource, readFarmAccount, saveFarmAction } from './storage.js';
import { availableFarmStars, farmCareLabel, farmSpeciesById } from './farm/farm.js';
import { createFarmView, farmDebugEnabled } from './farm/farm-view.js';
import { pinyinPracticeCategory } from './learning-data.js';
import { publicAsset } from './public-asset.js';
import { pinyinBlendAudio, pinyinCardAudio, pinyinOptionAudio, pinyinQuestionAudio } from './pinyin-audio-data.js';
import { pinyinCardContent } from './pinyin-card.js';

const bunnyImage = publicAsset('/bunny.svg');
const starDeltaDuration = 1800;
const app = document.querySelector('#app');
const bookTabs = createBookTabs(app);
const dialog = document.querySelector('#dialog');
const loaded = loadState({ getItem: key => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) });
let state = loaded.state;
const learningTopics = [...chineseTopics, ...mathTopics, ...englishTopics];
const topicById = id => learningTopics.find(topic => topic.id === id);
const activeTopic = () => topicById(state.features[state.subject]);
const isPhonics = () => state.subject === 'english' && state.features.english === 'phonics';
let storageAvailable = loaded.available;
let storageReadFailed = !loaded.available;
let mobileMenu = false;
let toastTimer;
let starDelta = 0;
let starDeltaStarted;
let starDeltaTimer;
let pinyinAudioStatus = 'idle';
let pendingBackup = null;
let backupReadRequest = 0;
let backupCommitted = false;
let dialogReturnFocus;
let settingsScrollBeforeReset = 0;
let continuousToken = 0;
const pageFromHash = () => {
  const id = location.hash.slice(4);
  return location.hash.startsWith('#my-') && Object.hasOwn(libraryTitles, id) ? id : null;
};
const defaultLibraryFilters = () => ({ subject: 'all', feature: 'all', section: 'all', type: 'all' });
let libraryPage = pageFromHash();
let farmPage = location.hash === '#farm';
let farmReturnFocus;
let libraryFilters = defaultLibraryFilters();
let libraryDetail = null;
let pinyinLearningMode = 'sequence';
const studyModes = ['sequence', 'random', 'favorites'];
let rewardFilter = 'all';
let worldFilter = 'animals';
let highlightedRewardId = '';
let rewardHelpReturn = null;
let rewardHelpHistory = [];
let activeRewardHelp = null;
let rewardDetailReturn = null;
let disposeRewardViewer = () => {};
let disposeCollectionMotion = () => {};
let disposeRewardHelp = () => {};
let disposeReadingRows = () => {};
initializeRewards(state);
state.nickname = normalizeNickname(state.nickname) || '小小探索家';
const allItems = [...basics, ...vocabulary];
const pinyinItemsById = new Map(allItems.map(item => [item.id, item]));
const wordScopes = [
  { id: 'all', name: '全部', short: '单字和词语一起练习', color: 'pink' },
  { id: 'characters', name: '常见单字', short: '一个字一个字认一认', color: 'mint' },
  { id: 'words', name: '双字词语', short: '把字连成生活中的词语', color: 'yellow' },
];
const availableWordScopes = () => ['hanzi', 'pinyin', 'match', 'challenge'].includes(state.mode) ? wordScopes : [];
if (!subjects.some(subject => subject.id === state.subject)) state.subject = 'chinese';
if (!modes.some(mode => mode.id === state.mode)) state.mode = 'sequence';
if (state.group !== 'all' && !groups.some(group => group.id === state.group)) state.group = 'all';
if (state.confusion !== 'all' && !confusionSets[state.confusion]) state.confusion = 'retroflex';
const englishAudio = createEnglishAudio();
const phonics = createPhonicsView({
  state: state.phonics, persist, cardFavorite, slowPlayback: () => state.settings.slow,
  bookPage: lessonId => state.bookPages[`phonics/${lessonId}`],
  renderNavigation: options => renderCurriculum(navigation, options),
  redraw: render, notify: toast, renderGarden: progressCard, redrawPreview: () => {
    if (libraryDetail?.items[libraryDetail.index]?.feature === 'phonics') refreshLibraryDetail();
  },
  haltOtherAudio: () => { continuousToken++; stopAudio(); },
  rewardAction: (...actions) => celebrateReward(mergeRewardResults(...actions.map(action => grantRewards(state, action, action.time === undefined ? undefined : new Date(action.time))))),
});

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const button = (action, label, symbol, className = '', attributes = '') => `<button type="button" class="${className}" data-action="${action}" ${attributes}>${symbol ? icon(symbol) : ''}${label}</button>`;
const starDeltaLabel = '<span class="star-delta" data-star-delta role="status"></span>';
const farmView = createFarmView({
  button, escape, account: farmAccount, commit: commitFarmAction,
  motionEnabled: () => state.settings.animations, dialog, openDialog, closeDialog,
});
const currentMode = () => modes.find(mode => mode.id === state.mode);
const groupName = id => groups.find(group => group.id === id)?.name || '全部拼音';
const key = (length = state.mode === 'match' ? state.matchLength : state.length) => state.mode === 'match'
  ? `match:all:${state.wordScope}:all:${length}`
  : `${state.mode === 'tones' && state.tonePractice ? 'tonequiz' : state.mode}:${state.group}:${state.wordScope}:${state.confusion}:${length}`;
const navigation = createNavigation((action, id) => {
  if (action === 'mode') { changeMode(id); return; }
  state.features[state.subject] = id;
  halt();
  state.settings.continuous = false;
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
});

function persist() {
  if (backupCommitted || storageReadFailed) return false;
  try { saveState(localStorage, state, { preserveFarm: true }); return true; }
  catch {
    if (storageAvailable) toast('暂时无法保存进度，你仍然可以继续练习。');
    storageAvailable = false;
    return false;
  }
}

function farmAccount() {
  try { return readFarmAccount(localStorage, state); }
  catch { return { farm: state.farm, stars: state.rewards.totals.stars }; }
}

function commitFarmAction(action) {
  if (!backupCommitted && !storageReadFailed) {
    try {
      const result = saveFarmAction(localStorage, state, action);
      state.farm = result.farm;
      state.rewards.totals.stars = Math.max(state.rewards.totals.stars, result.stars);
      if (result.starChange) showStarChange(result.starChange);
      else refreshStarFeedback();
      return result;
    } catch {
      storageAvailable = false;
    }
  }
  return { error: '暂时无法保存农场进度，请稍后再试。' };
}

function refreshStarFeedback(restart = false) {
  const balance = availableFarmStars(state.rewards.totals.stars, state.farm);
  const change = starDelta > 0 ? `+${starDelta}` : starDelta < 0 ? String(starDelta) : '';
  for (const counter of document.querySelectorAll('[data-star-balance]')) counter.textContent = balance;
  for (const label of document.querySelectorAll('[data-star-delta]')) {
    if (!restart && label.textContent === change) continue;
    label.textContent = change;
    for (const animation of label.getAnimations()) animation.cancel();
    if (change && state.settings.animations && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const animation = label.animate([
        { opacity: 1, transform: 'translateY(0)', offset: 0 },
        { opacity: 1, transform: 'translateY(0)', offset: .62 },
        { opacity: 0, transform: 'translateY(-12px)' },
      ], { duration: starDeltaDuration, easing: 'ease-out', fill: 'both' });
      animation.currentTime = performance.now() - starDeltaStarted;
    }
  }
}

function showStarChange(change) {
  if (!change) return;
  starDelta = change;
  starDeltaStarted = performance.now();
  clearTimeout(starDeltaTimer);
  refreshStarFeedback(true);
  starDeltaTimer = setTimeout(() => {
    starDelta = 0;
    refreshStarFeedback();
  }, starDeltaDuration);
}

const celebrations = createRewardCelebration({
  getState: () => state, persist, mainDialog: dialog,
  pauseWhen: () => farmPage,
  myTarget: () => app.querySelector('.my-menu-toggle'),
  playSound: () => chime(state.settings.effects),
  viewNotice: viewRewardNotice,
  viewClaims: viewClaimNotice,
});

function toast(message, duration = 3500) {
  const element = document.querySelector('#toast');
  clearTimeout(toastTimer);
  element.textContent = message;
  element.classList.add('visible');
  if (duration) toastTimer = setTimeout(() => element.classList.remove('visible'), duration);
}

const preparingPinyin = '正在准备读音…';

function updatePinyinAudioStatus(root) {
  const loading = pinyinAudioStatus === 'loading';
  root.querySelectorAll('.primary-audio').forEach(element => {
    element.classList.toggle('playing', pinyinAudioStatus === 'playing');
    element.setAttribute('aria-busy', String(loading));
  });
  const note = root.querySelector('[data-pinyin-audio-note]');
  if (note) note.textContent = loading ? preparingPinyin : note.dataset.pinyinAudioNote;
  return Boolean(note);
}

const poetryAudio = createPoetryAudio((status, message) => {
  const controls = document.querySelector('.ct-poem-audio');
  if (!controls) return;
  const busy = status === 'loading' || status === 'playing';
  controls.setAttribute('aria-busy', String(status === 'loading'));
  controls.querySelector('[data-action="ct-poem-stop"]').disabled = !busy;
  const label = document.querySelector('.ct-poem-audio-status');
  if (label) label.textContent = message || (status === 'loading' ? '正在准备朗读……' : status === 'playing' ? '正在朗读，可以跟着轻声读。' : '普通话合成语音，点击后播放。');
});

function halt() { continuousToken++; stopAudio(); phonics.stop(); poetryAudio.stop(); englishAudio.stop(); }

function matchQuestionId(pairs) {
  return `match-group:${[...pairs].sort().join(',')}`;
}

function matchQuestions(firstPairs = null) {
  const words = vocabulary.filter(item => state.wordScope === 'characters' ? item.sounds.length === 1 : state.wordScope === 'words' ? item.sounds.length > 1 : true);
  const unique = words.filter((item, index) => words.findIndex(other => other.pinyin === item.pinyin) === index);
  const pool = [];
  const lastStart = unique.length - pairsPerMatchQuestion;
  for (let index = 0; lastStart >= 0 && index < unique.length; index += pairsPerMatchQuestion) {
    const start = Math.min(index, lastStart);
    const pairs = unique.slice(start, start + pairsPerMatchQuestion).map(item => item.id);
    if (!firstPairs || !pairs.some(id => firstPairs.includes(id))) pool.push({ id: matchQuestionId(pairs), pairs });
  }
  const groups = selectPractice(pool, [], state.matchLength - Number(Boolean(firstPairs)), state.practiceCorrect, shuffle);
  return firstPairs ? [{ pairs: firstPairs }, ...groups] : groups;
}

function openMatchQuestion(value, index) {
  if (value.index === index) return;
  const previous = value.groups[value.index];
  if (previous) {
    const { right, matched, left, attempts, wrong } = value;
    previous.view = { right, matched, left, attempts, wrong };
  }
  const group = value.groups[index];
  const { pairs, errors } = group;
  const view = group.view || { right: shuffle(pairs), matched: errors ? [...pairs] : [], left: null, attempts: 0, wrong: errors ? [...errors] : [] };
  delete group.view;
  Object.assign(value, { index, pairs, ...view });
}

function createMatchRound() {
  const value = { groups: matchQuestions(), finished: false, resultSeed: Math.random() };
  openMatchQuestion(value, 0);
  return value;
}

function session() {
  const sessionKey = key();
  let value = state.sessions[sessionKey];
  if (studyModes.includes(state.mode)) {
    const pool = studyPool(state.mode, state.group, state.favorites);
    const validIds = new Set(pool.map(item => item.id));
    if (!value || !Array.isArray(value.ids)) value = { ids: (state.mode === 'random' ? shuffle(pool) : pool).map(item => item.id), index: 0 };
    value.ids = value.ids.filter(id => validIds.has(id));
    for (const item of pool) if (!value.ids.includes(item.id)) value.ids.push(item.id);
    if (!Number.isInteger(value.index) || value.index < 0 || value.index >= value.ids.length) value.index = 0;
  } else if (state.mode === 'match') {
    if (!value && state.matchLength === 5) {
      const legacyKey = Object.keys(state.sessions).find(id => {
        const [mode, , wordScope, confusion] = id.split(':');
        return mode === 'match' && wordScope === state.wordScope && confusion !== 'all';
      });
      if (legacyKey) value = structuredClone(state.sessions[legacyKey]);
    }
    if (!value || !Array.isArray(value.pairs)) value = createMatchRound();
    else if (!value.groups && !value.finished) {
      if (value.pairs.length === pairsPerMatchQuestion) {
        value.groups = matchQuestions(value.pairs);
        value.index = 0;
      } else {
        value.groups = matchQuestions();
        openMatchQuestion(value, 0);
      }
    }
  } else if (state.mode !== 'tones' || state.tonePractice) {
    if (!value || !Array.isArray(value.questions) || !Array.isArray(value.responses) || (state.mode === 'mistakes' && !value.questions.length && state.mistakes.length)) value = createRound(state.mode === 'tones' ? 'tonequiz' : state.mode, state, state.length);
    if (!Number.isInteger(value.index) || value.index < 0 || value.index >= value.questions.length) value.index = 0;
  } else value = {};
  state.sessions[sessionKey] = value;
  return value;
}

function currentItem() {
  const value = session();
  return allItems.find(item => item.id === value.ids?.[value.index]);
}

function settleResumedPractice(topic, isHanzi) {
  if (farmPage || libraryPage) return null;
  if (topic || isHanzi) {
    const progress = isHanzi ? state.hanzi : state.topics[topic.id];
    if (progress.view !== 'quiz' || !progress.round) return null;
    const history = isHanzi ? settleHanziRound(progress.round) : settleTopicRound(topic, progress.round);
    return history && grantSequentialPractice(state, progress.round, history);
  }
  if (isPhonics()) {
    const action = phonics.settleCurrentPractice();
    return action && grantRewards(state, action, new Date(action.time));
  }
  const round = state.sessions[key()];
  if (state.subject === 'chinese' && !studyModes.includes(state.mode) && state.mode !== 'match' && round?.questions) {
    return settlePinyinPractice(round);
  }
  return null;
}

function render() {
  if (backupCommitted) return;
  const previousBook = bookTabs.capture();
  const expandedReviewGroups = new Set(Array.from(app.querySelectorAll('.review-mistake-group > details[open]'), group => group.parentElement.dataset.feature));
  disposeReadingRows();
  poetryAudio.stop();
  englishAudio.stop();
  navigation.capture();
  state.hanzi ||= normalizeHanziState(null);
  for (const topic of learningTopics) state.topics[topic.id] ||= topicDefaults(topic);
  for (const subject of subjects) {
    if (!subject.features.some(feature => feature.id === state.features[subject.id])) state.features[subject.id] = subject.features[0]?.id;
  }
  const focused = document.activeElement;
  const focusedAction = focused?.closest('#app') ? focused.dataset.action : null;
  const focusedNavigation = focused?.closest('.learning-navigation')?.dataset.navigation;
  const focusData = focusedAction ? { action: focusedAction, id: focused.dataset.id, value: focused.dataset.value, index: focused.dataset.index } : null;
  const subject = subjects.find(item => item.id === state.subject);
  const isHanzi = state.subject === 'chinese' && state.features.chinese === 'hanzi-structure';
  const topic = activeTopic();
  const topicState = topic && state.topics[topic.id];
  settleResumedPractice(topic, isHanzi);
  const claimDot = rewardClaimDot(state.rewards.claims.length);
  document.title = `${farmPage ? '我的农场' : libraryTitles[libraryPage] || (topic ? topic.name : isHanzi ? '汉字笔画与结构' : subject.name === '语文' ? currentMode().name + ' · 拼音学习' : subject.name)} · 小兔学习乐园`;
  app.className = `${state.collapsed ? 'sidebar-collapsed' : ''} ${mobileMenu ? 'mobile-open' : ''}`;
  app.classList.toggle('no-reward-motion', !state.settings.animations);
  app.classList.toggle('farm-active', farmPage);
  const farmPosition = farmPage ? farmView.position() : 0;
  app.innerHTML = `
    <a class="skip-link" href="#main-content">跳到学习内容</a>
    ${mobileMenu ? '<button class="drawer-backdrop" data-action="mobile-menu" aria-label="关闭学科导航"></button>' : ''}
    <aside class="sidebar" aria-label="学科导航">
      <div class="brand"><img src="${bunnyImage}" alt="" width="43" height="43"><div class="brand-text"><strong>小兔学习乐园</strong><span>每天进步一点点</span></div></div>
      ${button('collapse', '<span class="nav-label">收起侧栏</span>', 'panel', 'collapse-button', `aria-label="${state.collapsed ? '展开' : '收起'}侧栏" aria-expanded="${!state.collapsed}"`)}
      <div class="nav-caption">我的学习天地</div>
      <nav class="subjects">${subjects.map(item => `<button class="subject ${item.color} ${state.subject === item.id ? 'active' : ''}" data-action="subject" data-id="${item.id}" aria-label="${item.name}" ${state.subject === item.id ? 'aria-current="page"' : ''}><span class="subject-icon">${icon(item.icon)}</span><span class="subject-name">${item.name}<small>${item.english}</small></span>${icon('chevron', 'nav-arrow')}</button>`).join('')}</nav>
      <div class="sidebar-note">${icon('sprout')}<strong>小小的坚持，<br>大大的成长。</strong><span>跟着小兔，快乐学习</span><i class="note-flower">✿</i></div>
      <div class="sidebar-bottom">${button('settings', '<span class="nav-label">学习设置</span>', 'settings', 'nav-bottom', 'title="学习设置"')}${button('about', '<span class="nav-label">关于学习乐园</span>', 'info', 'nav-bottom', 'title="关于学习乐园"')}<span class="local-note">${icon('leaf')} 学习记录保存在本机</span></div>
    </aside>
    <div class="workspace">
      <header class="topbar">
        ${button('mobile-menu', '', 'menu', 'icon-button mobile-toggle', 'aria-label="切换学科导航"')}
        <div class="breadcrumb">${farmPage ? `${button('farm-exit', '学习乐园', '', 'farm-crumb')}${icon('chevron')}${button('farm-map', '农场', '', 'farm-crumb', 'aria-label="农场地图"')}` : `学习乐园 ${icon('chevron')} <span>${libraryPage ? '我的' : subject.name}</span>`}</div>
        <div class="topbar-right"><div class="star-counter-wrap">${starDeltaLabel}<span class="sr-only" id="star-balance-label">可用成长星</span><button class="star-counter" data-action="reward-rules" aria-labelledby="star-balance-label star-balance-count">${icon('star')}<b id="star-balance-count" data-star-balance></b></button></div><details class="my-menu"><summary class="my-menu-toggle" aria-label="打开我的菜单${claimDot ? '，有奖品待领取' : ''}"><img src="${bunnyImage}" alt="" width="38" height="38"><span>${escape(state.nickname)}<small><span>我的${claimDot}</span>${icon('down')}</small></span></summary><div class="my-menu-content"><strong>你好，${escape(state.nickname)}</strong>${button('profile', '我的成长空间', 'sprout')}${personalButtons()}${button('reward-collection', `奖励收藏册${claimDot}`, 'star')}${button('farm-open', '我的农场', 'leaf')}${button('menu-settings', '学习设置', 'settings')}</div></details></div>
      </header>
      ${farmPage || libraryPage ? '' : navigation.render({ id: `features-${subject.id}`, label: `${subject.name}主题`, groupLabel: `${subject.name}阶段`, groups: featureGroups(subject), selected: state.features[subject.id], memories: state.navigationSelections, action: 'feature', className: 'feature-navigation' })}
      <main id="main-content" tabindex="-1">${farmPage ? '' : libraryPage ? renderLibrary(libraryPage, libraryFilters, state, learningTopics, topicById, expandedReviewGroups) : topic ? renderTopic(topic, { ...topicState, cardFavorite, heard: englishAudio.heard(topicState.round), showPinyin: topicState.showPinyin && state.settings.showPinyin }, progressCard(), navigation) : isHanzi ? renderHanzi({ ...state.hanzi, cardFavorite, showPinyin: state.settings.showPinyin }, progressCard(), navigation) : state.subject === 'chinese' ? learningPage() : state.subject === 'english' ? phonics.render() : comingSoon(subject)}</main>
      ${farmPage ? '' : `<footer>用一点好奇心，收获一点新知识。${icon('heart')}<span>小兔陪你慢慢学</span></footer>`}
    </div>`;
  if (farmPage) farmView.mount(app.querySelector('#main-content'), farmPosition);
  disposeReadingRows = observeReadingRows(app);
  const selectedCard = app.querySelector('.learning-lesson-list [aria-current="true"]');
  if (selectedCard) {
    const list = selectedCard.parentElement;
    if (list.scrollHeight > list.clientHeight) {
      list.scrollTop = selectedCard.offsetTop - (list.clientHeight - selectedCard.offsetHeight) / 2;
    }
  }
  if (focusData && !dialog.open) {
    const candidates = [...app.querySelectorAll('[data-action]')];
    const replacement = candidates.find(element => element.dataset.action === focusData.action && element.dataset.id === focusData.id && element.dataset.value === focusData.value && element.dataset.index === focusData.index && !element.disabled && element.getClientRects().length);
    if (replacement) replacement.focus({ preventScroll: true });
    else if (focusedNavigation) app.querySelector(`[data-navigation="${focusedNavigation}"] ${focusData.action === 'nav-group' ? '.nav-group-picker' : '.nav-catalog-picker'} summary`)?.focus({ preventScroll: true });
    else (app.querySelector('[data-action="ct-advance"]') || app.querySelector('[data-action="ct-answer"]:not(:disabled)') || app.querySelector('[data-action="ct-learn"], [data-action="hz-advance"], [data-action="hz-stroke-previous"]:not(:disabled), [data-action="next-question"]:not(:disabled)'))?.focus({ preventScroll: true });
  }
  navigation.bind();
  bookTabs.bind(previousBook);
  if (!dialog.open) {
    updatePinyinAudioStatus(app);
    const item = app.querySelector('[data-pinyin-audio-note]') && currentItem();
    void preloadAudio(item ? pinyinCardAudio(item) : null);
  }
  persist();
  refreshStarFeedback();
  celebrations.resume();
}

function learningPage() {
  const mode = currentMode();
  const value = session();
  const studying = studyModes.includes(state.mode);
  const item = studying ? allItems.find(entry => entry.id === value.ids[value.index]) : null;
  if (studying) {
    if (item && !state.seen.includes(item.id)) state.seen.push(item.id);
  }
  const learningTones = state.mode === 'tones' && !state.tonePractice;
  const paired = state.mode === 'tones' || state.mode === 'section-practice' || studying && state.mode !== 'favorites';
  const book = learningBook({
    action: 'pinyin-page',
    category: pinyinCategory(),
    page: studying || learningTones ? 'learn' : 'practice',
    paired,
    content: studying ? studyCard(value, item)
      + (state.mode === 'favorites' && value.ids.length ? `<div class="controls">${button('shuffle-favorites', '打乱顺序复习', 'shuffle', 'text-button')}</div>` : '')
      + learningCardList('jump', value.ids.map(id => pinyinItemsById.get(id)), { index: value.index, known: state.known, byIndex: true })
      : learningTones ? tonesCard() : state.mode === 'match' ? matchCard(value) : quizCard(value),
  });
  return `<section class="page-heading"><div><div class="eyebrow"><span></span>语文的第一站 · PINYIN GARDEN</div><h1>和拼音交个朋友吧<span class="heading-flower">✿</span></h1><p>听一听，读一读。每认识一个拼音，都是小小的进步！</p></div><div class="heading-sticker">${icon('sprout')}<span>今天也要<br><b>快乐生长</b></span></div></section>
    ${modePicker()}
    <div class="learning-layout"><div class="learning-main" role="region" aria-label="${mode.name}">
      ${book}
      ${value?.questions || state.mode === 'match' ? roundSettings('pinyin', state.mode === 'match' ? state.matchLength : state.length, [5, 10, 20], previousPinyinLength()) : ''}
    </div><aside class="learning-aside">${progressCard()}${mapCard()}<div class="help-note">${icon('headphones')}<div><strong>小耳朵，准备好了吗？</strong><p>点击 ${icon('sound')} 就能听读音<br>听完以后，也试着读一读吧。</p></div></aside></div>`;
}

function previousPinyinLength() {
  const current = state.mode === 'match' ? state.matchLength : state.length;
  return [5, 10, 20].find(length => {
    const round = state.sessions[key(length)];
    return length !== current && round && !round.finished &&
      (round.groups ? round.attempts > 0 || round.left || round.groups.some(group => group.view?.attempts || group.view?.left || group.errors || group.skipped) : round.responses?.some(Boolean));
  });
}

function pinyinCategory() {
  return ['sequence', 'random', 'section-practice'].includes(state.mode) ? state.group : state.mode;
}

function modePicker() {
  const selected = pinyinCategory();
  const learning = [
    { id: 'all', name: '全部拼音', icon: 'book' },
    ...groups,
    modes.find(mode => mode.id === 'tones'),
  ];
  const category = learning.find(item => item.id === selected);
  return renderCurriculum(navigation, {
    id: 'pinyin-modes',
    selected,
    catalogName: '练习目录',
    leadingPicker: renderCoursePicker({
      name: category?.name || '拼音目录',
      active: Boolean(category),
      content: `<div class="nav-catalog-list">${learning.map(item => `<button type="button" class="nav-catalog-item" data-action="pinyin-category" data-id="${item.id}" ${item.id === selected ? 'aria-current="true"' : ''}>${icon(item.icon || 'book')}<span>${escape(item.name)}</span>${item.id === selected ? icon('check') : ''}</button>`).join('')}</div>`,
    }),
    practice: playModes.filter(mode => mode.group !== '认识拼音').map(mode => ({ ...mode, action: 'mode' })),
  });
}

function personalButtons() {
  const mistakes = state.mistakes.length + state.hanzi.mistakes.length + state.phonics.mistakes.length
    + learningTopics.reduce((total, topic) => total + state.topics[topic.id].mistakes.length, 0);
  const favorites = state.savedContent.length + state.favorites.length + state.phonics.favorites.length;
  return `${button('library-open', `错题本（${mistakes}）`, 'notebook', '', 'data-id="mistakes"')}${button('library-open', `我的收藏（${favorites}）`, 'heart', '', 'data-id="favorites"')}${button('library-open', '学习记录', 'book', '', 'data-id="records"')}`;
}

function equippedRewards({ inGarden = false } = {}) {
  return Object.entries(state.rewards.equipped).map(([type, id]) => {
    const reward = rewardCatalog.find(item => item.id === id);
    if (!reward) return '';
    const art = inGarden ? rewardMotionArt(reward, {}) : rewardArt(reward.art, '', reward.icon);
    return button('equipped-reward-preview', `${art}<span>${reward.name}</span>`, '', `equipped-item ${type}`, `data-id="${reward.id}" aria-label="查看${reward.name}动效"`);
  }).join('');
}

function cardFavorite(kind, id, question) {
  const ref = `${state.subject}/${state.features[state.subject]}/${kind}/${id}`;
  const saved = state.savedContent.some(value => favoriteKey(value) === ref);
  return favoriteButton('toggle-content-favorite', saved, favoriteQuestionRef(ref, question));
}

function setLibraryPage(page, feature = 'all', section = 'all') {
  halt();
  state.settings.continuous = false;
  if (dialog.open) closeDialog(false);
  if (farmPage || libraryPage !== page) history.pushState(null, '', page ? `#my-${page}` : `${location.pathname}${location.search}`);
  if (farmPage) {
    farmPage = false;
    farmView.dispose();
  }
  libraryPage = page;
  libraryFilters = { ...defaultLibraryFilters(), feature, section };
  render();
  app.querySelector('#main-content').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function favoriteList(item) {
  if (item.kind !== 'word') return [state, 'savedContent', item.ref];
  if (item.feature === 'phonics') return [state.phonics, 'favorites', item.word.id];
  return [state, 'favorites', item.word.id];
}

function isSaved(item) {
  const [owner, field, key] = favoriteList(item);
  return owner[field].some(value => favoriteKey(value) === favoriteKey(key));
}

function toggleSaved(item) {
  const [owner, field, key] = favoriteList(item);
  owner[field] = isSaved(item)
    ? owner[field].filter(value => favoriteKey(value) !== favoriteKey(key))
    : [...owner[field], favoriteQuestionRef(key, item.question)];
}

function currentLibraryItem() {
  return libraryDetail?.items[libraryDetail.index];
}

function prepareLibraryCard() {
  const item = currentLibraryItem();
  const question = item.question;
  libraryDetail.heard = false;
  if (question) {
    libraryDetail.round = item.feature === 'phonics' ? createPhonicsRound([question], 1)
      : { questions: [question], responses: [], index: 0, selected: null, revealed: false };
  } else if (item.pairs) {
    libraryDetail.match = { pairs: item.pairs, right: shuffle(item.pairs), matched: [], left: null, attempts: 0, wrong: [] };
  } else if (item.lesson) {
    const progress = item.topic ? state.topics[item.feature] : state.hanzi;
    libraryDetail.lesson = {
      view: 'learn', category: item.lesson.category, lessonId: item.lesson.id, strokeStep: 0,
      known: [], activities: structuredClone(progress.activities || {}),
    };
  }
}

function libraryCardBody(item, reviewFooter) {
  const detail = libraryDetail;
  const favorite = favoriteButton('library-toggle-favorite', isSaved(item));
  const options = {
    round: detail.round, preview: true, passive: item.type === 'practice' && !detail.practicing,
    showPinyin: state.settings.showPinyin, cardFavorite: () => favorite,
    favorite, heard: detail.heard, storyHint: detail.storyHint, storyResponse: detail.storyResponse,
    label: detail.review || '收藏练习',
    position: detail.review ? learningPosition(detail.index, detail.items.length, { practice: true }) : undefined,
    reviewProgress: detail.review ? { index: detail.index, total: detail.items.length, responses: detail.results } : undefined,
    reviewFooter,
  };
  if (item.feature === 'phonics') return `<div class="phonics-page">${phonics.previewCard(item, options)}</div>`;
  if (item.feature === 'hanzi-structure') {
    const card = item.question ? hanziQuizCard(options) : hanziLearningCard({ ...detail.lesson, ...options });
    return `<div class="hanzi-page">${card}</div>`;
  }
  if (item.topic) {
    options.showPinyin &&= state.topics[item.feature].showPinyin;
    options.heard = englishAudio.heard(detail.round);
    const card = item.entry ? dictionaryEntryCard(item.entry, text => readingText(text, options.showPinyin))
      : item.question ? topicQuizCard(item.topic, options) : topicLearningCard(item.topic, { ...detail.lesson, ...options });
    return `<div class="${topicClassName(item.topic)}">${card}</div>`;
  }
  if (item.word) return studyCard({ index: 0, ids: [item.word.id] }, item.word, favorite);
  if (item.kind === 'tones') return tonesCard(favorite);
  if (item.pairs) return matchCard(detail.match, options);
  return quizCard(detail.round, options);
}

function libraryDetailSource(item) {
  return `<p class="review-detail-source">${escape(item.source)} · ${item.type === 'practice' ? '练习题' : '学习卡'}</p>`;
}

function libraryDetailContent() {
  const item = currentLibraryItem();
  const detail = libraryDetail;
  if (detail.finished) return practiceResult({
    feature: item.feature, ids: detail.items.map(entry => entry.question.id), responses: detail.results, seed: detail.resultSeed,
    back: button('library-close-card', libraryPage ? `回到${libraryTitles[libraryPage]}` : '返回练习', '', 'text-button'),
    restart: { action: 'library-repeat-round' },
  });
  const question = item.question;
  const resolved = question && (item.feature === 'phonics' ? detail.round.views[question.id]?.resolved : detail.round.revealed);
  const hasAudioGate = question?.clip && !englishAudio.heard(detail.round)
    || item.feature === 'phonics' && question?.kind === 'listen' && !detail.heard;
  const start = !detail.review && item.type === 'practice' ? button('library-practice', detail.practicing ? '重新做这题' : '再做一次', 'pen', 'outline-button') : '';
  const course = item.type === 'learn' ? button('library-course', '去这一节', 'book', 'outline-button') : '';
  const reveal = question && !resolved ? practiceReveal(detail.practicing ? 'library-skip' : 'library-reveal', detail.practicing && hasAudioGate) : '';
  if (detail.review) {
    const next = practiceNext('library-next', { last: detail.index + 1 === detail.items.length, ready: resolved || detail.results[detail.index], finish: '完成复习' });
    return libraryCardBody(item, (extra = '') => `<div class="quiz-actions">${extra}${reveal}${next}</div>`);
  }
  const back = button('library-close-card', `返回${libraryTitles[libraryPage]}`, 'chevron', 'outline-button');
  return `${libraryCardBody(item)}<div class="review-detail-meta">${libraryDetailSource(item)}<div class="review-detail-actions">${back}${start}${course}${item.entry ? favoriteButton('library-toggle-favorite', isSaved(item)) : ''}${reveal}</div></div>`;
}

function refreshLibraryDetail() {
  const body = dialog.querySelector('.review-detail-body');
  if (!body || !libraryDetail) return;
  const focused = document.activeElement;
  const data = { ...focused?.dataset };
  libraryDetail.stopObserving?.();
  body.innerHTML = libraryDetailContent();
  updatePinyinAudioStatus(body);
  const word = body.querySelector('[data-pinyin-audio-note]') && currentLibraryItem()?.word;
  void preloadAudio(word ? pinyinCardAudio(word) : null);
  libraryDetail.stopObserving = observeReadingRows(body);
  const replacement = [...body.querySelectorAll('button:not(:disabled)')].find(element => element.dataset.action === data.action && element.dataset.id === data.id && element.dataset.value === data.value && element.dataset.index === data.index);
  if (body.contains(focused) || !focused?.isConnected) {
    (replacement || body.querySelector('[data-action="library-next"], [data-action="library-skip"]:not(:disabled), .answer-option:not(:disabled), [data-action="library-close-card"]') || dialog.querySelector('[data-action="close-dialog"]'))?.focus({ preventScroll: true });
  }
}

function openLibraryCard(items, trigger, review = libraryPage === 'mistakes' ? '错题复习' : '') {
  if (!items.length) return;
  libraryDetail?.stopObserving?.();
  libraryDetail = { items, index: 0, review, practicing: Boolean(review), results: [], trigger, scroll: window.scrollY, resultSeed: Math.random() };
  prepareLibraryCard();
  showLibraryDetail();
}

function showLibraryDetail() {
  const source = libraryDetail.review ? libraryDetailSource(currentLibraryItem()) : '';
  openDialog(libraryDetail.review || '收藏回看', '<div class="review-detail-body"></div>', 'review-card-dialog', source);
  refreshLibraryDetail();
}

function returnToLibrary(detail) {
  if (!detail) return;
  detail.stopObserving?.();
  libraryDetail = null;
  dialog.replaceChildren();
  halt();
  render();
  const trigger = [...app.querySelectorAll(`[data-action="${detail.trigger.action}"]`)]
    .find(element => element.dataset.ref === detail.trigger.ref && element.dataset.id === detail.trigger.id);
  const group = app.querySelector(`.review-mistake-group[data-feature="${CSS.escape(detail.items[0].feature)}"] summary`);
  (trigger || group || app.querySelector('#main-content')).focus({ preventScroll: true });
  window.scrollTo(0, detail.scroll);
}

function submitLibraryAnswer(answer, revealOnly = false) {
  const item = currentLibraryItem();
  const detail = libraryDetail;
  const round = detail.round;
  if (!item.question || (!revealOnly && !detail.practicing)) return;
  const tracking = Boolean(detail.review);
  let wasMistake;
  let result;
  if (item.feature === 'phonics') {
    if (item.question.kind === 'listen' && !detail.heard && !revealOnly) return;
    const progress = tracking ? state.phonics : { mistakes: [], reviews: {} };
    wasMistake = progress.mistakes.includes(item.question.id);
    result = answerPhonics(progress, round, answer, Date.now(), tracking);
  } else if (item.topic || item.feature === 'hanzi-structure') {
    if (item.question.clip && !englishAudio.heard(round) && !revealOnly) return;
    const progress = item.topic ? state.topics[item.feature] : state.hanzi;
    const practice = tracking ? { ...progress, view: 'quiz', round } : { view: 'quiz', round, mistakes: [] };
    round.scope = tracking ? 'review' : 'saved';
    result = item.topic ? answerTopic(practice, answer) : answerHanzi(practice, answer);
    if (tracking) {
      progress.mistakes = practice.mistakes;
      progress.practiceCorrect = practice.practiceCorrect;
      wasMistake = result?.reviewed;
    }
  } else {
    result = recordAnswer(round, answer);
    if (tracking) {
      wasMistake = state.mistakes.some(entry => entry.question.id === item.question.id);
      trackPinyinAnswer(result, true);
    }
  }
  if (!result) return;
  if (tracking) {
    if (result.first) detail.results[detail.index] = { correct: result.correct, skipped: result.skipped };
    const question = item.feature === 'phonics' ? { ...result.question, id: `english:${result.question.id}` } : result.question;
    const reward = grantRewards(state, { type: 'answer', question, correct: result.correct, skipped: result.skipped, reviewed: wasMistake && result.first });
    const reviewReward = settleLibraryReview(detail);
    if (result.correct || reviewReward) {
      render();
      celebrateReward(mergeRewardResults(reward, reviewReward));
    } else persist();
  }
  if (result.correct) chime(state.settings.effects);
  refreshLibraryDetail();
}

function settleLibraryReview(detail) {
  if (detail.index + 1 !== detail.items.length || !detail.items.every((_, index) => detail.results[index]) || !markPracticeCompleted(detail)) return null;
  const item = currentLibraryItem();
  const time = detail.finishedAt;
  const { total, correct, skipped } = practiceResults(detail.items.map(entry => entry.question.id), detail.results);
  const name = `${item.source.split(' / ').at(-1)} · ${detail.review}`;
  if (item.feature === 'phonics') {
    state.phonics.history.push({ id: detail.round.id, time, name, total, correct, skipped, answered: total - skipped });
  } else {
    state.history.push({ time, name, total, correct, skipped, ...(item.feature === 'pinyin' ? {} : { topicId: item.feature }) });
  }
  const questions = detail.items.map(entry => item.feature === 'phonics' ? { id: `english:${entry.question.id}` } : entry.question);
  return grantRewards(state, {
    type: 'round', mode: item.feature === 'phonics' ? 'english:review' : 'mistakes', name,
    topicId: item.feature, total, answered: total - skipped, questions, responses: detail.results,
  }, new Date(time));
}

function advanceLibraryReview() {
  const detail = libraryDetail;
  if (!detail.review || detail.finished) return;
  halt();
  detail.results[detail.index] ??= { correct: false, skipped: true };
  const reward = settleLibraryReview(detail);
  if (detail.index + 1 < detail.items.length) {
    detail.index++;
    prepareLibraryCard();
  } else {
    detail.finished = true;
    persist();
  }
  refreshLibraryDetail();
  dialog.querySelector('[data-activity-heading]')?.focus({ preventScroll: true });
  dialog.scrollTop = 0;
  celebrateReward(reward);
}

function openLibraryCourse(item) {
  setLibraryPage(null);
  state.subject = item.subject;
  state.features[item.subject] = item.feature;
  if (item.feature === 'phonics') {
    phonics.openLesson(item.mode, item.englishLesson, item.word?.id);
    return;
  }
  if (item.feature === 'pinyin') {
    if (item.kind === 'tones') { state.mode = 'tones'; state.tonePractice = false; }
    else {
      state.mode = state.favorites.includes(item.word.id) && item.word.type === 'word' ? 'favorites' : 'sequence';
      state.group = 'all';
      const value = session();
      const index = value.ids.indexOf(item.word.id);
      if (index >= 0) value.index = index;
    }
  } else if (item.entry) {
    const entry = item.entry;
    state.topics[item.feature].view = 'lookup';
    state.topics[item.feature].lookup = { method: 'sound', selections: [entry.initial, entry.syllable, entry.text] };
  } else {
    const progress = item.topic ? state.topics[item.feature] : state.hanzi;
    Object.assign(progress, { view: 'learn', category: item.lesson.category, lessonId: item.lesson.id });
    if (!item.topic) progress.strokeStep = 0;
  }
  render();
  app.querySelector('#main-content').focus({ preventScroll: true });
}

function handleLibraryCardAction(target) {
  const detail = libraryDetail;
  const item = currentLibraryItem();
  const { action, id, value, index } = target.dataset;
  if (action === 'close-dialog' || action === 'library-close-card') { closeDialog(false); return; }
  if (action === 'library-repeat-round' && detail.finished) { openLibraryCard(detail.items, detail.trigger, detail.review); return; }
  if (action === 'review-round-errors' && detail.finished) {
    openLibraryCard(detail.items.filter((entry, questionIndex) => !detail.results[questionIndex].correct && !detail.results[questionIndex].skipped), detail.trigger, '错题复习');
    return;
  }
  if (action === 'library-toggle-favorite') { toggleSaved(item); persist(); refreshLibraryDetail(); return; }
  if (action === 'library-practice') { detail.practicing = true; prepareLibraryCard(); refreshLibraryDetail(); return; }
  if (action === 'library-course') { openLibraryCourse(item); return; }
  if (action === 'library-next') { advanceLibraryReview(); return; }
  if (action === 'library-reveal' || action === 'library-skip') { submitLibraryAnswer(null, action === 'library-reveal'); return; }
  if (['answer', 'ct-answer', 'hz-answer', 'ph-answer'].includes(action)) { submitLibraryAnswer(value); return; }
  if (action === 'ph-play') {
    halt();
    void phonics.playSaved(id).then(success => {
      if (success && libraryDetail === detail && currentLibraryItem() === item && item.question?.wordId === id) {
        detail.heard = true;
        refreshLibraryDetail();
      }
    });
    return;
  }
  if (action === 'en-play' || action === 'en-stop' || action === 'ct-poem-play' || action === 'ct-poem-stop') {
    halt();
    if (action === 'en-play') englishAudio.play(id, state.settings.slow, item.question?.clip?.id === id ? detail.round : null, refreshLibraryDetail);
    if (action === 'ct-poem-play' && item.lesson?.poem) void poetryAudio.play(item.lesson.poem.audioId, state.settings.slow);
    return;
  }
  if (action === 'play-current') { void playAudio(pinyinCardAudio(item.word), state.settings.slow); return; }
  if (action === 'play-question') { void playAudio(pinyinQuestionAudio(item.question), state.settings.slow); return; }
  if (action === 'play-parts') { playQuestionParts(item.question); return; }
  if (action === 'sound') { void playAudio({ sound: target.dataset.sound, recording: target.dataset.recording }, state.settings.slow); return; }
  if (action === 'word-sound') {
    const word = vocabulary.find(entry => entry.text === target.dataset.word);
    void playAudio({ word: target.dataset.word, sounds: word?.sounds }, state.settings.slow);
    return;
  }
  if (action.startsWith('ct-activity-')) updateTopicActivity(item.topic, detail.lesson, action.slice('ct-activity-'.length), value);
  else if (action.startsWith('hz-stroke-')) handleHanziAction({ hanzi: detail.lesson }, action, { index });
  else if (action === 'ph-story-answer') detail.storyResponse = value;
  else if (action === 'ph-story-hint') detail.storyHint = !detail.storyHint;
  else if (action === 'ph-letter' || action === 'ph-erase') {
    const typed = dialog.querySelector('#review-spelling-input').value;
    detail.round.drafts[item.question.id] = editPhonicsDraft(item.question, typed, action.slice(3), value);
  } else if (action === 'match-left' || action === 'match-right') {
    if (!detail.practicing) return;
    const result = selectMatch(detail.match, action, id);
    if (result && !result.correct) toast('这两个还不是一对，再找找看。');
  } else return;
  refreshLibraryDetail();
}

function pinyinReturnToLearning() {
  return practiceLearningLink(state.mode === 'tones' ? 'toggle-tones' : 'pinyin-learn');
}

function studyCard(value, item = currentItem(), preview = null) {
  if (!item) return emptyCard(state.mode === 'favorites' ? '收藏夹还在等新朋友' : '这个范围里还没有内容', state.mode === 'favorites' ? '在学习卡片上点一下爱心，就能把它收藏在这里。' : '试着选择“全部拼音”吧。', 'heart');
  const favorite = state.favorites.includes(item.id);
  const known = state.known.includes(item.id);
  const isLast = value.index === value.ids.length - 1;
  return `<section class="study-card ${item.type === 'word' ? 'word-card' : ''}"><div class="card-topline"><h2 class="category-badge" data-activity-heading tabindex="-1">${icon('flower')}学习 · ${item.type === 'word' ? '常见字词' : groupName(item.group)}</h2>${preview || learningPosition(value.index, value.ids.length) + favoriteButton('favorite', favorite)}</div>
    ${pinyinCardContent(item, {
      wholeWord: item.type === 'word' && hasAudio({ word: item.text }),
      extraControl: preview ? '' : button('continuous', state.settings.continuous ? '停止连播' : '连续听读', state.settings.continuous ? 'pause' : 'play', 'continuous-button', `aria-pressed="${state.settings.continuous}"`),
    })}
    ${preview ? '' : `<div class="mastery-actions">${button('practice-later', '还要练一练', 'refresh', 'soft-button')}${button('known', known ? '已经认识啦' : '我认识啦', 'check', `soft-button mint ${known ? 'is-known' : ''}`, `aria-pressed="${known}"`)}${state.mode !== 'favorites' ? button('pinyin-order', state.mode === 'random' ? '顺序学习' : '随机认读', 'shuffle', 'text-button') : ''}</div>
    <div class="card-navigation">${button('previous', '上一个', 'chevron', 'outline-button previous', value.index === 0 ? 'disabled' : '')}${isLast && item.type === 'basic' && state.mode !== 'favorites' ? sectionPracticeButton('pinyin-section-practice', state.group, true) : button(isLast ? 'finish-study' : 'next', isLast ? '完成这一轮' : '下一个', 'chevron', 'solid-button next')}</div>`}
  </section>`;
}

function progressCard() {
  const topic = activeTopic();
  const progress = topic ? { learned: state.topics[topic.id].known.length, total: topic.lessons.length, label: topic.subject === 'english' ? '项学习内容自评确认' : '项学习内容自评认识' }
    : isPhonics() ? phonics.gardenData()
    : state.features.chinese === 'hanzi-structure' ? { learned: state.hanzi.known.length, total: hanziLessons.length, label: '项汉字内容自评认识' }
    : { learned: state.known.filter(id => basics.some(item => item.id === id)).length, total: basics.length, label: '个拼音自评认识', seen: state.seen.filter(id => basics.some(item => item.id === id)).length };
  const displayedRewards = equippedRewards({ inGarden: true });
  return `<section class="growth-card"><div class="growth-top">${icon('sprout')}我的成长花园<span>慢慢来，也很棒</span></div>${bunny()}<h3>${escape(state.nickname)}，又长大一点</h3><p>每一次认真尝试，都值得被看见。</p>${displayedRewards ? `<div class="garden-display">${displayedRewards}</div>` : ''}<div class="growth-stat"><strong>${progress.learned}<small> / ${progress.total}</small></strong><span>${progress.label}</span></div><div class="progress-track" role="progressbar" aria-label="${progress.label}" aria-valuenow="${progress.learned}" aria-valuemin="0" aria-valuemax="${progress.total}"><span style="width:${progress.learned / progress.total * 100}%"></span></div><div class="growth-bottom">${progress.seen !== undefined ? `<span>已浏览 ${progress.seen} 个</span>` : ''}${button('profile', '我的成长空间', 'chevron', 'text-button')}</div></section>`;
}

function mapCard() {
  const availableGroups = learningGroups(state.mode);
  const availableWords = availableWordScopes();
  if (!availableGroups.length && !availableWords.length && state.mode !== 'confusing') return '';
  const challenge = state.mode === 'challenge';
  const title = studyModes.includes(state.mode) ? '学习小地图' : '练习小地图';
  const sections = [];
  const rows = entries => entries.map((entry, index) => `<button class="map-stop ${entry.active ? 'active' : ''}" data-action="${entry.action}" data-id="${entry.id}" ${entry.active ? 'aria-current="true"' : ''}><span class="stop-number ${entry.color}">${String(index + 1).padStart(2, '0')}</span><span class="stop-info"><b>${escape(entry.name)}</b><small>${escape(entry.short)}</small></span></button>`).join('');
  const section = (title, entries) => `<div class="map-section"><h3>${escape(title)}</h3><div class="map-stops">${rows(entries)}</div></div>`;
  if (challenge) sections.push(`<div class="map-stops">${rows([{ id: 'all', name: '全部', short: '从综合闯关的所有题型出题', color: 'pink', action: 'map-all', active: state.group === 'all' && state.wordScope === 'all' }])}</div>`);
  if (availableGroups.length) {
    const choices = challenge ? availableGroups : [{ id: 'all', name: '全部拼音', short: studyModes.includes(state.mode) ? '各组一起学' : '从本玩法的所有拼音分组出题', color: 'pink' }, ...availableGroups];
    sections.push(section('拼音分组', choices.map(group => ({ ...group, action: 'map-group', active: state.group === group.id }))));
  }
  if (availableWords.length) {
    sections.push(section('字词分组', availableWords.filter(scope => !challenge || scope.id !== 'all').map(scope => ({ ...scope, action: 'map-word-scope', active: (!challenge || state.group === 'all') && state.wordScope === scope.id }))));
  }
  if (state.mode === 'confusing') sections.push(section('易混音分组', [['all', { name: '全部' }], ...Object.entries(confusionSets)].map(([id, item]) => ({ id, name: item.name, short: id === 'all' ? '从所有易混音分组出题' : '', color: id === 'all' ? 'pink' : 'mint', action: 'map-confusion', active: state.confusion === id }))));
  return `<section class="learning-map" aria-label="${title}"><div class="section-title"><h2>${icon('flag')}${title}</h2><span>${currentMode().name}</span></div>${sections.join('')}</section>`;
}

function tonesCard(preview = null) {
  const examples = toneExamples.map(group => `<section class="tone-example" aria-label="${group.syllable} 的四声示例"><h4>${group.items.map(item => item.text).join(' · ')}</h4><p class="muted">${group.tip}</p><div class="tone-grid">${group.items.map((item, index) => `<button class="tone-tile tone-${index}" data-action="sound" data-sound="${item.sound}" aria-label="${item.text} · ${item.character} · ${item.label}"><span class="tone-contour">${['→', '↗', '∨', '↘'][index]}</span><b>${item.text}</b><span class="tone-character">${item.character}</span><span>${item.label}</span>${icon('sound')}</button>`).join('')}</div></section>`).join('');
  return `<section class="quiz-card tones-card"><div class="quiz-top"><h2 class="category-badge" data-activity-heading tabindex="-1">${icon('wave')}学习 · 声音也会走楼梯</h2>${preview || cardFavorite('tones', 'four')}</div>
    <h3>跟着 mā má mǎ mà，听四声</h3><p class="muted">点一点，听四组示例。每组从一声读到四声，对比同一个音节的高低变化。</p>${examples}<div class="tone-note"><h4>轻声：轻轻地、短短地</h4><p>“妈妈”的第二个“妈”不标声调，读得轻而短。听一听下面词语里读轻声的第二个字。</p><div class="neutral-tone-examples">${neutralToneExamples.map(item => button('word-sound', `${item.pinyin} · ${item.text}`, 'sound', 'soft-button', `data-word="${item.text}"`)).join('')}</div></div><details class="lesson-details"><summary>再学一点：变调的小秘密</summary><p>两个三声音节连在一起时，前一个通常读成接近二声，例如“你好”。书面拼音仍标作 nǐ hǎo。</p><p>“一”单读时读 yī，在四声前通常读 yí（如“一定”），在一、二、三声前通常读 yì（如“一天”）。</p><p>“不”单读时读 bù，在四声前通常读 bú（如“不是”）。变调是实际读音的变化，要放进词语和句子里学习。</p></details>
    ${preview ? '' : `<div class="quiz-actions">${sectionPracticeButton('pinyin-section-practice', 'tones', true)}${button('mode', '去练标调与拼写', 'pen', 'outline-button', 'data-id="rules"')}</div>`}</section>`;
}

function quizCard(round, preview = null) {
  if (!round.questions.length) return emptyCard(state.mode === 'mistakes' ? '这里还没有错题，真棒！' : '这个范围暂时没有题目', state.mode === 'mistakes' ? '练习中需要再试一次的题，会来到这里。' : '换个范围，继续探索吧。', 'sprout', pinyinReturnToLearning());
  if (round.finished) return resultCard(round);
  const question = round.questions[round.index];
  const wrong = round.selected !== null && round.selected !== question.answer;
  const answered = round.revealed;
  const favorite = preview ? preview.favorite : cardFavorite('question', question.id, question);
  const disabled = answered || preview?.passive;
  const title = preview?.label || (state.mode === 'tones' ? '听音辨声调' : state.mode === 'section-practice' ? groupName(state.group) : currentMode().name);
  const progress = preview?.reviewProgress || { index: round.index, total: round.questions.length, responses: round.responses };
  const position = preview?.position ?? learningPosition(round.index, round.questions.length, { practice: true });
  const audio = answered && question.audio ? button('play-question', '听正确读音', 'sound', 'text-button') : '';
  const actions = preview?.reviewFooter ? preview.reviewFooter(audio) : `<div class="quiz-actions">${preview ? '' : pinyinReturnToLearning()}${audio}${!answered && !preview ? practiceReveal('skip') : ''}${preview ? '' : practiceNext('next-question', { last: nextSequentialQuestion(round) < 0, ready: answered || wrong })}</div>`;
  return `<section class="quiz-card"><div class="quiz-top"><h2 class="category-badge" data-activity-heading tabindex="-1">${icon('flag')}练习 · ${escape(title)}</h2>${position}${favorite}</div><div class="quiz-progress">${Array.from({ length: progress.total }, (_, index) => {
    const response = progress.responses[index];
    return `<i class="${response?.correct ? 'correct' : response && !response.skipped ? 'miss' : ''} ${index === progress.index ? 'current' : ''}"></i>`;
  }).join('')}</div><h3 class="question-prompt">${escape(question.prompt)}</h3>
    ${question.display ? `<div class="question-display ${question.kind === 'hanzi' ? 'hanzi' : ''}">${escape(question.display)}</div>` : ''}
    ${question.kind === 'listen' ? button('play-question', '再听一遍', 'sound', 'sound-button question-audio primary-audio') : ''}
    ${question.kind === 'blend' ? `<div class="blend-controls">${button('play-parts', '听分解', 'sound', 'soft-button')}${answered ? button('play-question', '听完整拼读', 'sound', 'soft-button') : ''}</div>` : ''}
    <div class="answer-grid ${question.kind === 'audio' ? 'audio-answers' : ''}" role="group" aria-label="答案选项">${question.options.map((option, index) => {
      const text = typeof option === 'string' ? option : option.value;
      const status = answered && text === question.answer ? 'correct-answer' : round.selected === text && wrong ? 'wrong-answer' : '';
      return typeof option === 'string' ? `<button class="answer-option${learningTokenClass(text)} ${status}" data-action="answer" data-value="${escape(text)}" ${disabled ? 'disabled' : ''}><span class="option-letter">${'ABCD'[index]}</span><span>${escape(text)}</span>${status === 'correct-answer' ? icon('check') : ''}</button>` : `<div class="audio-option ${status}">${button('sound', `试听 ${'ABCD'[index]}`, 'sound', 'audio-choice-play', `data-sound="${escape(option.sound)}" data-recording="${escape(pinyinOptionAudio(option).recording || '')}"`)}${button('answer', `选 ${'ABCD'[index]}`, '', 'audio-choice-pick', `data-value="${escape(text)}" ${disabled ? 'disabled' : ''}`)}</div>`;
    }).join('')}</div>
    <div class="answer-feedback ${answered ? round.selected === null ? 'warning' : 'success' : wrong ? 'retry warning' : ''}" role="status">${answered ? `${icon(round.selected === null ? 'leaf' : 'check')}<div><strong>${round.selected === null ? '先认识答案，下次再试试' : '答对啦，你做得很棒！'}</strong><p>${escape(question.explanation)}</p></div>` : wrong ? `${icon('refresh')}<div><strong>差一点点，再试一次吧！</strong><p>可以再听一听，或者点“看看答案”。首次作答已经记下啦。</p></div>` : `${icon('leaf')}<span>想一想，再选出你的答案。</span>`}</div>
    ${answered && question.audio?.word && !hasAudio({ word: question.audio.word }) && question.audio.sounds?.length > 1 ? '<p class="small-note">这个词一个字一个字读，跟着一起拼一拼。</p>' : ''}
    ${actions}${preview ? '' : practiceQuestionMap('pinyin-question', round.index, round.questions.map((_, index) => round.responses[index]))}
  </section>`;
}

function resultCard(round) {
  return practiceResult({
    feature: 'pinyin', ids: round.questions.map(question => question.id), responses: round.responses, seed: round.resultSeed,
    back: pinyinReturnToLearning(), restart: { action: 'restart-now' },
  });
}

function matchResponses(value) {
  if (value.groups) return value.groups.map(group => group.skipped ? { skipped: true } : group.errors ? { correct: group.errors.length === 0 } : null);
  return value.pairs.map(id => value.wrong.includes(id) ? { correct: false } : value.matched.includes(id) ? { correct: true } : null);
}

function matchCard(value, preview = null) {
  if (value.finished && !preview) return practiceResult({
    feature: 'pinyin', ids: value.groups ? value.groups.map(group => matchQuestionId(group.pairs)) : value.pairs.map(id => `match:${id}`),
    responses: matchResponses(value), seed: value.resultSeed,
    reviewIds: value.groups && [...new Set([...value.groups.flatMap(group => group.errors || []), ...value.wrong])].map(id => `match:${id}`),
    back: pinyinReturnToLearning(), restart: { action: 'restart-now' },
  });
  const position = preview ? '' : learningPosition(value.index, value.groups.length, { practice: true });
  const group = value.groups?.[value.index];
  const resolved = group?.skipped || Boolean(group?.errors);
  const responses = preview ? [] : matchResponses(value);
  const next = preview ? -1 : nextSequentialQuestion({ index: value.index, questions: value.groups, responses });
  return `<section class="quiz-card match-card"><div class="quiz-top"><h2 class="category-badge" data-activity-heading tabindex="-1">${icon('link')}练习 · 牵起拼音的小手</h2>${position}<span>${value.matched.length} / ${value.pairs.length} 对</span>${preview ? preview.favorite : cardFavorite('match', [...value.pairs].sort().join(','))}</div>
    <h3>先点汉字，再点它的拼音</h3><p class="muted">不用拖动，轻轻点两下就能配对。</p><div class="match-columns"><div>${value.pairs.map(id => { const item = allItems.find(entry => entry.id === id); return button('match-left', item.text, value.matched.includes(id) ? 'check' : '', `match-tile ${value.left === id ? 'selected' : ''} ${value.matched.includes(id) ? 'matched' : ''}`, `data-id="${id}" ${resolved || value.matched.includes(id) || preview?.passive ? 'disabled' : ''}`); }).join('')}</div><div>${(group?.skipped ? value.pairs : value.right).map(id => { const item = allItems.find(entry => entry.id === id); return button('match-right', item.pinyin, value.matched.includes(id) ? 'check' : '', `match-tile pinyin ${value.matched.includes(id) ? 'matched' : ''}`, `data-id="${id}" ${resolved || value.matched.includes(id) || preview?.passive ? 'disabled' : ''}`); }).join('')}</div></div><div class="gentle-note" role="status">${icon('leaf')}${group?.skipped ? '已跳过。左右两列按行显示正确配对。' : value.matched.length === value.pairs.length ? '都配好啦！' : value.left ? '选好了汉字，现在找找右边的拼音。' : '从左边选一个你认识的字词吧。'}</div>
    ${preview ? '' : `<div class="quiz-actions">${pinyinReturnToLearning()}${resolved ? '' : practiceReveal('match-skip')}${button('finish-match', '结束本轮', 'chevron', 'text-button')}${practiceNext('next-match-question', { last: next < 0, ready: resolved })}</div>${practiceQuestionMap('match-question', value.index, responses)}`}</section>`;
}

function emptyCard(title, description, symbol, action = button('mode', '去认识拼音朋友', 'book', 'solid-button', 'data-id="sequence"')) {
  return `<section class="quiz-card empty-card"><span class="empty-symbol">${icon(symbol)}</span><h3 data-activity-heading tabindex="-1">${title}</h3><p>${description}</p>${action}</section>`;
}

function comingSoon(subject) {
  return `<section class="coming-soon"><span class="coming-icon ${subject.color}">${icon(subject.icon)}</span><div class="eyebrow">下一站，也有新惊喜</div><h1>${subject.name}小天地，正在准备中</h1><p>${subject.id === 'math' ? '数字的秘密和有趣的计算，等着以后一起探索。' : '字母、单词和有趣的英语故事，正在来的路上。'}</p>${bunny()}${button('subject', '先去拼音乐园逛逛', 'chevron', 'solid-button', 'data-id="chinese"')}</section>`;
}

function openDialog(title, content, className = '', subtitle = '') {
  pendingBackup = null;
  backupReadRequest++;
  disposeRewardHelp();
  disposeRewardHelp = () => {};
  disposeRewardViewer();
  disposeRewardViewer = () => {};
  disposeCollectionMotion();
  disposeCollectionMotion = () => {};
  clearRewardNotice();
  halt();
  if (state.settings.continuous) { state.settings.continuous = false; render(); }
  if (!dialog.open) dialogReturnFocus = document.activeElement;
  dialog.className = className;
  const heading = `<h2 id="dialog-title">${title}</h2>`;
  const stars = className === 'review-card-dialog' ? `<span class="review-star-feedback" aria-label="可用成长星">${starDeltaLabel}<b data-star-balance></b></span>` : '';
  dialog.innerHTML = `<div class="dialog-heading">${subtitle ? `<div>${heading}${subtitle}</div>` : heading}${stars}${button('close-dialog', '', 'close', 'icon-button', 'aria-label="关闭弹窗"')}</div>${content}`;
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  if (!dialog.open) dialog.showModal();
  refreshStarFeedback();
  bindRewardHelp();
  celebrations.resume();
}

function closeDialog(returnFromPreview = true) {
  if (!dialog.open) return;
  if (dialog.querySelector('#nickname-form[data-origin="settings"]')) { returnFromNickname(); return; }
  pendingBackup = null;
  backupReadRequest++;
  if (dialog.classList.contains('reward-help-dialog')) { returnFromRewardHelp(); return; }
  if (returnFromPreview && dialog.classList.contains('reward-detail-dialog')) { returnFromRewardDetail(); return; }
  disposeRewardHelp();
  disposeRewardHelp = () => {};
  disposeRewardViewer();
  disposeRewardViewer = () => {};
  disposeCollectionMotion();
  disposeCollectionMotion = () => {};
  rewardDetailReturn = null;
  highlightedRewardId = '';
  clearRewardNotice();
  if (dialog.classList.contains('farm-book-dialog')) farmView.closeGuide();
  dialog.close();
  if (libraryDetail) returnToLibrary(libraryDetail);
  else restoreDialogFocus();
  celebrations.resume();
}

function dismissDialog() {
  const returningToReview = dialog.classList.contains('reward-detail-dialog') && rewardDetailReturn?.origin === 'notice'
    || dialog.classList.contains('reward-rules-dialog') || dialog.classList.contains('collection-dialog');
  if (libraryDetail && returningToReview) {
    rewardDetailReturn = null;
    highlightedRewardId = '';
    showLibraryDetail();
    dialog.scrollTop = libraryDetail.rewardReturnScroll;
    const resume = dialog.querySelector('[data-action="library-next"]') || dialog.querySelector('[data-action="close-dialog"]');
    resume?.focus({ preventScroll: true });
    return;
  }
  if (!dialog.classList.contains('reset-confirm-dialog')) { closeDialog(); return; }
  showSettings();
  dialog.scrollTop = settingsScrollBeforeReset;
  dialog.querySelector('[data-action="reset-confirm"]').focus({ preventScroll: true });
}

function restoreDialogFocus() {
  if (dialogReturnFocus?.isConnected && dialogReturnFocus.checkVisibility()) dialogReturnFocus.focus({ preventScroll: true });
  else app.querySelector('.my-menu-toggle')?.focus({ preventScroll: true });
}

function settingsToggle(field, label, description) {
  return `<label class="setting-row"><span><b>${label}</b><small>${description}</small></span><input type="checkbox" role="switch" data-setting="${field}" ${state.settings[field] ? 'checked' : ''}></label>`;
}

function settingsAction(action, label, detail = '') {
  return button(action, `<b>${label}</b><span class="setting-value">${detail}${icon('chevron')}</span>`, '', 'setting-row');
}

function showSettings() {
  openDialog('学习设置', `<section class="settings-group" aria-labelledby="profile-heading"><h3 id="profile-heading">个人资料</h3>
    ${settingsAction('edit-nickname', '昵称', escape(state.nickname))}
  </section>
  <section class="settings-group" aria-labelledby="preferences-heading"><h3 id="preferences-heading">学习偏好</h3>
    ${settingsToggle('slow', '慢速读音', '关闭为标准语速，开启为 0.8 倍速。适用于拼音、古诗朗读和英语点读、听题。')}
    ${settingsToggle('showPinyin', '拼音辅助', '在有注音的语文学习卡和练习中显示辅助拼音，不改变题目本身。')}
    ${settingsToggle('effects', '答对时的小音效', '关闭后仍可点读拼音')}
    ${settingsToggle('animations', '奖励庆祝动效', '用于奖励庆祝和农场成长。关闭后仍显示获取结果，也支持系统减少动态效果')}
  </section>
  <section class="settings-group" aria-labelledby="backup-heading"><h3 id="backup-heading">数据备份</h3>
    <p>备份包含全部配置、昵称、各科学习记录、错题、收藏、草稿、奖励和农场进度。文件仅在本机处理，不会上传。</p>
    ${settingsAction('export-backup', '导出全部数据')}
    ${settingsAction('choose-backup', '导入备份文件')}
    <input id="backup-file" type="file" accept=".json,application/json" hidden><p id="backup-error" class="storage-warning" role="alert"></p>
    <p>导入会替换当前数据。建议先导出一份。同版本备份缺少的新课程或新设置会使用默认值。</p>
  </section>
  <section class="settings-group" aria-labelledby="cleanup-heading"><h3 id="cleanup-heading">数据清理</h3>
    <p>学习记录仅保存在当前浏览器，不会跨设备同步。清空后无法恢复。</p>
    ${settingsAction('reset-confirm', '清空本机学习记录')}
  </section>${!storageAvailable ? '<p class="storage-warning">当前浏览器无法读取或保存记录，暂以临时模式学习。</p>' : ''}`, 'settings-dialog');
}

function showResetConfirmation() {
  settingsScrollBeforeReset = dialog.scrollTop;
  openDialog('确定清空本机记录吗？', `<p>这会清空学习进度、错题、收藏、昵称、星星、贴纸、徽章、奖牌、花园摆件、「我的世界」奖励、农场和设置，清空后无法恢复。</p><div class="dialog-actions">${button('close-dialog', '取消', '', 'outline-button')}${button('reset-all', '确认清空', '', 'danger-button')}</div>`, 'reset-confirm-dialog');
  dialog.querySelector('.dialog-actions [data-action="close-dialog"]').focus();
}

function exportBackup() {
  let downloadUrl;
  try {
    const date = new Date();
    const { farm, stars } = farmAccount();
    const rewards = { ...state.rewards, totals: { ...state.rewards.totals, stars } };
    const text = createBackup({ ...state, farm, rewards }, date);
    downloadUrl = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = backupFilename(date);
    document.body.append(link);
    link.click();
    link.remove();
    toast('完整备份已生成，请妥善保管下载的 JSON 文件。');
  } catch (error) { showBackupError(error.message); }
  finally { if (downloadUrl) setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000); }
}

function showBackupError(message) {
  const element = dialog.querySelector('#backup-error');
  if (element) element.textContent = message;
  else toast(message);
}

async function readBackupFile(input) {
  const file = input.files?.[0];
  if (!file) return;
  const request = ++backupReadRequest;
  input.value = '';
  try {
    if (file.size > maxBackupBytes) throw new Error('备份文件过大，请选择不超过 20 MB 的 JSON 备份。');
    const text = await file.text();
    if (request !== backupReadRequest || !input.isConnected || !dialog.open) return;
    const backup = parseBackup(text);
    openDialog('导入并替换本机数据？', `<p class="dialog-intro">将导入语文、数学、英语的全部学习记录、配置、昵称、奖励和农场进度，并替换当前数据，不会合并。建议先取消并导出当前数据，保留恢复机会。</p><p>备份昵称：<b>${escape(backup.data.profile.nickname)}</b></p><div class="dialog-actions">${button('settings', '取消，返回设置', '', 'outline-button')}${button('confirm-import', '确认导入并替换', '', 'danger-button')}</div><p id="backup-error" class="storage-warning" role="alert"></p>`);
    pendingBackup = backup;
  } catch (error) {
    if (request === backupReadRequest) showBackupError(error.message || '无法读取备份文件，请重新选择。');
  }
}

function importBackup() {
  if (!pendingBackup) return;
  try {
    halt();
    restoreBackup(localStorage, pendingBackup);
  } catch (error) {
    showBackupError(error.message || '导入失败，无法访问浏览器存储，本机记录未修改。');
    return;
  }
  backupCommitted = true;
  pendingBackup = null;
  celebrations.clear();
  window.location.reload();
}

function showProfile() {
  const stats = rewardStats(state.rewards);
  const badge = rewardCatalog.find(reward => reward.id === state.rewards.equipped.badge);
  openDialog('我的成长空间', `<div class="profile-heading"><img src="${bunnyImage}" alt="" width="76" height="76"><div><h3>${escape(state.nickname)}</h3><p>${badge ? badge.name : '每一天，都可以有新的发现'}</p>${button('edit-nickname', '修改昵称', 'pen', 'text-button')}</div></div><div class="profile-totals"><div><b>${stats.stars}</b><span>累计获得成长星</span></div><div><b>${Object.keys(state.rewards.unlocks).length}</b><span>已解锁奖励</span></div><div><b>${stats.days}</b><span>累计练习天数</span></div></div><div class="profile-display">${equippedRewards() || '<p>在奖励收藏册选择「摆进花园」，就能在这里看到喜欢的奖励。</p>'}</div>${button('reward-rules', '星星从哪里来？查看规则与明细', 'info', 'reward-rules-link')}<p class="personal-footnote">按自己的节奏学习，答错也会保留已经获得的星星。</p>`, 'profile-dialog');
}

function showNickname() {
  const fromSettings = dialog.classList.contains('settings-dialog');
  openDialog('修改昵称', `<p class="dialog-intro">取一个喜欢的昵称吧，1–12 个字符。它只保存在这台设备，不需要填写真实姓名。</p><form id="nickname-form" data-origin="${fromSettings ? 'settings' : 'profile'}"><label class="nickname-label" for="nickname">我的昵称</label><input id="nickname" name="nickname" value="${escape(state.nickname)}" autocomplete="off" aria-describedby="nickname-error" required><p id="nickname-error" class="nickname-error" role="alert"></p><div class="dialog-actions">${button('nickname-back', fromSettings ? '返回学习设置' : '返回我的', '', 'outline-button')}<button type="submit" class="solid-button">保存昵称</button></div></form>`);
  const input = dialog.querySelector('#nickname');
  input.focus();
  input.select();
}

function returnFromNickname() {
  if (dialog.querySelector('#nickname-form').dataset.origin === 'settings') showSettings();
  else showProfile();
  dialog.querySelector('[data-action="edit-nickname"]').focus();
}

function recentStarLedger(farm) {
  const earned = state.rewards.events.filter(event => event.stars > 0);
  const spending = farm?.spending ?? [];
  const events = [...earned, ...spending.map(entry => {
    const species = farmSpeciesById.get(entry.speciesId);
    const label = entry.type === 'adopt' ? `领养${species.name}` : `给${species.name}${farmCareLabel(species)}`;
    return { label, time: entry.time, stars: -entry.stars };
  })].reverse().sort((first, second) => second.time - first.time);
  if (!events.length) return '<p class="personal-footnote">近期还没有新的成长星记录。</p>';
  const summary = [
    earned.length && `近期获得 ${earned.reduce((sum, event) => sum + event.stars, 0)} 星`,
    spending.length && `近期使用 ${spending.reduce((sum, entry) => sum + entry.stars, 0)} 星`,
  ].filter(Boolean).join(' · ');
  return `<details class="reward-ledger" open><summary>${summary}</summary><ul>${events.map(event => {
    const amount = event.stars > 0 ? `+${event.stars}` : event.stars;
    return `<li><div><strong>${escape(event.label)}</strong><small>${new Date(event.time).toLocaleDateString('zh-CN')}</small></div><b${event.stars < 0 ? ' class="star-spent"' : ''}>${amount}</b></li>`;
  }).join('')}</ul></details>`;
}

function showRewardRules(testMessage = '') {
  pruneRewardDetails(state);
  const { farm, stars } = farmAccount();
  const testButton = farmDebugEnabled ? button('claim-farm-test-stars', '测试领 100 颗成长星', 'star', 'outline-button') : '';
  const testStatus = farmDebugEnabled ? `<p class="farm-test-stars-status" role="status">${testMessage}</p>` : '';
  const destinations = `<div class="farm-star-links">${button('reward-collection', '打开奖励收藏册', 'star', 'outline-button')}<div class="farm-star-actions">${button('farm-open', '去农场', 'leaf', 'outline-button')}${testButton}</div></div>${testStatus}`;
  openDialog('每颗星星，都有来处', `<div class="stars-total">${icon('star')}<span>可用</span> <strong>${availableFarmStars(stars, farm)}</strong> <span>颗成长星</span></div><p class="dialog-intro">农场领养和照料使用可用成长星。收藏奖励按累计获得的星数解锁，展示和更换奖励免费。</p><div class="reward-rule-list"><div><b>+1</b><span><strong>认识新朋友</strong>标记认识一个学习项目。</span></div><div><b>+1</b><span><strong>答对新题目</strong>答对一道符合条件的题，重试答对也算。</span></div><div><b>+2</b><span><strong>独立改正错题</strong>在错题本中，本轮第一次作答就答对。</span></div><div><b>+3</b><span><strong>今天认真练习啦</strong>${effectivePracticeRule}每天奖励一次。</span></div></div><p class="personal-footnote">同一次答题可以同时获得答对和独立改错的星星。重复计入的判断见「收藏册规则」。</p>${destinations}<h3 class="personal-section-title">近期星星明细</h3>${recentStarLedger(farm)}`, 'reward-rules-dialog');
}

function claimFarmStars() {
  const previousRewards = state.rewards;
  state.rewards = structuredClone(previousRewards);
  state.rewards.totals.stars = farmAccount().stars;
  const gained = grantFarmTestStars(state);
  if (!persist()) {
    state.rewards = previousRewards;
    dialog.querySelector('.farm-test-stars-status').textContent = '暂时无法保存，请稍后再试。';
    return;
  }
  const fromTopbar = dialogReturnFocus?.classList.contains('star-counter');
  render();
  if (fromTopbar) dialogReturnFocus = app.querySelector('.star-counter');
  showRewardRules('已领取 100 颗成长星。');
  showStarChange(gained);
  dialog.querySelector('[data-action="claim-farm-test-stars"]').focus();
}

function rewardScrollContainer() {
  return dialog.querySelector('.collection-body') || dialog;
}

const collectionNames = { all: '全部', sticker: '贴纸', badge: '徽章', medal: '奖牌', decoration: '花园摆件', world: '我的世界' };
const collectionCategory = reward => reward.series ? 'world' : reward.type;
const rewardMotionEnabled = () => state.settings.animations && !matchMedia('(prefers-reduced-motion: reduce)').matches;

function rewardClaimDot(count) {
  return count ? '<span class="reward-claim-dot" aria-hidden="true"></span><span class="sr-only">有奖品待领取</span>' : '';
}

function claimText(claims) {
  return claims.length === 1 ? `${escape(claims[0].name)}待领取` : `有 ${claims.length} 件奖品待领取`;
}

function rewardEquipButton(id, equipped) {
  return button('equip-reward', equipped ? '取消展示' : '摆进花园', equipped ? 'check' : '', 'reward-equip', `data-id="${id}" aria-pressed="${equipped}"`);
}

function showRewardCollection(rewardId = '', { category, fromNotice = false, focusClaim = false } = {}) {
  if (rewardId) {
    rewardFilter = category || 'all';
    rewardDetailReturn = null;
  }
  const stats = rewardStats(state.rewards);
  const claims = rewardCatalog.filter(reward => state.rewards.claims.includes(reward.id));
  const inCategory = (reward, id) => id === 'all' || collectionCategory(reward) === id && (id !== 'world' || reward.series === worldFilter);
  const filters = Object.entries(collectionNames).map(([id, name]) => button('reward-filter', `${name}${rewardClaimDot(claims.filter(reward => inCategory(reward, id)).length)}`, '', `collection-filter ${rewardFilter === id ? 'active' : ''}`, `data-id="${id}" aria-pressed="${rewardFilter === id}"`)).join('');
  const visibleClaims = claims.filter(reward => inCategory(reward, rewardFilter));
  const world = rewardFilter === 'world';
  const seriesFilters = Object.entries(rewardSeries).map(([id, entry]) => button('reward-series', entry.name, '', `collection-filter ${worldFilter === id ? 'active' : ''}`, `data-id="${id}" aria-pressed="${worldFilter === id}"`)).join('');
  const nextInSeries = Object.fromEntries(Object.keys(rewardSeries).map(id => [id, rewardCatalog.find(reward => reward.series === id && !state.rewards.unlocks[reward.id])?.id]));
  const typeOrder = Object.keys(collectionNames);
  const items = rewardCatalog.filter(reward => inCategory(reward, rewardFilter)).sort((left, right) => {
    const order = typeOrder.indexOf(collectionCategory(left)) - typeOrder.indexOf(collectionCategory(right));
    if (order) return order;
    if (left.metric === 'stars' && right.metric === 'stars') return left.target - right.target;
    if (left.metric === 'solved' && right.metric === 'solved') return left.target - right.target;
    if (left.metric === 'solved') return -1;
    if (right.metric === 'solved') return 1;
    return 0;
  });
  const progress = curriculumProgress(state.rewards);
  const starGoal = rewardFilter === 'decoration' ? nextStarGoal(state.rewards) : null;
  const heading = world ? `<div class="collection-filters collection-series" role="group" aria-label="我的世界系列">${seriesFilters}</div><p class="collection-category-help"><span>${rewardSeries[worldFilter].rule} ${rewardHelpButton(worldFilter)}</span></p>`
    : rewardFilter !== 'all' ? `<div class="collection-category-help">${collectionNames[rewardFilter]}规则 ${rewardHelpButton(rewardFilter)}</div>` : '';
  const waiting = visibleClaims.length ? `<p class="collection-claim-summary" role="status">${claimText(visibleClaims)}</p>` : '';
  openDialog('我的奖励收藏册', `<div class="collection-body"><div class="collection-intro"><div><p>一共收获了 <b>${rewardCatalog.filter(reward => state.rewards.unlocks[reward.id]).length} / ${rewardCatalog.length}</b> 件奖励</p><div class="collection-rule-label">${rewardHelp.all.title} ${rewardHelpButton('all')}</div></div>${button('reward-rules', `累计获得 ${stats.stars} 颗成长星`, 'star', 'stars-small')}</div><div class="collection-filters" role="group" aria-label="奖励分类">${filters}</div>${heading}${waiting}${starGoal ? `<p class="collection-star-goal">再得 ${starGoal.target - stats.stars} 星，可获得${escape(starGoal.reward.name)}</p>` : ''}<div class="collection-grid">${items.map(reward => {
    const unlocked = Boolean(state.rewards.unlocks[reward.id]);
    const claimable = visibleClaims.includes(reward);
    const equipped = state.rewards.equipped[rewardDisplaySlot(reward)] === reward.id;
    const condition = rewardProgress(state.rewards, reward, progress, stats);
    const art = rewardMotionArt(reward, {});
    const name = escape(reward.name);
    const series = reward.series && rewardSeries[reward.series];
    const next = series && nextInSeries[reward.series] === reward.id;
    const value = Math.min(condition.value, condition.target);
    const progressText = `<span class="reward-progress-text">${value} / ${condition.target}${claimable ? ' · 待领取' : ''}</span>`;
    const equip = `<div class="reward-card-actions">${rewardEquipButton(reward.id, equipped)}</div>`;
    const date = `<span class="unlock-date">${new Date(state.rewards.unlocks[reward.id]).toLocaleDateString('zh-CN')} 获得${state.rewards.unlockDetails[reward.id]?.retroactive ? ' · 历史补发' : ''}</span>`;
    const claim = `<div class="reward-card-actions">${button('claim-reward', '领取', '', 'solid-button reward-claim-button', `data-id="${reward.id}" aria-label="领取${name}"`)}</div>`;
    const progressBar = `<progress value="${value}" max="${condition.target}" aria-label="${name}解锁进度"></progress>`;
    const status = unlocked ? `${date}${equip}` : series ? (next ? `<span class="reward-progress-text">下一个${reward.series === 'weapons' ? ` · ${value} / ${condition.target}` : ''}</span>` : '') : `${progressText}${claimable ? claim : progressBar}`;
    return `<article class="reward-card ${unlocked ? 'unlocked' : 'locked'} ${reward.id === highlightedRewardId ? 'highlighted' : ''}" data-reward="${reward.id}">${unlocked ? rewardStamp() : ''}<span class="reward-kind">${series ? series.name : collectionNames[reward.type]}${equipped ? ' · 展示中' : ''}</span>${button('reward-detail', art, '', 'reward-preview-trigger', `data-id="${reward.id}" aria-label="放大查看${name}"`)}<h3><span>${name}</span>${reward.help ? rewardHelpButton(reward.help, reward.id) : ''}</h3>${series ? '' : `<p>${reward.rule}</p>`}${status}</article>`;
  }).join('')}</div><p class="personal-footnote">已获得的奖励一直属于你。收藏门槛看累计成长星，更换展示免费。</p></div>`, 'collection-dialog');
  if (rewardId) {
    const preview = dialog.querySelector(`[data-reward="${CSS.escape(rewardId)}"] ${focusClaim ? '.reward-claim-button' : '.reward-preview-trigger'}`);
    preview?.scrollIntoView({ behavior: 'instant', block: 'center' });
    preview?.focus({ preventScroll: true });
  }
  disposeCollectionMotion = mountRewardHover(dialog, '.reward-preview-trigger', { enabled: rewardMotionEnabled, initialId: fromNotice ? rewardId : '' });
}

function viewClaimNotice() {
  celebrations.dismiss();
  highlightedRewardId = '';
  const claims = rewardCatalog.filter(reward => state.rewards.claims.includes(reward.id));
  const categories = new Set(claims.map(collectionCategory));
  rewardFilter = categories.size === 1 ? collectionCategory(claims[0]) : 'all';
  showRewardCollection(claims[0]?.id, { category: rewardFilter, focusClaim: true });
}

function viewRewardNotice(id) {
  if (libraryDetail && dialog.classList.contains('review-card-dialog')) libraryDetail.rewardReturnScroll = dialog.scrollTop;
  celebrations.dismiss({ animate: false });
  showRewardDetail(id, { fromNotice: true });
}

function showRewardDetail(id, { fromNotice = false } = {}) {
  const reward = rewardCatalog.find(item => item.id === id);
  if (!reward) return;
  const returningFromHelp = dialog.open && dialog.classList.contains('reward-help-dialog');
  if (fromNotice) rewardDetailReturn = { origin: 'notice', scroll: 0, id };
  else if (!returningFromHelp) {
    const origin = dialog.open && dialog.classList.contains('collection-dialog') ? 'collection' : dialog.open && dialog.classList.contains('profile-dialog') ? 'profile' : 'page';
    rewardDetailReturn = { origin, scroll: rewardScrollContainer().scrollTop, id };
  }
  const unlocked = Boolean(state.rewards.unlocks[id]);
  const condition = rewardProgress(state.rewards, reward, curriculumProgress(state.rewards), rewardStats(state.rewards));
  const once = rewardDetailReturn?.origin === 'notice';
  const gardenAction = unlocked ? rewardEquipButton(id, state.rewards.equipped[rewardDisplaySlot(reward)] === id) : '';
  const detailAction = button('reward-collection', '在收藏册查看', 'book', 'outline-button', `data-id="${id}"`);
  const status = unlocked ? `已获得 · ${new Date(state.rewards.unlocks[id]).toLocaleDateString('zh-CN')}` : state.rewards.claims.includes(id) ? '已达标 · 可在收藏册领取' : '尚未获得 · 可以先看看它的样子';
  const rule = reward.series ? `${rewardSeries[reward.series].rule} ${rewardHelpButton(reward.series, reward.id)}` : reward.rule;
  openDialog(`<span id="reward-detail-name">${reward.name}</span>${reward.help ? rewardHelpButton(reward.help, reward.id) : ''}`, `<div class="reward-detail">${rewardViewer(reward, { gardenAction })}<span class="reward-preview-status ${unlocked ? 'obtained' : ''}">${status}</span><h3>${reward.description}</h3><p>${rule}</p>${unlocked ? `<div class="dialog-actions">${detailAction}</div>` : reward.series ? '' : `<span class="reward-detail-progress">当前进度 ${Math.min(condition.value, condition.target)} / ${condition.target}</span>`}</div>`, 'reward-detail-dialog');
  dialog.setAttribute('aria-labelledby', 'reward-detail-name');
  disposeRewardViewer = mountRewardViewer(dialog, { animations: state.settings.animations, once, autoplay: !once || !returningFromHelp });
  dialog.scrollTop = 0;
  dialog.querySelector('.reward-viewer-stage').focus({ preventScroll: true });
}

function returnFromRewardDetail() {
  const previous = rewardDetailReturn;
  rewardDetailReturn = null;
  if (previous?.origin === 'page' || previous?.origin === 'notice') {
    closeDialog(false);
    return;
  }
  if (previous?.origin === 'profile') showProfile();
  else showRewardCollection();
  rewardScrollContainer().scrollTop = previous?.scroll || 0;
  if (previous) dialog.querySelector(`[data-action="reward-detail"][data-id="${previous.id}"], [data-action="equipped-reward-preview"][data-id="${previous.id}"]`)?.focus({ preventScroll: true });
}

function rewardHelpButton(id, rewardId = '') {
  const help = rewardHelp[id];
  const reward = rewardCatalog.find(item => item.id === rewardId);
  const identifier = `reward-help-${rewardId || id}`;
  const summary = `${help.summary}${rewardId ? '' : '点击查看完整说明。'}`;
  return `<span class="reward-help-wrap"><button type="button" class="reward-help-button" data-action="reward-help" data-id="${id}" data-reward-id="${rewardId}" aria-label="查看${escape(reward ? `${reward.name}获得条件` : help.title)}" aria-describedby="${identifier}"><span class="reward-help-symbol" aria-hidden="true">?</span></button><span role="tooltip" popover="manual" class="reward-help-tooltip" id="${identifier}">${escape(summary)}</span></span>`;
}

function bindRewardHelp() {
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const tooltips = [...dialog.querySelectorAll('.reward-help-tooltip')];
  disposeRewardHelp = () => {
    controller.abort();
    for (const tooltip of tooltips) if (tooltip.matches(':popover-open')) tooltip.hidePopover();
  };
  for (const wrapper of dialog.querySelectorAll('.reward-help-wrap')) {
    const tooltip = wrapper.querySelector('[role="tooltip"]');
    const trigger = wrapper.querySelector('button');
    const show = () => {
      if (trigger.dataset.helpSuppressed || !dialog.open) return;
      const bounds = trigger.getBoundingClientRect();
      tooltip.showPopover();
      const size = tooltip.getBoundingClientRect();
      tooltip.style.left = `${Math.max(10, Math.min(innerWidth - size.width - 10, bounds.left + bounds.width / 2 - size.width / 2))}px`;
      tooltip.style.top = `${bounds.top >= size.height + 12 ? bounds.top - size.height - 8 : Math.min(innerHeight - size.height - 10, bounds.bottom + 8)}px`;
    };
    const hide = () => { if (tooltip.matches(':popover-open')) tooltip.hidePopover(); };
    wrapper.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') show(); }, options);
    wrapper.addEventListener('pointermove', event => {
      if (event.pointerType !== 'touch' && trigger.dataset.helpSuppressed && (event.movementX || event.movementY)) {
        delete trigger.dataset.helpSuppressed;
        show();
      }
    }, options);
    wrapper.addEventListener('pointerleave', () => { delete trigger.dataset.helpSuppressed; if (!wrapper.contains(document.activeElement)) hide(); }, options);
    wrapper.addEventListener('focusin', show, options);
    wrapper.addEventListener('focusout', () => { delete trigger.dataset.helpSuppressed; hide(); }, options);
    trigger.addEventListener('click', () => { trigger.dataset.helpSuppressed = 'true'; hide(); }, options);
    trigger.addEventListener('keydown', event => { if (event.key === 'Escape' && tooltip.matches(':popover-open')) { event.preventDefault(); event.stopPropagation(); trigger.dataset.helpSuppressed = 'true'; hide(); } }, options);
  }
}

function showRewardHelp(id, rewardId = '', fromHistory = false) {
  const help = rewardHelp[id];
  if (!help) return;
  if (!dialog.classList.contains('reward-help-dialog')) {
    rewardHelpReturn = { scroll: rewardScrollContainer().scrollTop, id, rewardId, detail: dialog.classList.contains('reward-detail-dialog') };
    rewardHelpHistory = [];
  } else if (!fromHistory && activeRewardHelp) {
    rewardHelpHistory.push({ ...activeRewardHelp, scroll: dialog.scrollTop, focusId: id, focusRewardId: rewardId });
  }
  activeRewardHelp = { id, rewardId };
  const reward = rewardCatalog.find(item => item.id === rewardId);
  let scope = '';
  if (id === 'stage' && reward?.stageId) {
    const stage = rewardStages.find(item => item.id === reward.stageId);
    const progress = curriculumProgress(state.rewards);
    scope = `<div class="reward-scope"><h3>${escape(stage.label)} · ${escape(stage.name)}</h3>${stage.topics.map(topic => `<details><summary>${escape(topic.name)} · ${topic.sections.filter(section => progress.sections.get(section.id).complete).length} / ${topic.sections.length} 小节</summary><ul>${topic.sections.map(section => {
      const result = progress.sections.get(section.id);
      return `<li><strong>${escape(section.name)}${result.complete ? ' ✓' : ''}</strong><span>学习确认 ${result.learned} / ${result.total} · 练习${result.passed ? '已达标' : '待达标'}</span></li>`;
    }).join('')}</ul></details>`).join('')}</div>`;
  }
  const ruleCategories = ['sticker', 'badge', 'medal', 'decoration', ...Object.keys(rewardSeries)];
  openDialog(reward ? `${reward.name} · 获得条件` : help.title, `<div class="reward-help-content">${help.paragraphs.map(paragraph => `<p>${escape(paragraph)}</p>`).join('')}${scope}${id === 'all' ? `<nav class="reward-help-links" aria-label="各类奖励规则">${ruleCategories.map(type => button('reward-help', rewardHelp[type].title, 'info', 'outline-button', `data-id="${type}"`)).join('')}</nav>` : ''}${button('reward-help-back', rewardHelpReturn?.detail ? '返回物品展示' : '返回收藏册', 'book', 'solid-button')}</div>`, `reward-help-dialog${rewardHelpHistory.length ? ' has-rule-history' : ''}`);
  if (rewardHelpHistory.length) dialog.querySelector('.dialog-heading').insertAdjacentHTML('afterbegin', button('reward-help-previous', '<span aria-hidden="true">←</span>返回', '', 'reward-help-previous', 'aria-label="返回上一级规则"'));
  dialog.scrollTop = 0;
}

function returnToPreviousRewardHelp() {
  const previous = rewardHelpHistory.pop();
  if (!previous) return;
  showRewardHelp(previous.id, previous.rewardId, true);
  dialog.scrollTop = previous.scroll;
  dialog.querySelector(`[data-action="reward-help"][data-id="${previous.focusId}"]`)?.focus({ preventScroll: true });
}

function returnFromRewardHelp() {
  const previous = rewardHelpReturn;
  rewardHelpReturn = null;
  rewardHelpHistory = [];
  activeRewardHelp = null;
  if (previous?.detail) showRewardDetail(previous.rewardId);
  else showRewardCollection();
  rewardScrollContainer().scrollTop = previous?.scroll || 0;
  if (previous) {
    const trigger = dialog.querySelector(`[data-action="reward-help"][data-id="${previous.id}"][data-reward-id="${previous.rewardId}"]`);
    if (trigger) { trigger.dataset.helpSuppressed = 'true'; trigger.focus({ preventScroll: true }); }
  }
}

function clearRewardNotice() {
  celebrations.clear();
}

function celebrateReward(result) {
  showStarChange(result?.stars);
  celebrations.celebrate(result);
}

function showAbout() {
  openDialog('关于小兔学习乐园', `
    <p class="dialog-intro">专为小学生准备的一方学习小天地。没有广告，不需要注册，按照自己的节奏慢慢学。</p>
    <h3>拼音与教学音频</h3>
    <p>拼音包含 23 个声母、24 个韵母和 16 个整体认读音节，采用小学常见分类。</p>
    <p>拼音录音主要来自 <a href="https://github.com/hugolpz/audio-cmn" target="_blank" rel="noopener">audio-cmn</a>，少量来自 <a href="https://commons.wikimedia.org/wiki/File:Zh-m%C3%A1.ogg" target="_blank" rel="noopener">Wikimedia Commons</a> 和<a href="https://www.open.edu/openlearn/mod/oucontent/view.php?id=106435&amp;section=1.1" target="_blank" rel="noopener">英国开放大学 OpenLearn</a>。</p>
    <p>古诗朗读和部分拼音读音由<a href="https://support.microsoft.com/zh-cn/accessibility/windows/narrator/appendix-a-supported-languages-and-voices" target="_blank" rel="noopener">微软慧慧</a>语音合成，英语音频使用 <a href="https://github.com/mrcraked/WordAudio" target="_blank" rel="noopener">WordAudio</a> 和 <a href="https://gtts.readthedocs.io/en/stable/" target="_blank" rel="noopener">gTTS</a> 生成。</p>
    <p><a href="${publicAsset('/audio/ATTRIBUTION.md')}" target="_blank" rel="noopener">查看音频来源与署名说明</a></p>
    <h3>使用小提醒</h3>
    <p>首次听音需要点击喇叭。跟着录音自己读一读即可，本应用不会录音，也不会自动评价你的发音。</p>
    <p>页面风格参考 <a href="https://bunnyland.app/" target="_blank" rel="noopener">Bunny Math</a>，插画与练习界面为本项目绘制。</p>`);
}

function changeMode(id, group, tonePractice = false) {
  if (!modes.some(mode => mode.id === id)) return;
  if (id !== 'favorites' && (studyModes.includes(id) || id === 'tones')) pinyinLearningMode = id;
  if (id === 'mistakes' && !state.mistakes.length) return;
  halt();
  state.modeGroups ||= {};
  state.modeGroups[state.mode] = state.group;
  state.mode = id;
  state.subject = 'chinese';
  state.features.chinese = 'pinyin';
  state.group = group || state.modeGroups[id] || 'all';
  if (id === 'tones') state.tonePractice = tonePractice;
  state.settings.continuous = false;
  if (id === 'mistakes' && state.sessions[key()]?.finished) delete state.sessions[key()];
  closeDialog();
  render();
}

function startPinyinSection(category, order = state.mode) {
  if (category === 'tones') {
    halt();
    state.tonePractice = true;
    render();
    return;
  }
  if (order !== 'sequence' && order !== 'random') return;
  state.modeGroups ||= {};
  state.modeGroups['section-practice-return'] = order;
  changeMode('section-practice', category);
}

function returnToPinyinStudy() {
  if (state.mode === 'section-practice') {
    const order = state.modeGroups?.['section-practice-return'];
    changeMode(order === 'random' ? 'random' : 'sequence', state.group);
  } else if (state.mode === 'tones') {
    halt();
    state.tonePractice = false;
    render();
  } else changeMode(pinyinLearningMode);
}

function selectPinyinCategory(category) {
  const order = state.mode === 'section-practice' ? state.modeGroups['section-practice-return']
    : ['sequence', 'random'].includes(state.mode) ? state.mode : pinyinLearningMode;
  const learningMode = order === 'random' ? 'random' : 'sequence';
  const practice = state.bookPages[`pinyin/${category}`] === 'practice';
  if (category === 'tones') changeMode('tones', undefined, practice);
  else if (practice) startPinyinSection(category, learningMode);
  else changeMode(learningMode, category);
}

async function playCurrent(continuous = false) {
  const item = currentItem();
  if (!item) return;
  const token = ++continuousToken;
  const success = await playAudio(pinyinCardAudio(item), state.settings.slow);
  if (continuous && success && token === continuousToken && state.settings.continuous) {
    const value = session();
    if (value.index < value.ids.length - 1) {
      setTimeout(() => {
        if (token !== continuousToken || !state.settings.continuous) return;
        value.index++;
        render();
        playCurrent(true);
      }, 700);
    } else { state.settings.continuous = false; render(); toast('这一轮听完啦，真棒！'); }
  } else if (!success && continuous && token === continuousToken) { state.settings.continuous = false; render(); }
}

function addMistake(question) {
  const existing = state.mistakes.find(item => item.question.id === question.id);
  if (existing) { existing.attempts++; existing.time = Date.now(); }
  else state.mistakes.push({ question, attempts: 1, time: Date.now() });
}

function playQuestionParts(question) {
  void playAudio(pinyinBlendAudio(question.parts), state.settings.slow);
}

function trackPinyinAnswer(result, review = false) {
  rememberPracticeAnswer(state, result);
  if (!result?.first || result.skipped) return;
  if (!result.correct) addMistake(result.question);
  else if (review) state.mistakes = state.mistakes.filter(entry => entry.question.id !== result.question.id);
}

function submitAnswer(answer) {
  const round = session();
  const result = recordAnswer(round, answer);
  if (!result) return;
  halt();
  const reviewed = result.first && result.correct && state.mode === 'mistakes' && state.mistakes.some(entry => entry.question.id === result.question.id);
  trackPinyinAnswer(result, state.mode === 'mistakes');
  const reward = grantRewards(state, { type: 'answer', ...result, reviewed });
  const roundReward = settlePinyinPractice(round);
  if (result.correct) chime(state.settings.effects);
  render();
  celebrateReward(mergeRewardResults(reward, roundReward));
}

function settlePinyinPractice(round) {
  if (!completeSequentialPractice(round)) return null;
  const history = { time: round.finishedAt, name: currentMode().name, category: pinyinPracticeCategory(key()), ...roundStats(round) };
  return grantSequentialPractice(state, round, history, state.mode);
}

function restart() {
  halt();
  if (state.mode === 'match') state.sessions[key()] = createMatchRound();
  else delete state.sessions[key()];
  state.settings.continuous = false;
  closeDialog();
  render();
  focusLearningActivity();
}

function settleMatch(value) {
  if (!markPracticeCompleted(value)) return null;
  const { total, correct, skipped } = practiceResults(value.groups.map(group => matchQuestionId(group.pairs)), matchResponses(value));
  state.history.push({ time: value.finishedAt, name: '拼音配对', category: 'words', total, correct, skipped });
  return grantRewards(state, { type: 'round', mode: 'match', name: '拼音配对', total, answered: total - skipped }, new Date(value.finishedAt));
}

function resolveMatch(value, skipped = false) {
  const group = value.groups[value.index];
  if (group.errors || group.skipped) return null;
  if (skipped) { group.skipped = true; value.left = null; }
  else group.errors = [...value.wrong];
  const reward = skipped ? null : rewardMatchAnswer(group);
  const settlement = matchResponses(value).every(Boolean) ? settleMatch(value) : null;
  return mergeRewardResults(reward, settlement);
}

function rewardMatchAnswer(group) {
  const question = { id: matchQuestionId(group.pairs), display: '拼音配对' };
  rememberPracticeAnswer(state, { first: true, correct: group.errors.length === 0, question });
  return grantRewards(state, { type: 'answer', question, correct: true });
}

function completeMatchQuestion(value) {
  const group = value.groups[value.index];
  return value.matched.length === group.pairs.length ? resolveMatch(value) : null;
}

function finishStudy() {
  const value = session();
  const nextGroup = nextStudyGroup(state.mode, state.group);
  halt();
  state.settings.continuous = false;
  render();
  openDialog('这一站，顺利到达！', `<div class="study-complete">${bunny()}<h3>认真学习的你，真棒！</h3><p>这一轮共有 ${value.ids.length} 个朋友。${nextGroup ? `接下来，去认识${nextGroup.name}吧。` : '当前玩法的内容已经到最后一节啦，可以再练一轮。'}</p><div class="dialog-actions">${button('restart-now', state.mode === 'random' ? '重新洗牌学习' : '再学一遍', 'refresh', 'outline-button')}${nextGroup ? button('next-section', `下一节：${nextGroup.name}`, 'chevron', 'solid-button') : button('mode', '试试听音练习', 'headphones', 'solid-button', 'data-id="listen"')}</div></div>`);
}

function advanceStudy() {
  const value = session();
  halt();
  if (value.index === value.ids.length - 1) {
    if (currentItem()?.type === 'basic') { state.settings.continuous = false; render(); }
    else finishStudy();
    return;
  }
  value.index++;
  render();
  if (state.settings.continuous) playCurrent(true);
}

function changeScope(field, value) {
  halt();
  state.settings.continuous = false;
  state[field] = value;
  render();
}

function handleAction(event) {
  const target = event.target.closest('[data-action]') || event.target.closest('.reward-card')?.querySelector('[data-action="reward-detail"]');
  if (!target || target.disabled) return;
  const action = target.dataset.action;
  if (action === 'farm-open') {
    if (farmPage) { closeDialog(false); return; }
    farmReturnFocus = dialog.contains(target) ? '.star-counter' : '.my-menu-toggle';
    if (dialog.open) closeDialog(false);
    history.pushState({ farmFromLearning: true }, '', '#farm');
    syncPageFromLocation();
    return;
  }
  if (action === 'farm-exit') {
    if (history.state?.farmFromLearning) history.back();
    else {
      history.replaceState(null, '', `${location.pathname}${location.search}`);
      syncPageFromLocation();
    }
    return;
  }
  if (action.startsWith('farm-')) { farmView.handle(target); return; }
  if (libraryDetail && dialog.classList.contains('review-card-dialog') && dialog.contains(target)) { handleLibraryCardAction(target); return; }
  if (action === 'review-round-errors') {
    const ids = JSON.parse(decodeURIComponent(target.dataset.ids));
    const items = ids.map(id => libraryItem(`${state.subject}/${target.dataset.feature}/question/${id}`, state, topicById)).filter(Boolean);
    openLibraryCard(items, { ...target.dataset }, '错题复习');
    return;
  }
  if (action === 'library-open' && Object.hasOwn(libraryTitles, target.dataset.id)) {
    setLibraryPage(target.dataset.id, target.dataset.feature, target.dataset.section);
    return;
  }
  if (action === 'library-exit') { setLibraryPage(null); return; }
  if (action === 'library-filter' && libraryPage) {
    const { filter, id } = target.dataset;
    if (!Object.hasOwn(libraryFilters, filter)) return;
    if (libraryFilters[filter] === id) target.closest('.nav-picker').open = false;
    else {
      libraryFilters[filter] = id;
      if (filter === 'subject') libraryFilters.feature = 'all';
      if (filter === 'subject' || filter === 'feature') libraryFilters.section = 'all';
      render();
    }
    app.querySelector(`#library-filter-${filter}`)?.focus({ preventScroll: true });
    return;
  }
  if (action === 'library-item') {
    const item = libraryItem(decodeURIComponent(target.dataset.ref), state, topicById);
    if (item) openLibraryCard([item], { ...target.dataset });
    return;
  }
  if (action === 'library-review-group') {
    const entries = libraryItems('mistakes', state, learningTopics, topicById).filter(item => item.feature === target.dataset.id
      && (libraryFilters.section === 'all' || item.section === libraryFilters.section));
    openLibraryCard(entries.slice(0, reviewBatchSize), { ...target.dataset });
    return;
  }
  if (action === 'library-review-due') {
    openLibraryCard(duePhonicsItems(state, topicById).slice(0, reviewBatchSize), { ...target.dataset }, '到期复习');
    return;
  }
  if (action === 'toggle-content-favorite') {
    const ref = decodeURIComponent(target.dataset.ref);
    const item = libraryItem(ref, state, topicById);
    if (!item) return;
    toggleSaved(item);
    render();
    return;
  }
  if (action === 'ct-draft') return;
  if (['en-play', 'en-stop', 'en-study-text'].includes(action)) {
    const topic = activeTopic();
    if (topic?.subject !== 'english') return;
    const progress = state.topics[topic.id];
    const round = progress.view === 'quiz' ? progress.round : null;
    const question = round?.questions[round.index];
    halt();
    if (action === 'en-play') {
      const listeningRound = question?.clip?.id === target.dataset.id && !round.revealed ? round : null;
      englishAudio.play(target.dataset.id, state.settings.slow, listeningRound, render);
    }
    if (action === 'en-study-text' && question?.clip) {
      englishAudio.forget();
      const lesson = topic.lessons.find(item => (item.clip || item.word)?.id === question.clip.id);
      if (lesson) Object.assign(progress, { lessonId: lesson.id, category: lesson.category });
      progress.view = 'learn';
      render();
      app.querySelector('#main-content').focus({ preventScroll: true });
    }
    return;
  }
  if (['ct-poem-play', 'ct-poem-stop'].includes(action)) {
    const topic = activeTopic();
    const topicState = topic && state.topics[topic.id];
    const lesson = topic?.lessons.find(item => item.id === topicState.lessonId);
    halt();
    if (topicState?.view === 'learn' && lesson?.poem && action !== 'ct-poem-stop') {
      void poetryAudio.play(lesson.poem.audioId, state.settings.slow);
    }
    return;
  }
  if (action.startsWith('ct-')) {
    const topic = activeTopic();
    if (!topic) return;
    const round = state.topics[topic.id].round;
    if (topic.subject === 'english' && ['ct-answer', 'ct-skip'].includes(action) && round?.questions[round.index]?.clip && !englishAudio.heard(round)) return;
    halt();
    const result = handleTopicAction(state, topic, action, target.dataset);
    render();
    if (['ct-start', 'ct-learn', 'ct-advance'].includes(action)) focusLearningActivity();
    if (result.correct) chime(state.settings.effects);
    celebrateReward(result.reward);
    return;
  }
  if (action.startsWith('hz-')) {
    if (state.subject !== 'chinese' || state.features.chinese !== 'hanzi-structure') return;
    halt();
    const result = handleHanziAction(state, action, target.dataset);
    render();
    if (['hz-start', 'hz-learn', 'hz-advance'].includes(action)) focusLearningActivity();
    if (result.correct) chime(state.settings.effects);
    celebrateReward(result.reward);
    return;
  }
  if (action.startsWith('ph-') && isPhonics()) { if (dialog.open) closeDialog(); phonics.handle(target); return; }
  if (action === 'close-dialog') { dismissDialog(); return; }
  if (action === 'settings' || action === 'menu-settings') { showSettings(); return; }
  if (action === 'export-backup') { exportBackup(); return; }
  if (action === 'choose-backup') { dialog.querySelector('#backup-file')?.click(); return; }
  if (action === 'confirm-import') { importBackup(); return; }
  if (action === 'about') { showAbout(); return; }
  if (action === 'profile') { showProfile(); return; }
  if (action === 'edit-nickname') { showNickname(); return; }
  if (action === 'nickname-back') { returnFromNickname(); return; }
  if (action === 'reward-rules') { showRewardRules(); return; }
  if (farmDebugEnabled && action === 'claim-farm-test-stars' && dialog.classList.contains('reward-rules-dialog') && dialog.contains(target)) {
    claimFarmStars();
    return;
  }
  if (action === 'reward-collection') {
    const fromNotice = rewardDetailReturn?.origin === 'notice' && rewardDetailReturn.id === target.dataset.id;
    highlightedRewardId = target.dataset.id || '';
    showRewardCollection(target.dataset.id, { fromNotice });
    return;
  }
  if (action === 'reward-filter' || action === 'reward-series') {
    const id = target.dataset.id;
    if (target.getAttribute('aria-pressed') === 'false') highlightedRewardId = '';
    if (action === 'reward-filter' && Object.hasOwn(collectionNames, id)) rewardFilter = id;
    if (action === 'reward-series' && Object.hasOwn(rewardSeries, id)) worldFilter = id;
    showRewardCollection();
    dialog.querySelector(`[data-action="${action}"][data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (action === 'claim-reward') {
    const id = target.dataset.id;
    const before = structuredClone(state.rewards);
    if (claimReward(state.rewards, id)) {
      if (!persist()) {
        state.rewards = before;
        toast('暂时无法保存领取结果，请稍后再试。');
        return;
      }
      const scroll = rewardScrollContainer().scrollTop;
      render();
      showRewardCollection();
      rewardScrollContainer().scrollTop = scroll;
      dialog.querySelector(`.reward-preview-trigger[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
    }
    return;
  }
  if (action === 'reward-help') { showRewardHelp(target.dataset.id, target.dataset.rewardId); return; }
  if (action === 'reward-help-back') { returnFromRewardHelp(); return; }
  if (action === 'reward-help-previous') { returnToPreviousRewardHelp(); return; }
  if (action === 'resume-round-length') {
    const select = target.closest('.round-settings').querySelector('select');
    select.value = target.dataset.length;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  if (action === 'reward-detail') { showRewardDetail(target.dataset.id); return; }
  if (action === 'equipped-reward-preview') { if (state.rewards.unlocks[target.dataset.id]) showRewardDetail(target.dataset.id); return; }
  if (action === 'equip-reward') {
    const id = target.dataset.id;
    if (!equipReward(state.rewards, id)) return;
    const scroll = rewardScrollContainer().scrollTop;
    render();
    if (dialog.classList.contains('reward-detail-dialog')) {
      const actions = target.parentElement;
      const reward = rewardCatalog.find(item => item.id === id);
      actions.innerHTML = rewardEquipButton(id, state.rewards.equipped[rewardDisplaySlot(reward)] === id);
      actions.firstElementChild.focus({ preventScroll: true });
    } else {
      showRewardCollection();
      rewardScrollContainer().scrollTop = scroll;
    }
    return;
  }
  if (action === 'mode') { changeMode(target.dataset.id); return; }
  if (action === 'pinyin-page') {
    if (target.dataset.id === 'learn') returnToPinyinStudy();
    else startPinyinSection(target.dataset.category);
    return;
  }
  if (action === 'pinyin-category') {
    selectPinyinCategory(target.dataset.id);
    return;
  }
  if (action === 'pinyin-order') { changeMode(state.mode === 'random' ? 'sequence' : 'random', state.group); return; }
  if (action === 'pinyin-section-practice') {
    startPinyinSection(target.dataset.id);
    focusLearningActivity();
    return;
  }
  if (action === 'pinyin-learn') { returnToPinyinStudy(); focusLearningActivity(); return; }
  if (action === 'toggle-tones') { halt(); state.tonePractice = !state.tonePractice; render(); focusLearningActivity(); return; }
  if (action === 'shuffle-favorites') { halt(); const value = session(); value.ids = shuffle(value.ids); value.index = 0; render(); toast('顺序打乱啦，来看看还认识谁。'); return; }
  if (action === 'subject') {
    if (!subjects.some(subject => subject.id === target.dataset.id)) return;
    if (farmPage || libraryPage) setLibraryPage(null);
    halt(); state.subject = target.dataset.id; mobileMenu = false; state.settings.continuous = false; render(); window.scrollTo({ top: 0, behavior: 'instant' }); return;
  }
  if (action === 'collapse') {
    if (window.matchMedia('(max-width: 760px)').matches) mobileMenu = false;
    else state.collapsed = !state.collapsed;
    render(); return;
  }
  if (action === 'mobile-menu') { mobileMenu = !mobileMenu; render(); return; }
  if (action === 'feature') { state.features[state.subject] = target.dataset.id; halt(); state.settings.continuous = false; render(); window.scrollTo({ top: 0, behavior: 'instant' }); return; }
  if (action === 'map-group') {
    const category = target.dataset.id;
    if (category === 'all' || learningGroups(state.mode).some(group => group.id === category)) {
      if (['sequence', 'random'].includes(state.mode)) selectPinyinCategory(category);
      else {
        if (state.mode === 'challenge') state.wordScope = 'all';
        changeScope('group', category);
      }
    }
    return;
  }
  if (action === 'map-all' && state.mode === 'challenge') { state.wordScope = 'all'; changeScope('group', 'all'); return; }
  if (action === 'map-confusion') { if (target.dataset.id === 'all' || Object.hasOwn(confusionSets, target.dataset.id)) changeScope('confusion', target.dataset.id); return; }
  if (action === 'map-word-scope') {
    if (availableWordScopes().some(scope => scope.id === target.dataset.id)) {
      if (state.mode === 'challenge') state.group = 'all';
      changeScope('wordScope', target.dataset.id);
    }
    return;
  }
  if (action === 'next-section') {
    const nextGroup = nextStudyGroup(state.mode, state.group);
    if (!nextGroup) return;
    halt(); state.group = nextGroup.id; state.settings.continuous = false;
    delete state.sessions[key()];
    closeDialog(); render(); return;
  }
  if (action === 'restart-now') { restart(); return; }
  if (action === 'reset-confirm') { showResetConfirmation(); return; }
  if (action === 'reset-all') {
    try {
      const cleared = defaultState();
      initializeRewards(cleared);
      saveState(localStorage, cleared);
      clearMigrationSource(localStorage);
      halt();
      celebrations.clear();
      clearTimeout(starDeltaTimer);
      starDelta = 0;
      state = cleared;
      phonics.reset(state.phonics);
      state.features.english = 'phonics';
      storageReadFailed = false;
      closeDialog();
      render();
      toast('记录已清空，可以重新出发啦。');
    } catch {
      toast('暂时无法清空本机记录，请检查浏览器存储权限。');
    }
    return;
  }
  if (action === 'sound') { continuousToken++; playAudio({ sound: target.dataset.sound, recording: target.dataset.recording }, state.settings.slow); return; }
  if (action === 'word-sound') { continuousToken++; const item = vocabulary.find(entry => entry.text === target.dataset.word); playAudio({ word: target.dataset.word, sounds: item?.sounds }, state.settings.slow); return; }
  if (studyModes.includes(state.mode)) {
    const value = session();
    const item = currentItem();
    if (!item) return;
    if (action === 'play-current') { playCurrent(state.settings.continuous); return; }
    if (action === 'continuous') { state.settings.continuous = !state.settings.continuous; halt(); render(); if (state.settings.continuous) playCurrent(true); return; }
    if (action === 'favorite') { if (state.mode === 'favorites') { halt(); state.settings.continuous = false; } state.favorites = state.favorites.includes(item.id) ? state.favorites.filter(id => id !== item.id) : [...state.favorites, item.id]; render(); return; }
    if (action === 'known') { if (!state.known.includes(item.id)) { state.known.push(item.id); chime(state.settings.effects); } const reward = grantRewards(state, { type: 'recognize', item }); advanceStudy(); celebrateReward(reward); return; }
    if (action === 'practice-later') { state.known = state.known.filter(id => id !== item.id); if (!state.favorites.includes(item.id)) state.favorites.push(item.id); toast('已放进收藏夹，下次再一起练。'); advanceStudy(); return; }
    if (action === 'finish-study') { finishStudy(); return; }
    if (['next', 'previous', 'jump'].includes(action)) {
      halt();
      value.index = action === 'jump' ? Number(target.dataset.index) : Math.max(0, Math.min(value.ids.length - 1, value.index + (action === 'next' ? 1 : -1)));
      render();
      if (state.settings.continuous) playCurrent(true);
      return;
    }
  }
  if (state.mode === 'match') {
    const value = session();
    if (value.finished) return;
    if (action === 'finish-match') {
      const reward = settleMatch(value);
      value.finished = true;
      render();
      focusLearningActivity();
      celebrateReward(reward);
      return;
    }
    if (action === 'match-question') {
      const index = Number(target.dataset.index);
      if (Number.isInteger(index) && value.groups[index]) { openMatchQuestion(value, index); render(); }
      return;
    }
    if (action === 'match-skip' || action === 'next-match-question') {
      const reward = resolveMatch(value, true);
      if (action === 'next-match-question') {
        const next = nextSequentialQuestion({ index: value.index, questions: value.groups, responses: matchResponses(value) });
        if (next >= 0) openMatchQuestion(value, next);
        else value.finished = true;
      }
      render();
      focusLearningActivity();
      celebrateReward(reward);
      return;
    }
    if (value.groups[value.index].skipped || value.groups[value.index].errors) return;
    if (action === 'match-left') { selectMatch(value, action, target.dataset.id); render(); return; }
    if (action === 'match-right') {
      const result = selectMatch(value, action, target.dataset.id);
      if (!result) { toast('先点左边的汉字，再选拼音哦。'); return; }
      const item = allItems.find(entry => entry.id === result.left);
      const questionId = `match:${item.id}`;
      if (result.correct) {
        const question = { id: questionId, display: item.text };
        trackPinyinAnswer({ first: result.first, correct: true, question });
        chime(state.settings.effects);
      }
      else {
        const options = value.right.map(id => allItems.find(entry => entry.id === id).pinyin);
        trackPinyinAnswer({ first: result.first, correct: false, question: { id: questionId, kind: 'hanzi', prompt: '给这个字词找到正确的拼音', display: item.text, answer: item.pinyin, options, explanation: `${item.text}，读作 ${item.pinyin}。`, itemId: item.id, audio: pinyinCardAudio(item) } });
        toast('这两个还不是一对，再找找看。');
      }
      const reward = result.correct ? completeMatchQuestion(value) : null;
      render();
      celebrateReward(reward);
      return;
    }
  }
  if (!studyModes.includes(state.mode) && state.mode !== 'match' && (state.mode !== 'tones' || state.tonePractice)) {
    const round = session();
    if (round.finished) return;
    const question = round.questions[round.index];
    if (!question) return;
    if (action === 'answer') { submitAnswer(target.dataset.value); return; }
    if (action === 'skip') { submitAnswer(null); return; }
    if (action === 'play-question') { continuousToken++; playAudio(pinyinQuestionAudio(question), state.settings.slow); return; }
    if (action === 'play-parts') { playQuestionParts(question); return; }
    if (action === 'pinyin-question') { halt(); visitQuestion(round, Number(target.dataset.index)); render(); return; }
    if (action === 'next-question') {
      halt();
      skipUnanswered(round);
      let reward = null;
      const next = nextSequentialQuestion(round);
      if (next < 0) {
        reward = settlePinyinPractice(round);
        round.finished = true;
      } else visitQuestion(round, next);
      render();
      focusLearningActivity();
      celebrateReward(reward);
      return;
    }
  }
}

document.addEventListener('click', event => {
  if (event.target.closest('.skip-link')) {
    event.preventDefault();
    app.querySelector('#main-content').focus();
    return;
  }
  if (!event.target.closest('.my-menu')) app.querySelector('.my-menu')?.removeAttribute('open');
  else if (event.target.closest('[data-action]')) app.querySelector('.my-menu')?.removeAttribute('open');
  if (farmPage) { handleAction(event); return; }
  const previous = event.target.closest('.learning-book');
  const tab = previous && event.target.closest('[role="tab"]');
  const action = event.target.closest('[data-action]');
  if (action || !previous) bookTabs.cancel();
  if (navigation.click(event)) return;
  const paired = previous?.querySelectorAll('[role="tab"]').length === 2;
  let page;
  if (paired) {
    const actionId = action?.dataset.action;
    if (tab) page = tab.dataset.id;
    else if (previous.dataset.page === 'learn' && ['ct-start', 'hz-start', 'pinyin-section-practice', 'ph-section-practice'].includes(actionId)) page = 'practice';
    else if (previous.dataset.page === 'practice' && (['ct-learn', 'hz-learn', 'pinyin-learn', 'toggle-tones'].includes(actionId)
      || actionId === 'ph-mode' && action.dataset.id === 'learn')) page = 'learn';
  }
  const selected = tab?.getAttribute('aria-selected') === 'true';
  if (page) {
    const category = `${state.features[state.subject]}/${previous.dataset.category}`;
    if (state.bookPages[category] !== page) {
      state.bookPages[category] = page;
      if (selected) persist();
    }
  }
  if (selected) {
    tab.focus({ preventScroll: true });
    return;
  }
  if (tab || page) bookTabs.turn(previous, { animate: state.settings.animations, update: () => handleAction(event), focusTab: Boolean(tab) });
  else handleAction(event);
});

document.addEventListener('input', event => {
  if (navigation.input(event)) return;
  if (event.target.dataset.action !== 'ct-draft') return;
  if (libraryDetail && dialog.contains(event.target)) {
    const { topic, feature } = currentLibraryItem();
    const preview = libraryDetail.lesson;
    const { activities } = state.topics[feature];
    updateTopicActivity(topic, preview, 'draft', event.target.value);
    updateTopicActivity(topic, { ...preview, activities }, 'draft', event.target.value);
    persist();
    return;
  }
  const topic = state.subject === 'chinese' ? topicById(state.features.chinese) : null;
  if (!topic) return;
  updateTopicActivity(topic, state.topics[topic.id], 'draft', event.target.value);
  persist();
});

document.addEventListener('change', event => {
  if (event.target.id === 'backup-file') { void readBackupFile(event.target); return; }
  const lengthScope = event.target.dataset.roundLength;
  if (lengthScope) {
    const length = Number(event.target.value);
    if (lengthScope === 'pinyin' && [5, 10, 20].includes(length)) {
      halt();
      if (state.mode === 'match') state.matchLength = length;
      else state.length = length;
    }
    else if (lengthScope === 'ct' && activeTopic() && practiceLengths.includes(length)) {
      const topic = activeTopic();
      const progress = state.topics[topic.id];
      halt();
      if (progress.round && startTopicRound(topic, progress, progress.round.scope, length, false)) progress.practiceLength = length;
    } else if (lengthScope === 'hz' && practiceLengths.includes(length)) {
      halt();
      if (state.hanzi.round && startHanziRound(state.hanzi, state.hanzi.round.scope, length, false)) state.hanzi.practiceLength = length;
    }
    else if (lengthScope !== 'phonics' || state.subject !== 'english' || !phonics.change(event.target)) return;
    if (lengthScope !== 'phonics') render();
    const replacement = app.querySelector(`[data-round-length="${lengthScope}"]`);
    if (replacement) {
      replacement.closest('details').open = true;
      replacement.focus({ preventScroll: true });
    }
    return;
  }
  const field = event.target.dataset.setting;
  if (!field) return;
  halt();
  state.settings.continuous = false;
  if (['slow', 'showPinyin', 'effects', 'animations'].includes(field)) state.settings[field] = event.target.checked;
  render();
});

document.addEventListener('submit', event => {
  if (event.target.id === 'review-spelling-form' && libraryDetail) {
    event.preventDefault();
    const answer = new FormData(event.target).get('spelling')?.trim().toLowerCase();
    if (answer) submitLibraryAnswer(answer);
    return;
  }
  if (event.target.id === 'ph-spelling-form' && isPhonics()) { phonics.submitForm(event); return; }
  if (event.target.id !== 'nickname-form') return;
  event.preventDefault();
  const input = dialog.querySelector('#nickname');
  const nickname = normalizeNickname(input.value);
  if (!nickname) {
    input.setAttribute('aria-invalid', 'true');
    dialog.querySelector('#nickname-error').textContent = '请输入 1–12 个字符的昵称。';
    input.focus();
    return;
  }
  state.nickname = nickname;
  render();
  returnFromNickname();
  toast('记住你的新昵称啦！');
});

document.addEventListener('input', event => {
  if (event.target.id === 'review-spelling-input' && libraryDetail) {
    const { question } = currentLibraryItem();
    libraryDetail.round.drafts[question.id] = event.target.value;
    syncPhonicsSpellingControls(event.target, question);
  } else if (isPhonics()) phonics.input(event.target);
});

function syncPageFromLocation() {
  const page = pageFromHash();
  const nextFarmPage = location.hash === '#farm';
  if (nextFarmPage === farmPage && (nextFarmPage || page === libraryPage)) return;
  if (dialog.open) closeDialog(false);
  halt();
  state.settings.continuous = false;
  const leavingFarm = farmPage;
  farmPage = nextFarmPage;
  mobileMenu = false;
  if (nextFarmPage) clearRewardNotice();
  if (leavingFarm) farmView.dispose();
  if (!farmPage && page !== libraryPage) {
    libraryPage = page;
    libraryFilters = defaultLibraryFilters();
  }
  render();
  if (leavingFarm || nextFarmPage) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    const returnTarget = leavingFarm && farmReturnFocus && app.querySelector(farmReturnFocus);
    (returnTarget || app.querySelector('#main-content'))?.focus({ preventScroll: true });
  }
}

window.addEventListener('popstate', syncPageFromLocation);
window.addEventListener('hashchange', syncPageFromLocation);

document.addEventListener('keydown', event => {
  if (!farmPage && navigation.keydown(event)) return;
  if (event.key === 'Escape' && app.querySelector('.my-menu[open]')) { app.querySelector('.my-menu').removeAttribute('open'); app.querySelector('.my-menu-toggle').focus(); return; }
  if (event.key === 'Escape' && mobileMenu && !dialog.open) { mobileMenu = false; render(); }
  if (farmPage) { farmView.keydown(event); return; }
  if (bookTabs.keydown(event)) return;
  if (dialog.open || libraryPage || event.target.closest('input, select, textarea, button, a, summary')) return;
  if (state.subject === 'chinese' && state.features.chinese !== 'hanzi-structure' && !topicById(state.features.chinese) && studyModes.includes(state.mode) && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    const value = session();
    const next = value.index + (event.key === 'ArrowRight' ? 1 : -1);
    if (next >= 0 && next < value.ids.length) { event.preventDefault(); halt(); value.index = next; render(); }
  }
});

dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dismissDialog();
});
dialog.addEventListener('cancel', event => {
  if (event.target.id === 'backup-file') dialog.querySelector('[data-action="choose-backup"]').focus({ preventScroll: true });
  if (event.target !== dialog) return;
  event.preventDefault();
  dismissDialog();
});
mountRewardHover(app, '.garden-display .equipped-item', { enabled: rewardMotionEnabled });
document.addEventListener('visibilitychange', () => { if (document.hidden) { halt(); clearRewardNotice(); state.settings.continuous = false; persist(); } else { if (!dialog.open) render(); celebrations.resume(); } });
onAudioStatus((status, message) => {
  pinyinAudioStatus = status;
  const hasNote = updatePinyinAudioStatus(dialog.open ? dialog : app);
  if (status === 'loading' && !hasNote) toast(preparingPinyin, 0);
  else {
    const notice = document.querySelector('#toast');
    if (notice.textContent === preparingPinyin) {
      notice.classList.remove('visible');
      notice.textContent = '';
    }
    if (status === 'error') toast(message);
  }
});
state.settings.continuous = false;
render();
if (!storageAvailable) toast('历史记录暂时无法读取，你可以先继续练习。');
