import { DefaultScheduler, Rating, type Grade } from 'ts-fsrs';
import type { FsrsState, RatingName, RatingPreview } from '../learning/types.ts';

type Scheduler = Awaited<ReturnType<typeof DefaultScheduler>>;
type SchedulerCard = ReturnType<Scheduler['newCard']>;

const GRADE: Record<RatingName, Grade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy
};

const NAME_BY_GRADE: Record<number, RatingName> = {
  [Rating.Again]: 'again',
  [Rating.Hard]: 'hard',
  [Rating.Good]: 'good',
  [Rating.Easy]: 'easy'
};

export class FsrsAdapter {
  constructor(private readonly scheduler: Scheduler) {}

  newState(cardId: string, now: Date): FsrsState {
    const card = this.scheduler.newCard({ now, cardId });
    return serializeCard(card);
  }

  review(
    state: FsrsState,
    rating: RatingName,
    now: Date
  ): { state: FsrsState; dueAt: string; scheduledDays: number } {
    const result = this.scheduler.review({
      card: deserializeCard(state) as never,
      grade: GRADE[rating],
      now
    });
    const next = serializeCard(result.card);
    return {
      state: next,
      dueAt: next.dueAt,
      scheduledDays: next.scheduledDays
    };
  }

  preview(state: FsrsState, now: Date): RatingPreview[] {
    const preview = this.scheduler.preview({
      card: deserializeCard(state) as never,
      now
    }) as unknown as Iterable<{ grade: number; card: SchedulerCard }>;
    const rows: RatingPreview[] = [];
    for (const item of preview) {
      const rating = NAME_BY_GRADE[item.grade];
      if (!rating) continue;
      const card = serializeCard(item.card);
      const dueAt = Date.parse(card.dueAt);
      rows.push({
        rating,
        dueAt: card.dueAt,
        intervalMs: Math.max(0, dueAt - now.getTime()),
        scheduledDays: card.scheduledDays
      });
    }
    return rows;
  }
}

export type ReviewOutcome = ReturnType<FsrsAdapter['review']>;

function serializeCard(card: {
  cardId: string | number;
  dueAt: Date;
  lastReviewAt?: Date | null;
  stability: number;
  stabilityFast?: number;
  difficulty: number;
  state: number;
  scheduleStatus: string;
  reps: number;
  lapses: number;
  scheduledDays: number;
  learningStep: number;
}): FsrsState {
  return {
    cardId: String(card.cardId),
    dueAt: card.dueAt.toISOString(),
    lastReviewAt: card.lastReviewAt ? card.lastReviewAt.toISOString() : null,
    stability: card.stability,
    stabilityFast: card.stabilityFast ?? 0,
    difficulty: card.difficulty,
    state: card.state,
    scheduleStatus: card.scheduleStatus,
    reps: card.reps,
    lapses: card.lapses,
    scheduledDays: card.scheduledDays,
    learningStep: card.learningStep
  };
}

function deserializeCard(state: FsrsState): Record<string, unknown> {
  return {
    ...state,
    dueAt: new Date(state.dueAt),
    lastReviewAt: state.lastReviewAt ? new Date(state.lastReviewAt) : null
  };
}

let appAdapter: Promise<FsrsAdapter> | undefined;

/** Defaults of the pinned ts-fsrs version; fuzz is disabled for reproducible intervals. */
export async function getFsrsAdapter(): Promise<FsrsAdapter> {
  if (!appAdapter) {
    appAdapter = DefaultScheduler({ enableFuzz: false, version: 'FSRS-7' })
      .then((scheduler) => new FsrsAdapter(scheduler))
      .catch((error: unknown) => {
        appAdapter = undefined;
        throw error;
      });
  }
  return appAdapter;
}

export async function createTestAdapter(): Promise<FsrsAdapter> {
  const scheduler = await DefaultScheduler({ enableFuzz: false, version: 'FSRS-7' });
  return new FsrsAdapter(scheduler);
}
