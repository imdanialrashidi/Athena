export type RatingName = 'again' | 'hard' | 'good' | 'easy';

export const RATING_ORDER: RatingName[] = ['again', 'hard', 'good', 'easy'];

/** Serializable ts-fsrs card. Dates are ISO strings at the storage boundary. */
export interface FsrsState {
  cardId: string;
  dueAt: string;
  lastReviewAt: string | null;
  stability: number;
  stabilityFast: number;
  difficulty: number;
  state: number;
  scheduleStatus: string;
  reps: number;
  lapses: number;
  scheduledDays: number;
  learningStep: number;
}

export interface RatingPreview {
  rating: RatingName;
  dueAt: string;
  intervalMs: number;
  scheduledDays: number;
}

export interface ReviewStateRecord {
  academyId: string;
  cardId: string;
  dueAt: number;
  updatedAt: number;
  state: FsrsState;
}

export type ReviewMode = 'scheduled' | 'free';

export interface ReviewEvent {
  eventId: string;
  academyId: string;
  sessionId: string;
  cardId: string;
  rating: RatingName;
  mode: ReviewMode;
  wasNew: boolean;
  timestamp: number;
  dueAtAfter: string | null;
  scheduledDays: number | null;
}

export type ExerciseMode = 'practice' | 'daily' | 'assessment';

export interface Attempt {
  attemptId: string;
  academyId: string;
  exerciseId: string;
  mode: ExerciseMode;
  sessionId?: string;
  /** Selected option IDs for objective items, or the written response. */
  response: string[];
  /** Correctness for objectively graded items; null means self-assessed or reflective. */
  correct: boolean | null;
  selfRating?: number;
  durationMs?: number;
  timestamp: number;
}

export type SessionQueueItem =
  | { kind: 'review'; cardId: string; origin: 'due' | 'new' | 'free' }
  | { kind: 'exercise'; exerciseId: string };

export type SessionKind = 'review' | 'practice' | 'assessment';
export type SessionStatus = 'active' | 'complete';

export interface SessionRecord {
  sessionId: string;
  academyId: string;
  kind: SessionKind;
  mode: ReviewMode | 'mixed';
  queue: SessionQueueItem[];
  cursor: number;
  status: SessionStatus;
  counts: {
    again: number;
    hard: number;
    good: number;
    easy: number;
    correct: number;
    incorrect: number;
    selfAssessed: number;
  };
  focusConceptId?: string;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
}

export interface QueueCard {
  id: string;
  conceptIds: string[];
  group: string;
}

export interface QueueInput {
  cards: QueueCard[];
  states: Array<{ cardId: string; dueAt: number }>;
  now: number;
  newCardsPerDay: number;
  maxDue?: number;
  mode: ReviewMode;
  seed?: string;
  focusConceptIds?: string[];
  /** Count of scheduled new cards already introduced today. */
  introducedToday?: number;
}

export interface QueueResult {
  items: Array<{ cardId: string; origin: 'due' | 'new' | 'free' }>;
  dueTotal: number;
  dueIncluded: number;
  newIncluded: number;
  newLimitedByBacklog: boolean;
  newRemainingToday: number;
}

export interface BuildSessionOptions {
  academyId: string;
  kind: SessionKind;
  mode: ReviewMode | 'mixed';
  queue: SessionQueueItem[];
  focusConceptId?: string;
  now?: number;
  idFactory?: () => string;
}

export interface DailyActivity {
  dayKey: string;
  timestamp: number;
  reviews: number;
  correct: number;
  attempts: number;
}

export interface SkillMetric {
  skillId: string;
  title: string;
  correct: number;
  incorrect: number;
  total: number;
  rate: number | null;
  selfAssessed: number;
}

export interface ObjectiveMetric {
  correct: number;
  incorrect: number;
  total: number;
  rate: number | null;
}

export interface SelfAssessmentMetric {
  total: number;
  counts: Record<1 | 2 | 3 | 4, number>;
  average: number | null;
}

export interface ReviewMetric {
  total: number;
  scheduled: number;
  free: number;
  newCards: number;
  again: number;
  hard: number;
  good: number;
  easy: number;
}

export interface ProgressSnapshot {
  windowDays: number;
  from: number;
  to: number;
  reviews: ReviewMetric;
  dueNow: number;
  dueNext24h: number;
  objective: ObjectiveMetric;
  selfAssessment: SelfAssessmentMetric;
  activity: DailyActivity[];
  skills: SkillMetric[];
  mistakes: Array<{
    exerciseId: string;
    title: string;
    correct: boolean;
    timestamp: number;
    responseLabel: string;
  }>;
  conceptsStudied: number;
  conceptsTotal: number;
  holdout: {
    total: number;
    seen: number;
    correct: number;
    answered: number;
    rate: number | null;
    lastAt: number | null;
    /** Additional attempts beyond the first exposure per current item. */
    retries: number;
    /** Attempts against items that are no longer in the current bank. */
    retired: {
      seen: number;
      answered: number;
      correct: number;
    };
    /** Self-assessed rubric outcomes, reported separately from objective accuracy. */
    rubric: {
      rated: number;
      average: number | null;
      counts: Record<1 | 2 | 3 | 4, number>;
    };
  };
}
