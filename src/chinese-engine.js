import { shuffle, recordAnswer, roundStats, skipUnanswered, visitQuestion, restoreQuestionViews } from './engine.js';
import { dictionaryLookup } from './dictionary-data.js';
import { completeSequentialPractice, nextSequentialQuestion, practiceLengths, recoverPracticeCorrect, rememberPracticeAnswer, restorePracticeRounds, selectPractice, switchPracticeRound } from './chinese-practice.js';

export function topicDefaults(topic) {
  return { category: topic.categories[0].id, lessonId: topic.lessons[0].id, view: 'learn', known: [], mistakes: [], practiceCorrect: [], round: null, rounds: {}, activities: {}, lookup: { method: 'sound', selections: [] }, showPinyin: !['math', 'english'].includes(topic.subject), practiceLength: 10, practiceSeen: [] };
}

export function updateTopicActivity(topic, state, action, value) {
  const lesson = topic.lessons.find(item => item.id === state.lessonId);
  if (state.view !== 'learn' || !lesson?.activity) return;
  const activity = lesson.activity;
  const saved = state.activities[lesson.id] ||= { text: '', order: [], checked: false, showExample: false };
  if (lesson.reading && action === 'evidence') saved.showEvidence = saved.showEvidence !== true;
  if (lesson.poem) {
    saved.hidePoem = saved.hidePoem === true;
    if (action === 'recite') saved.hidePoem = !saved.hidePoem;
  }
  if (action === 'draft' && activity.type === 'write' && typeof value === 'string') saved.text = value.slice(0, 500);
  if (action === 'example') saved.showExample = !saved.showExample;
  if (activity.type !== 'order') return;
  const index = Number(value);
  if (action === 'pick' && Number.isInteger(index) && index >= 0 && index < activity.tokens.length && !saved.order.includes(index)) { saved.order.push(index); saved.checked = false; }
  if (action === 'undo') { saved.order.pop(); saved.checked = false; }
  if (action === 'clear') { saved.order = []; saved.checked = false; saved.showExample = false; }
  if (action === 'check' && saved.order.length === activity.tokens.length) saved.checked = true;
}

export function normalizeTopic(topic, saved) {
  const state = topicDefaults(topic);
  if (!saved || typeof saved !== 'object') return state;
  state.showPinyin = state.showPinyin && saved.showPinyin !== false;
  if (practiceLengths.includes(saved.practiceLength)) state.practiceLength = saved.practiceLength;
  state.practiceSeen = [...new Set(Array.isArray(saved.practiceSeen) ? saved.practiceSeen.filter(id => topic.questions.some(item => item.id === id)) : [])];
  if (topic.categories.some(item => item.id === saved.category)) state.category = saved.category;
  const lessons = topic.lessons.filter(item => item.category === state.category);
  state.lessonId = lessons.find(item => item.id === saved.lessonId)?.id || lessons[0].id;
  for (const [field, items] of [['known', topic.lessons], ['mistakes', topic.questions]]) {
    state[field] = [...new Set(Array.isArray(saved[field]) ? saved[field].filter(id => items.some(item => item.id === id)) : [])];
  }
  for (const lesson of topic.lessons.filter(item => item.activity)) {
    const entry = saved.activities?.[lesson.id];
    if (!entry || typeof entry !== 'object') continue;
    const order = lesson.activity.type === 'order' && Array.isArray(entry.order) ? [...new Set(entry.order.filter(index => Number.isInteger(index) && index >= 0 && index < lesson.activity.tokens.length))] : [];
    state.activities[lesson.id] = {
      text: typeof entry.text === 'string' ? entry.text.slice(0, 500) : '',
      order, checked: Boolean(entry.checked && order.length === lesson.activity.tokens?.length),
      showExample: entry.showExample === true,
      ...(lesson.poem ? { hidePoem: entry.hidePoem === true } : {}),
      ...(lesson.reading ? { showEvidence: entry.showEvidence === true } : {}),
    };
  }
  if (topic.id === 'dictionary') {
    const method = saved.lookup?.method === 'radical' ? 'radical' : 'sound';
    state.lookup = { method, selections: dictionaryLookup(method, saved.lookup?.selections).selections };
    if (saved.view === 'lookup') state.view = 'lookup';
  }
  state.round = normalizeTopicRound(topic, saved.round);
  restorePracticeRounds(state, saved, round => normalizeTopicRound(topic, round),
    scope => scope === 'all' ? topic.questions.length : topic.questions.filter(question => question.category === scope).length);
  state.practiceCorrect = Array.isArray(saved.practiceCorrect)
    ? [...new Set(saved.practiceCorrect.filter(id => topic.questions.some(item => item.id === id)))]
    : recoverPracticeCorrect([state.round, ...Object.values(state.rounds)], state.mistakes);
  if (saved.view === 'quiz' && state.round) state.view = 'quiz';
  return state;
}

function normalizeTopicRound(topic, round) {
  if (!round || !['all', 'review', ...topic.categories.map(item => item.id)].includes(round.scope) ||
      !Array.isArray(round.questions) || !round.questions.length || round.questions.length > 30 ||
      !Number.isInteger(round.index) || round.index < 0 || round.index >= round.questions.length ||
      !Array.isArray(round.responses) || new Set(round.questions.map(item => item?.id)).size !== round.questions.length) return null;
  const questions = [];
  for (const item of round.questions) {
    const canonical = topic.questions.find(question => question.id === item?.id);
    if (!canonical || (round.scope !== 'all' && round.scope !== 'review' && canonical.category !== round.scope)) return null;
    const options = Array.isArray(item.options) && item.options.length === canonical.options.length && new Set(item.options).size === canonical.options.length && item.options.every(option => canonical.options.includes(option)) ? [...item.options] : [...canonical.options];
    questions.push({ ...canonical, options });
  }
  const responses = questions.map((question, index) => {
    const response = round.responses[index];
    return response && (response.answer === null || question.options.includes(response.answer)) ? { answer: response.answer, correct: response.answer === question.answer, skipped: response.answer === null } : null;
  });
  const selected = questions[round.index].options.includes(round.selected) ? round.selected : null;
  const revealed = Boolean(round.revealed && responses[round.index] && (selected === questions[round.index].answer || round.selected === null));
  const views = restoreQuestionViews(round.views, questions, responses);
  return { scope: round.scope, questions, responses, index: round.index, selected, revealed, finished: Boolean(round.finished && responses.every(Boolean)), ...(Object.keys(views).length ? { views } : {}), ...(Number.isFinite(round.finishedAt) ? { finishedAt: round.finishedAt } : {}), resultSeed: Number.isFinite(round.resultSeed) ? round.resultSeed : 0 };
}

export function startTopicRound(topic, state, scope, length = state.practiceLength || 10, restart = true) {
  if (!['all', 'review', ...topic.categories.map(item => item.id)].includes(scope)) return false;
  const pool = topic.questions.filter(item => scope === 'all' || (scope === 'review' ? state.mistakes.includes(item.id) : item.category === scope));
  if (!pool.length) return false;
  return switchPracticeRound(state, scope, length, () => {
    const questions = selectPractice(pool, scope === 'all' ? topic.categories.map(item => item.id) : [], length, scope === 'review' ? [] : state.practiceCorrect, shuffle);
    return { scope, questions: questions.map(item => ({ ...item, options: shuffle(item.options) })), index: 0, responses: [], selected: null, revealed: false, finished: false, resultSeed: Math.random() };
  }, restart);
}

export function answerTopic(state, answer) {
  const round = state.round;
  if (state.view !== 'quiz' || !round || round.finished || (answer !== null && !round.questions[round.index].options.includes(answer))) return null;
  const result = recordAnswer(round, answer);
  if (!result) return null;
  const wasMistake = state.mistakes.includes(result.question.id);
  const reviewed = round.scope === 'review' && result.first && result.correct && wasMistake;
  rememberPracticeAnswer(state, result);
  if (result.first && !result.correct && !result.skipped && !wasMistake) state.mistakes.push(result.question.id);
  if (reviewed) state.mistakes = state.mistakes.filter(id => id !== result.question.id);
  return { ...result, reviewed };
}

export function advanceTopic(topic, state) {
  const round = state.round;
  if (state.view !== 'quiz' || !round || round.finished) return null;
  skipUnanswered(round);
  const next = nextSequentialQuestion(round);
  if (next >= 0) { visitQuestion(round, next); return null; }
  const history = settleTopicRound(topic, round);
  round.finished = true;
  return history;
}

export function settleTopicRound(topic, round) {
  if (!completeSequentialPractice(round)) return null;
  const stats = roundStats(round);
  const category = topic.categories.find(item => item.id === round.scope)?.id;
  return { time: round.finishedAt, name: `${topic.name}${round.scope === 'review' ? ' · 错题本' : ''}`, topicId: topic.id, category, ...stats };
}
