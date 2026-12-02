import type {
  ComparisonExercise,
  MultipleChoiceExercise,
  ScenarioContent,
  SingleChoiceExercise,
  WorkedExampleExercise,
  MultiStepExercise
} from '../../schemas/content.ts';
import { seededShuffle } from '../seeded.ts';

/**
 * Deterministic option order. The correct answer is referenced by stable ID,
 * so shuffling can never change which answer is correct.
 */
export function shuffleOptions<T extends { id: string }>(items: T[], salt = ''): T[] {
  return seededShuffle(items, `${salt}|${items.map((item) => item.id).join('|')}`);
}

export function gradeSingleChoice(exercise: SingleChoiceExercise, selected: string[]): boolean {
  return selected.length === 1 && selected[0] === exercise.correctOptionId;
}

export function gradeMultipleChoice(exercise: MultipleChoiceExercise, selected: string[]): boolean {
  const correct = new Set(exercise.correctOptionIds);
  const chosen = new Set(selected);
  if (chosen.size !== correct.size) return false;
  return [...chosen].every((id) => correct.has(id));
}

export function gradeComparison(
  exercise: ComparisonExercise,
  assignments: Record<string, string>
): boolean {
  return exercise.items.every((item) => assignments[item.id] === item.bucketId);
}

export function gradeWorkedExample(
  exercise: WorkedExampleExercise,
  selected: string | null
): boolean {
  return selected === exercise.followUp.correctOptionId;
}

export function gradeMultiStep(
  exercise: MultiStepExercise,
  answers: Record<string, string>
): boolean {
  return exercise.steps.every((step) => answers[step.id] === step.correctOptionId);
}

export function gradeScenario(scenario: ScenarioContent, answers: Record<string, string>): boolean {
  return scenario.steps.every((step) => answers[step.id] === step.correctOptionId);
}
