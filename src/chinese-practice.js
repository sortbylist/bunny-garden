export const practiceLengths = [10, 20, 30];

export function markPracticeCompleted(round, time = Date.now()) {
  if (round.finished || Number.isFinite(round.finishedAt)) return false;
  round.finishedAt = time;
  return true;
}

export function completeSequentialPractice(round) {
  return round.questions.length > 0 && round.questions.every((_, index) => round.responses[index]) && markPracticeCompleted(round);
}

export function nextSequentialQuestion(round) {
  const later = round.questions.findIndex((_, index) => index > round.index && !round.responses[index]);
  return later >= 0 ? later : round.questions.findIndex((_, index) => index < round.index && !round.responses[index]);
}

export function switchPracticeRound(state, scope, length, create, restart = false) {
  const rounds = state.rounds ||= {};
  const key = `${scope}:${length}`;
  const existing = rounds[key];
  const round = !restart && existing ? existing : create();
  if (!round) return false;
  rounds[key] = round;
  state.round = round;
  state.view = 'quiz';
  return true;
}

export function restorePracticeRounds(state, saved, normalizeRound, poolSize) {
  for (const [key, value] of Object.entries(saved.rounds || {})) {
    const length = Number(key.split(':').at(-1));
    if (!practiceLengths.includes(length) || key !== `${value?.scope}:${length}` || value.questions?.length > length) continue;
    const round = normalizeRound(value);
    if (round) state.rounds[key] = round;
  }
  if (!state.round) return;
  const { scope, questions } = state.round;
  const available = poolSize(scope);
  const expected = Math.min(state.practiceLength, available);
  if (!saved.rounds && scope !== 'review' && questions.length !== expected) {
    const original = practiceLengths.find(length => Math.min(length, available) === questions.length);
    if (original) state.practiceLength = original;
  }
  if (questions.length <= state.practiceLength) state.rounds[`${scope}:${state.practiceLength}`] = state.round;
}

export function selectPractice(pool, categories, length, correctIds, randomize, categoryOf = item => item.category) {
  const correct = new Set(correctIds);
  const shuffled = randomize(pool);
  const priority = shuffled.filter(item => !correct.has(item.id));
  const mastered = shuffled.filter(item => correct.has(item.id));
  const spread = items => {
    const representatives = randomize(categories.map(category => items.find(item => categoryOf(item) === category)).filter(Boolean));
    const covered = new Set(representatives);
    return [...representatives, ...items.filter(item => !covered.has(item))];
  };
  return randomize([...spread(priority), ...spread(mastered)].slice(0, length));
}

export function rememberPracticeAnswer(state, result) {
  if (!result?.first || result.skipped) return;
  const id = result.question.id;
  state.practiceCorrect ||= [];
  if (result.correct) {
    if (!state.practiceCorrect.includes(id)) state.practiceCorrect.push(id);
  } else state.practiceCorrect = state.practiceCorrect.filter(value => value !== id);
}

export function recoverPracticeCorrect(rounds, mistakes) {
  const wrong = new Set(mistakes);
  return [...new Set(rounds.flatMap(round => round?.questions?.flatMap((question, index) =>
    round.responses?.[index]?.answer === question.answer && !wrong.has(question.id) ? [question.id] : []) || []))];
}

export function practiceResults(ids, responses) {
  const correct = ids.filter((id, index) => responses[index]?.correct).length;
  const wrongIds = ids.filter((id, index) => responses[index] && !responses[index].correct && !responses[index].skipped);
  return { total: ids.length, correct, wrongIds, skipped: ids.length - correct - wrongIds.length };
}
