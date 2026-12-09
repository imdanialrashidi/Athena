import type { Exercise } from '../../schemas/content.ts';
import type { ExerciseMode } from '../learning/types.ts';
import { localDayKey } from '../review/queue.ts';
import { seededShuffle } from '../seeded.ts';

export interface PracticeRequest {
  exerciseId?: string;
  focusConceptId?: string;
  assessment?: boolean;
  /** Items already exposed in a previous transfer run; a fresh run excludes them. */
  assessedExerciseIds?: string[];
}

const SELF_ASSESSED_TYPES = new Set<Exercise['type']>(['free-response', 'scenario']);

/** Whether the answer must be rated before the session advances. */
export function needsSelfRating(exercise: Exercise): boolean {
  return SELF_ASSESSED_TYPES.has(exercise.type);
}

export function attemptKey(mode: ExerciseMode, runId: string, exerciseId: string): string {
  return `${mode}:${runId}:${exerciseId}`;
}

/**
 * One selection policy for every practice entry point. An explicit exercise
 * wins; an assessment uses the whole holdout bank; a focus link takes the
 * matching subset; a mixed run samples across types using the local day.
 */
export function planPractice(
  exercises: Exercise[],
  request: PracticeRequest,
  now = Date.now(),
  limit = 6
): Exercise[] {
  if (request.assessment) {
    const assessed = new Set(request.assessedExerciseIds ?? []);
    return exercises.filter((exercise) => !assessed.has(exercise.id));
  }

  if (request.exerciseId) {
    const found = exercises.find((exercise) => exercise.id === request.exerciseId);
    return found ? [found] : [];
  }

  if (request.focusConceptId) {
    return exercises
      .filter((exercise) => exercise.conceptIds.includes(request.focusConceptId!))
      .slice(0, limit);
  }

  const shuffled = seededShuffle(exercises, localDayKey(now));
  const chosen: Exercise[] = [];
  const usedTypes = new Set<string>();
  for (const exercise of shuffled) {
    if (usedTypes.has(exercise.type)) continue;
    usedTypes.add(exercise.type);
    chosen.push(exercise);
    if (chosen.length >= limit) return chosen;
  }
  for (const exercise of shuffled) {
    if (chosen.includes(exercise)) continue;
    chosen.push(exercise);
    if (chosen.length >= limit) break;
  }
  return chosen;
}
