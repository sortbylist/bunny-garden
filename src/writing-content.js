import { defineTopic, choice } from './chinese-content.js';

export const writingStage = '第四阶段 · 表达与写作';

export function defineWritingTopic({ entries, oral = false, ...metadata }) {
  return defineTopic({
    ...metadata,
    stage: writingStage,
    lessons: entries.map(({ questions, sample, checklist, ...lesson }) => ({
      ...lesson,
      activity: {
        type: 'write', sample, checklist,
        label: oral ? '我的口头提纲（最多 500 字）' : '我的草稿（最多 500 字）',
        placeholder: oral ? '可以先说一遍，再记下想说的要点。' : '从一句话开始，再读一遍，补上需要的细节。',
      },
    })),
    questions: entries.flatMap(entry => entry.questions.map(([id, prompt, display, answer, distractors, explanation]) =>
      choice(`${entry.id}-${id}`, entry.category, prompt, answer, distractors, explanation, display))),
  });
}
