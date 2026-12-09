import type {
  Attempt,
  DailyActivity,
  ObjectiveMetric,
  ProgressSnapshot,
  ReviewEvent,
  ReviewStateRecord,
  SelfAssessmentMetric,
  SkillMetric
} from '../learning/types.ts';
import { localDayKey } from '../review/queue.ts';

export interface ProgressCard {
  id: string;
  conceptIds: string[];
}

export interface ProgressExercise {
  id: string;
  title?: string;
  slug?: string;
  skillIds: string[];
  conceptIds: string[];
  holdout?: boolean;
}

export interface ProgressSkill {
  id: string;
  title: string;
}

export interface ComputeProgressInput {
  now: number;
  windowDays?: number;
  events: ReviewEvent[];
  attempts: Attempt[];
  states: ReviewStateRecord[];
  cards: ProgressCard[];
  exercises: ProgressExercise[];
  skills: ProgressSkill[];
  conceptsTotal: number;
  holdoutExerciseIds: string[];
}

const EMPTY_OBJECTIVE: ObjectiveMetric = { correct: 0, incorrect: 0, total: 0, rate: null };
const EMPTY_SELF: SelfAssessmentMetric = {
  total: 0,
  counts: { 1: 0, 2: 0, 3: 0, 4: 0 },
  average: null
};

/**
 * Computes separate, explainable metrics. It deliberately never combines
 * objective accuracy with self-assessment into a single mastery score.
 */
export function computeProgress(input: ComputeProgressInput): ProgressSnapshot {
  const windowDays = input.windowDays ?? 30;
  const from = input.now - windowDays * 24 * 60 * 60 * 1000;
  const events = input.events.filter(
    (event) => event.timestamp >= from && event.timestamp <= input.now
  );
  const attempts = input.attempts.filter(
    (attempt) => attempt.timestamp >= from && attempt.timestamp <= input.now
  );
  const exerciseById = new Map(input.exercises.map((exercise) => [exercise.id, exercise]));
  const holdout = new Set(input.holdoutExerciseIds);

  const reviews = {
    total: events.length,
    scheduled: events.filter((event) => event.mode === 'scheduled').length,
    free: events.filter((event) => event.mode === 'free').length,
    newCards: events.filter((event) => event.wasNew && event.mode === 'scheduled').length,
    again: events.filter((event) => event.rating === 'again').length,
    hard: events.filter((event) => event.rating === 'hard').length,
    good: events.filter((event) => event.rating === 'good').length,
    easy: events.filter((event) => event.rating === 'easy').length
  };

  const learningAttempts = attempts.filter(
    (attempt) => attempt.mode !== 'assessment' && !holdout.has(attempt.exerciseId)
  );
  const objectiveAttempts = learningAttempts.filter((attempt) => attempt.correct !== null);
  const correct = objectiveAttempts.filter((attempt) => attempt.correct === true).length;
  const incorrect = objectiveAttempts.length - correct;
  const objective: ObjectiveMetric = {
    correct,
    incorrect,
    total: objectiveAttempts.length,
    rate: objectiveAttempts.length > 0 ? correct / objectiveAttempts.length : null
  };

  const selfAttempts = learningAttempts.filter(
    (attempt) => attempt.correct === null && typeof attempt.selfRating === 'number'
  );
  const selfCounts = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const attempt of selfAttempts) {
    const value = Math.min(4, Math.max(1, Math.round(attempt.selfRating ?? 0))) as 1 | 2 | 3 | 4;
    selfCounts[value] += 1;
  }
  const selfAverage =
    selfAttempts.length > 0
      ? selfAttempts.reduce((sum, attempt) => sum + (attempt.selfRating ?? 0), 0) /
        selfAttempts.length
      : null;
  const selfAssessment: SelfAssessmentMetric = {
    total: selfAttempts.length,
    counts: selfCounts,
    average: selfAverage
  };

  const skillMap = new Map<string, { correct: number; incorrect: number; selfAssessed: number }>();
  for (const exercise of input.exercises) {
    for (const skillId of exercise.skillIds) {
      if (!skillMap.has(skillId)) {
        skillMap.set(skillId, { correct: 0, incorrect: 0, selfAssessed: 0 });
      }
    }
  }
  for (const attempt of learningAttempts) {
    const exercise = exerciseById.get(attempt.exerciseId);
    if (!exercise) continue;
    for (const skillId of exercise.skillIds) {
      const bucket = skillMap.get(skillId) ?? { correct: 0, incorrect: 0, selfAssessed: 0 };
      if (attempt.correct === true) bucket.correct += 1;
      else if (attempt.correct === false) bucket.incorrect += 1;
      else if (typeof attempt.selfRating === 'number') bucket.selfAssessed += 1;
      skillMap.set(skillId, bucket);
    }
  }
  const skills: SkillMetric[] = input.skills
    .map((skill) => {
      const counts = skillMap.get(skill.id) ?? { correct: 0, incorrect: 0, selfAssessed: 0 };
      const total = counts.correct + counts.incorrect;
      return {
        skillId: skill.id,
        title: skill.title,
        correct: counts.correct,
        incorrect: counts.incorrect,
        total,
        rate: total > 0 ? counts.correct / total : null,
        selfAssessed: counts.selfAssessed
      };
    })
    .sort((a, b) => b.total - a.total || a.title.localeCompare(b.title, 'fa'));

  const activity = buildActivity(input.now, Math.min(windowDays, 14), events, attempts);

  const mistakes = learningAttempts
    .filter((attempt) => attempt.correct === false)
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 8)
    .map((attempt) => ({
      exerciseId: attempt.exerciseId,
      title: exerciseById.get(attempt.exerciseId)?.title ?? attempt.exerciseId,
      correct: false,
      timestamp: attempt.timestamp,
      responseLabel: attempt.response.join('، ')
    }));

  const studiedConcepts = new Set<string>();
  const cardById = new Map(input.cards.map((card) => [card.id, card]));
  const knownCardIds = new Set(input.cards.map((card) => card.id));
  const reviewedCardIds = new Set(input.states.map((state) => state.cardId));
  for (const cardId of reviewedCardIds) {
    const card = cardById.get(cardId);
    card?.conceptIds.forEach((conceptId) => studiedConcepts.add(conceptId));
  }

  // Holdout evidence is bounded by the current bank. Retired items and repeat
  // attempts stay visible under separate labels instead of inflating the
  // denominator or the sample size.
  const holdoutAttempts = input.attempts.filter(
    (attempt) => attempt.mode === 'assessment' || holdout.has(attempt.exerciseId)
  );
  const holdoutByExercise = new Map<string, Attempt[]>();
  for (const attempt of [...holdoutAttempts].sort((a, b) => a.timestamp - b.timestamp)) {
    const rows = holdoutByExercise.get(attempt.exerciseId) ?? [];
    rows.push(attempt);
    holdoutByExercise.set(attempt.exerciseId, rows);
  }
  let seenCurrent = 0;
  let answeredCurrent = 0;
  let correctCurrent = 0;
  let retries = 0;
  let retiredSeen = 0;
  let retiredAnswered = 0;
  let retiredCorrect = 0;
  const rubricCounts: Record<1 | 2 | 3 | 4, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  let rubricRated = 0;
  let rubricSum = 0;
  for (const [exerciseId, rows] of holdoutByExercise) {
    if (!holdout.has(exerciseId)) {
      retiredSeen += 1;
      const firstObjective = rows.find((row) => row.correct !== null);
      if (firstObjective) {
        retiredAnswered += 1;
        if (firstObjective.correct === true) retiredCorrect += 1;
      }
      continue;
    }
    seenCurrent += 1;
    retries += Math.max(0, rows.length - 1);
    const firstObjective = rows.find((row) => row.correct !== null);
    if (firstObjective) {
      answeredCurrent += 1;
      if (firstObjective.correct === true) correctCurrent += 1;
    }
    const firstRated = rows.find(
      (row) => row.correct === null && typeof row.selfRating === 'number'
    );
    if (firstRated && typeof firstRated.selfRating === 'number') {
      const value = Math.min(4, Math.max(1, Math.round(firstRated.selfRating))) as 1 | 2 | 3 | 4;
      rubricCounts[value] += 1;
      rubricRated += 1;
      rubricSum += value;
    }
  }
  const holdoutLastAt = holdoutAttempts.reduce(
    (latest, attempt) => Math.max(latest, attempt.timestamp),
    0
  );

  return {
    windowDays,
    from,
    to: input.now,
    reviews,
    dueNow: input.states.filter(
      (state) => knownCardIds.has(state.cardId) && state.dueAt <= input.now
    ).length,
    dueNext24h: input.states.filter(
      (state) =>
        knownCardIds.has(state.cardId) &&
        state.dueAt > input.now &&
        state.dueAt <= input.now + 24 * 60 * 60 * 1000
    ).length,
    objective,
    selfAssessment,
    activity,
    skills,
    mistakes,
    conceptsStudied: studiedConcepts.size,
    conceptsTotal: input.conceptsTotal,
    holdout: {
      total: input.holdoutExerciseIds.length,
      seen: seenCurrent,
      correct: correctCurrent,
      answered: answeredCurrent,
      rate: answeredCurrent > 0 ? correctCurrent / answeredCurrent : null,
      lastAt: holdoutLastAt > 0 ? holdoutLastAt : null,
      retries,
      retired: { seen: retiredSeen, answered: retiredAnswered, correct: retiredCorrect },
      rubric: {
        rated: rubricRated,
        average: rubricRated > 0 ? rubricSum / rubricRated : null,
        counts: rubricCounts
      }
    }
  };
}

function buildActivity(
  now: number,
  days: number,
  events: ReviewEvent[],
  attempts: Attempt[]
): DailyActivity[] {
  const buckets = new Map<string, DailyActivity>();
  const cursor = new Date(now);
  cursor.setHours(12, 0, 0, 0);
  for (let index = days - 1; index >= 0; index -= 1) {
    const date = new Date(cursor);
    date.setDate(date.getDate() - index);
    const key = localDayKey(date.getTime());
    buckets.set(key, {
      dayKey: key,
      timestamp: date.getTime(),
      reviews: 0,
      correct: 0,
      attempts: 0
    });
  }
  for (const event of events) {
    const bucket = buckets.get(localDayKey(event.timestamp));
    if (bucket) bucket.reviews += 1;
  }
  for (const attempt of attempts) {
    const bucket = buckets.get(localDayKey(attempt.timestamp));
    if (bucket) {
      bucket.attempts += 1;
      if (attempt.correct === true) bucket.correct += 1;
    }
  }
  return [...buckets.values()];
}

export function accuracyLabel(metric: ObjectiveMetric): string {
  if (metric.total === 0) return 'داده‌ای ثبت نشده';
  return `${metric.correct} از ${metric.total}`;
}

export function emptyProgress(conceptsTotal: number, now = Date.now()): ProgressSnapshot {
  return {
    windowDays: 30,
    from: now - 30 * 24 * 60 * 60 * 1000,
    to: now,
    reviews: {
      total: 0,
      scheduled: 0,
      free: 0,
      newCards: 0,
      again: 0,
      hard: 0,
      good: 0,
      easy: 0
    },
    dueNow: 0,
    dueNext24h: 0,
    objective: EMPTY_OBJECTIVE,
    selfAssessment: EMPTY_SELF,
    activity: buildActivity(now, 14, [], []),
    skills: [],
    mistakes: [],
    conceptsStudied: 0,
    conceptsTotal,
    holdout: {
      total: 0,
      seen: 0,
      correct: 0,
      answered: 0,
      rate: null,
      lastAt: null,
      retries: 0,
      retired: { seen: 0, answered: 0, correct: 0 },
      rubric: { rated: 0, average: null, counts: { 1: 0, 2: 0, 3: 0, 4: 0 } }
    }
  };
}
