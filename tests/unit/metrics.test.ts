import { describe, expect, it } from 'vitest';
import type { Attempt, ReviewEvent, ReviewStateRecord } from '../../src/engine/learning/types';
import { computeProgress, emptyProgress } from '../../src/engine/progress/metrics';

const NOW = new Date(2026, 5, 10, 12, 0, 0).getTime();
const DAY = 86_400_000;

function event(overrides: Partial<ReviewEvent>): ReviewEvent {
  return {
    eventId: `event-${Math.random()}`,
    academyId: 'logos',
    sessionId: 'session-1',
    cardId: 'card-1',
    rating: 'good',
    mode: 'scheduled',
    wasNew: false,
    timestamp: NOW - 1000,
    dueAtAfter: new Date(NOW + DAY).toISOString(),
    scheduledDays: 1,
    ...overrides
  };
}

function attempt(overrides: Partial<Attempt>): Attempt {
  return {
    attemptId: `attempt-${Math.random()}`,
    academyId: 'logos',
    exerciseId: 'exercise-1',
    mode: 'practice',
    response: ['a'],
    correct: true,
    timestamp: NOW - 500,
    ...overrides
  };
}

const states: ReviewStateRecord[] = [
  {
    academyId: 'logos',
    cardId: 'card-1',
    dueAt: NOW - 1000,
    updatedAt: NOW - 1000,
    state: {
      cardId: 'card-1',
      dueAt: new Date(NOW - 1000).toISOString(),
      lastReviewAt: new Date(NOW - DAY).toISOString(),
      stability: 1,
      stabilityFast: 1,
      difficulty: 5,
      state: 2,
      scheduleStatus: 'review',
      reps: 1,
      lapses: 0,
      scheduledDays: 1,
      learningStep: 0
    }
  },
  {
    academyId: 'logos',
    cardId: 'card-2',
    dueAt: NOW + DAY,
    updatedAt: NOW - 1000,
    state: {
      cardId: 'card-2',
      dueAt: new Date(NOW + DAY).toISOString(),
      lastReviewAt: new Date(NOW - DAY).toISOString(),
      stability: 2,
      stabilityFast: 2,
      difficulty: 5,
      state: 2,
      scheduleStatus: 'review',
      reps: 1,
      lapses: 0,
      scheduledDays: 2,
      learningStep: 0
    }
  }
];

describe('progress metrics', () => {
  it('keeps objective accuracy, self-assessment and holdout results separate', () => {
    const events = [
      event({ rating: 'again', wasNew: true }),
      event({ eventId: 'event-2', rating: 'good', mode: 'free' }),
      event({ eventId: 'event-3', rating: 'hard', timestamp: NOW - 40 * DAY })
    ];
    const attempts = [
      attempt({ correct: true }),
      attempt({ attemptId: 'a2', exerciseId: 'exercise-2', correct: false }),
      attempt({
        attemptId: 'a3',
        exerciseId: 'exercise-3',
        correct: null,
        selfRating: 3,
        mode: 'practice'
      }),
      attempt({
        attemptId: 'a4',
        exerciseId: 'holdout-1',
        correct: true,
        mode: 'assessment'
      })
    ];
    const snapshot = computeProgress({
      now: NOW,
      windowDays: 30,
      events,
      attempts,
      states,
      cards: [
        { id: 'card-1', conceptIds: ['concept-1', 'concept-2'] },
        { id: 'card-2', conceptIds: ['concept-3'] }
      ],
      exercises: [
        {
          id: 'exercise-1',
          title: 'تمرین یک',
          skillIds: ['skill-1'],
          conceptIds: ['concept-1']
        },
        {
          id: 'exercise-2',
          title: 'تمرین دو',
          skillIds: ['skill-1', 'skill-2'],
          conceptIds: ['concept-2']
        },
        {
          id: 'exercise-3',
          title: 'تمرین سه',
          skillIds: ['skill-2'],
          conceptIds: ['concept-3']
        },
        {
          id: 'holdout-1',
          title: 'آزمون انتقال',
          skillIds: ['skill-1'],
          conceptIds: ['concept-1'],
          holdout: true
        }
      ],
      skills: [
        { id: 'skill-1', title: 'مهارت یک' },
        { id: 'skill-2', title: 'مهارت دو' }
      ],
      conceptsTotal: 4,
      holdoutExerciseIds: ['holdout-1']
    });

    expect(snapshot.reviews.total).toBe(2);
    expect(snapshot.reviews.scheduled).toBe(1);
    expect(snapshot.reviews.free).toBe(1);
    expect(snapshot.reviews.newCards).toBe(1);
    expect(snapshot.objective).toMatchObject({ correct: 1, incorrect: 1, total: 2, rate: 0.5 });
    expect(snapshot.selfAssessment.total).toBe(1);
    expect(snapshot.selfAssessment.average).toBe(3);
    expect(snapshot.selfAssessment.counts[3]).toBe(1);
    expect(snapshot.holdout.seen).toBe(1);
    expect(snapshot.holdout.total).toBe(1);
    expect(snapshot.holdout.rate).toBe(1);
    expect(snapshot.conceptsStudied).toBe(3);
    expect(snapshot.conceptsTotal).toBe(4);
    expect(snapshot.dueNow).toBe(1);
    expect(snapshot.dueNext24h).toBe(1);
    expect(snapshot.mistakes).toHaveLength(1);
    expect(snapshot.mistakes[0]?.title).toBe('تمرین دو');
    expect(snapshot.activity).toHaveLength(14);
    const skill1 = snapshot.skills.find((skill) => skill.skillId === 'skill-1');
    expect(skill1).toMatchObject({ correct: 1, incorrect: 1, total: 2, rate: 0.5 });
  });

  it('bounds holdout exposure to the current bank and labels retries and rubric outcomes', () => {
    const attempts = [
      attempt({
        attemptId: 'h1',
        exerciseId: 'holdout-current',
        mode: 'assessment',
        correct: true
      }),
      attempt({
        attemptId: 'h2',
        exerciseId: 'holdout-current',
        mode: 'assessment',
        correct: false,
        timestamp: NOW - 100
      }),
      attempt({
        attemptId: 'h3',
        exerciseId: 'holdout-retired',
        mode: 'assessment',
        correct: false
      }),
      attempt({
        attemptId: 'r1',
        exerciseId: 'holdout-rubric',
        mode: 'assessment',
        correct: null,
        selfRating: 4
      }),
      attempt({
        attemptId: 'r2',
        exerciseId: 'holdout-rubric',
        mode: 'assessment',
        correct: null,
        selfRating: 1,
        timestamp: NOW - 100
      })
    ];
    const snapshot = computeProgress({
      now: NOW,
      events: [],
      attempts,
      states: [],
      cards: [],
      exercises: [],
      skills: [],
      conceptsTotal: 2,
      holdoutExerciseIds: ['holdout-current', 'holdout-rubric']
    });
    expect(snapshot.holdout.total).toBe(2);
    expect(snapshot.holdout.seen).toBe(2);
    expect(snapshot.holdout.seen).toBeLessThanOrEqual(snapshot.holdout.total);
    // Only the first objective outcome counts for accuracy.
    expect(snapshot.holdout.answered).toBe(1);
    expect(snapshot.holdout.correct).toBe(1);
    expect(snapshot.holdout.rate).toBe(1);
    expect(snapshot.holdout.retries).toBe(2);
    expect(snapshot.holdout.retired).toEqual({ seen: 1, answered: 1, correct: 0 });
    // Rubric evidence is reported separately and never enters objective rate.
    expect(snapshot.holdout.rubric.rated).toBe(1);
    expect(snapshot.holdout.rubric.average).toBe(4);
    expect(snapshot.holdout.rubric.counts[4]).toBe(1);
    expect(snapshot.holdout.rubric.counts[1]).toBe(0);
  });

  it('does not divide by zero when there is no data', () => {
    const snapshot = computeProgress({
      now: NOW,
      events: [],
      attempts: [],
      states: [],
      cards: [],
      exercises: [],
      skills: [],
      conceptsTotal: 12,
      holdoutExerciseIds: []
    });
    expect(snapshot.objective.rate).toBeNull();
    expect(snapshot.selfAssessment.average).toBeNull();
    expect(snapshot.skills).toEqual([]);
    expect(snapshot.activity.every((day) => day.reviews === 0 && day.attempts === 0)).toBe(true);
    expect(snapshot.holdout.rate).toBeNull();
    expect(emptyProgress(12, NOW).objective.total).toBe(0);
  });

  it('ignores due states whose card is no longer in the content', () => {
    const orphanDue: ReviewStateRecord = {
      ...states[0]!,
      cardId: 'card-removed',
      dueAt: NOW - 1000,
      state: { ...states[0]!.state, cardId: 'card-removed' }
    };
    const orphanUpcoming: ReviewStateRecord = {
      ...states[1]!,
      cardId: 'card-removed-2',
      dueAt: NOW + 60 * 60 * 1000,
      state: {
        ...states[1]!.state,
        cardId: 'card-removed-2',
        dueAt: new Date(NOW + 60 * 60 * 1000).toISOString()
      }
    };
    const snapshot = computeProgress({
      now: NOW,
      events: [],
      attempts: [],
      states: [...states, orphanDue, orphanUpcoming],
      cards: [
        { id: 'card-1', conceptIds: ['concept-1', 'concept-2'] },
        { id: 'card-2', conceptIds: ['concept-3'] }
      ],
      exercises: [],
      skills: [],
      conceptsTotal: 4,
      holdoutExerciseIds: []
    });
    expect(snapshot.dueNow).toBe(1);
    expect(snapshot.dueNext24h).toBe(1);
    expect(snapshot.conceptsStudied).toBe(3);
  });
});
