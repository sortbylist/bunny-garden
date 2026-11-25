import { practiceLengths, practiceResults } from './chinese-practice.js';
import { bunny, icon } from './icons.js';
import { renderBookTabs } from './book-tabs.js';

export function learningCardFooter(prefix, { known, category, index, total, hasPractice = true, knownLabel = '我认识啦', confirmedLabel = '已经认识啦 ✓' }) {
  return `<div class="hz-actions mastery-actions"><button type="button" data-action="${prefix}-known" class="soft-button mint" aria-pressed="${known}">${icon('check')}${known ? confirmedLabel : knownLabel}</button></div>
    <div class="hz-actions hz-card-footer card-navigation"><button type="button" data-action="${prefix}-previous" class="outline-button previous" ${index === 0 ? 'disabled' : ''}>${icon('chevron')}上一个</button>${index === total - 1 ? hasPractice ? sectionPracticeButton(`${prefix}-start`, category, true) : '<span class="card-complete-label">本节完成</span>' : `<button type="button" data-action="${prefix}-next" class="outline-button">下一个${icon('chevron')}</button>`}</div>`;
}

export function sectionPracticeButton(action, category, primary = false) {
  return `<button type="button" data-action="${action}" data-id="${category}" class="${primary ? 'solid-button next' : 'soft-button section-practice-shortcut'}">${primary ? `本节练习${icon('chevron')}` : `${icon('pen')}本节练习`}</button>`;
}

export function learningBook({ action, category, page, paired = false, content }) {
  const pages = paired ? ['learn', 'practice'] : [page];
  return renderBookTabs({
    id: `book-${action}`, category, action, label: '学习与练习', selected: page, content,
    tabs: pages.map(id => ({ id, label: id === 'learn' ? '学习' : '练习' })),
  });
}

export function learningAnswerLabel(index, content) {
  const label = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[index] ?? index + 1;
  return `<span class="option-letter" aria-hidden="true">${label}</span><span class="option-content">${content}</span>`;
}

export function learningPosition(index, total, { practice = false } = {}) {
  if (!total) return '';
  return `<span class="card-position learning-position" aria-label="当前${practice ? '练习' : '学习'}位置">第 <b>${index + 1}</b> / ${total} ${practice ? '题' : '项'}</span>`;
}

export function practiceNext(action, { last, ready, finish = '查看本轮结果' }) {
  const label = last ? (ready ? finish : `跳过并${finish}`) : (ready ? '下一题' : '先跳过');
  return `<button type="button" data-action="${action}" class="solid-button next">${label}${icon('chevron')}</button>`;
}

export function practiceReveal(action, disabled = false) {
  return `<button type="button" data-action="${action}" class="text-button" ${disabled ? 'disabled' : ''}>看答案</button>`;
}

export function practiceLearningLink(action, id = '') {
  return `<button type="button" data-action="${action}" ${id ? `data-id="${id}"` : ''} class="text-button">回到学习</button>`;
}

const resultArt = [
  () => `<div class="result-star">${icon('star')}</div>`,
  () => bunny(),
  () => `<div class="result-star result-sprout">${icon('sprout')}</div>`,
];
const resultMessages = ['这一轮完成啦！', '认真练习的你，真棒！', '今天又向前走了一步！'];

export function practiceResult({ feature, ids, responses, seed = 0, back, restart, note = '' }) {
  const { total, correct, wrongIds, skipped } = practiceResults(ids, responses);
  const variant = Number.isFinite(seed) ? Math.floor(Math.abs(seed % 1) * 9) : 0;
  const title = skipped === total ? '这轮先到这里，下次再试试' : resultMessages[Math.floor(variant / 3)];
  const review = wrongIds.length ? `<button type="button" data-action="review-round-errors" data-feature="${feature}" data-ids="${encodeURIComponent(JSON.stringify(wrongIds))}" class="outline-button">${icon('notebook')}复习本轮错题</button>` : '';
  const again = `<button type="button" data-action="${restart.action}" ${restart.id ? `data-id="${restart.id}"` : ''} ${restart.disabled ? 'disabled' : ''} class="solid-button">${icon('refresh')}再练一轮</button>`;
  return `<section class="quiz-card result-card" aria-label="本轮练习结果">
    <div class="result-art" aria-hidden="true">${resultArt[variant % 3]()}</div><h3 data-activity-heading tabindex="-1">${title}</h3>
    <div class="result-stats"><div><b>${total}</b><span>本轮题目</span></div><div><b>${correct}</b><span>答对题目</span></div><div><b>${wrongIds.length}</b><span>答错题目</span></div></div>
    ${skipped ? `<p class="review-summary">还有 ${skipped} 题未作答，下次可以接着练。</p>` : ''}${note ? `<p class="review-summary">${note}</p>` : ''}
    <div class="result-actions">${again}${review}${back}</div>
  </section>`;
}

export function focusLearningActivity() {
  document.querySelector('#main-content [data-activity-heading]')?.focus();
}

export function learningTokenClass(value) {
  const text = String(value ?? '').trim();
  if (!text || /[。！？；，：、,.!?;:\n]/u.test(text)) return '';
  if ([...text].length > 8 && !/^[a-z]+(?:['’-][a-z]+)?$/iu.test(text)) return '';
  return [...text].length === 1 ? ' learning-token learning-glyph' : ' learning-token';
}

export function favoriteButton(action, saved, ref = '') {
  return `<button type="button" data-action="${action}" ${ref ? `data-ref="${encodeURIComponent(ref)}" ` : ''}class="soft-button learning-favorite" aria-label="收藏" aria-pressed="${saved}">${icon('heart')}${saved ? '已收藏' : '收藏'}</button>`;
}

export function roundSettings(field, length, choices, resumeLength) {
  return `<details class="lesson-details round-settings"><summary>练习设置</summary><label>每轮题数<select data-round-length="${field}">${choices.map(value => `<option value="${value}" ${value === length ? 'selected' : ''}>${value} 题</option>`).join('')}</select></label><small>切换题数会切换到对应题量的练习。</small>${resumeLength ? `<button type="button" class="outline-button" data-action="resume-round-length" data-length="${resumeLength}">继续上次练习 · ${resumeLength} 题</button>` : ''}</details>`;
}

export function learningTools(prefix, state) {
  if (state.view !== 'quiz') return '';
  const resumeLength = practiceLengths.find(length => {
    const round = state.rounds?.[`${state.round?.scope}:${length}`];
    return length !== state.practiceLength && round && !round.finished && round.responses.some(Boolean);
  });
  return roundSettings(prefix, state.practiceLength, practiceLengths, resumeLength);
}
