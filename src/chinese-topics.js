import { dictionaryTopic } from './dictionary-data.js';
import { vocabularyTopic } from './vocabulary-data.js';
import { relationsTopic } from './word-relations-data.js';
import { collocationTopic } from './collocations-data.js';
import { patternsTopic } from './word-patterns-data.js';
import { sentenceBuildingTopic } from './sentence-building-data.js';
import { punctuationTopic } from './punctuation-data.js';
import { sentencePatternsTopic } from './sentence-patterns-data.js';
import { sentenceRevisionTopic } from './sentence-revision-data.js';
import { vividExpressionTopic } from './vivid-expression-data.js';
import { similarCharactersTopic } from './similar-characters-data.js';
import { characterReadingsTopic } from './character-readings-data.js';
import { poetryTopic } from './poetry-data.js';
import { readingInformationTopic } from './reading-information-data.js';
import { readingContextTopic } from './reading-context-data.js';
import { readingParagraphsTopic } from './reading-paragraphs-data.js';
import { readingStoriesTopic } from './reading-stories-data.js';
import { readingSummaryTopic } from './reading-summary-data.js';
import { pictureSpeakingTopic } from './writing-speaking-data.js';
import { observationWritingTopic } from './writing-observation-data.js';
import { practicalWritingTopic } from './writing-practical-data.js';
import { compositionWritingTopic } from './writing-composition-data.js';
import { storyWritingTopic } from './writing-story-data.js';

export const chineseTopics = [
  dictionaryTopic, vocabularyTopic, relationsTopic, collocationTopic, patternsTopic,
  sentenceBuildingTopic, punctuationTopic, sentencePatternsTopic, sentenceRevisionTopic, vividExpressionTopic,
  similarCharactersTopic, characterReadingsTopic, readingInformationTopic, readingContextTopic, readingParagraphsTopic, poetryTopic, readingStoriesTopic, readingSummaryTopic,
  pictureSpeakingTopic, observationWritingTopic, practicalWritingTopic, compositionWritingTopic, storyWritingTopic,
];
export const topicById = id => chineseTopics.find(topic => topic.id === id);
