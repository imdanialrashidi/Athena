import { describe, expect, it } from 'vitest';
import type { Exercise } from '../../src/schemas/content';
import { attemptKey, needsSelfRating, planPractice } from '../../src/engine/practice/session';

function exercise(
  id: string,
  type: Exercise['type'],
  conceptIds: string[] = ['logos.concept.one']
): Exercise {
  return { id, type, conceptIds, status: 'published' } as unknown as Exercise;
}

const exercises = [
  exercise('e1', 'single-choice', ['logos.concept.one']),
  exercise('e2', 'multiple-choice', ['logos.concept.two']),
  exercise('e3', 'free-response', ['logos.concept.one']),
  exercise('e4', 'single-choice', ['logos.concept.two']),
  exercise('e5', 'comparison', ['logos.concept.one'])
];

describe('planPractice', () => {
  it('uses an explicit exercise as the whole plan', () => {
    expect(planPractice(exercises, { exerciseId: 'e4' })).toEqual([exercises[3]]);
    expect(planPractice(exercises, { exerciseId: 'missing' })).toEqual([]);
  });

  it('keeps the assessment bank intact on a first run', () => {
    expect(planPractice(exercises, { assessment: true })).toEqual(exercises);
  });

  it('excludes items already exposed in a previous transfer run', () => {
    expect(
      planPractice(exercises, { assessment: true, assessedExerciseIds: ['e1', 'e4'] }).map(
        (item) => item.id
      )
    ).toEqual(['e2', 'e3', 'e5']);
    expect(
      planPractice(exercises, { assessment: true, assessedExerciseIds: exercises.map((e) => e.id) })
    ).toEqual([]);
  });

  it('filters a focus link to matching exercises', () => {
    expect(planPractice(exercises, { focusConceptId: 'logos.concept.one' })).toEqual([
      exercises[0],
      exercises[2],
      exercises[4]
    ]);
  });

  it('samples across types deterministically for the local day', () => {
    const now = new Date(2026, 11, 2, 12).getTime();
    const first = planPractice(exercises, {}, now, 3);
    const second = planPractice(exercises, {}, now, 3);
    expect(first.map((item) => item.id)).toEqual(second.map((item) => item.id));
    expect(first).toHaveLength(3);
    expect(new Set(first.map((item) => item.type)).size).toBe(3);
  });
});

describe('practice attempt policy', () => {
  it('only free response and scenario wait for a self-rating', () => {
    expect(needsSelfRating(exercise('a', 'free-response'))).toBe(true);
    expect(needsSelfRating(exercise('b', 'scenario'))).toBe(true);
    expect(needsSelfRating(exercise('c', 'reflection'))).toBe(false);
    expect(needsSelfRating(exercise('d', 'single-choice'))).toBe(false);
  });

  it('formats one idempotent attempt key', () => {
    expect(attemptKey('practice', 'run-1', 'exercise-1')).toBe('practice:run-1:exercise-1');
  });
});
