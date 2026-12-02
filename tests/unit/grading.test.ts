import { describe, expect, it } from 'vitest';
import type {
  ComparisonExercise,
  MultiStepExercise,
  MultipleChoiceExercise,
  ScenarioContent,
  SingleChoiceExercise,
  WorkedExampleExercise
} from '../../src/schemas/content';
import {
  gradeComparison,
  gradeMultiStep,
  gradeMultipleChoice,
  gradeScenario,
  gradeSingleChoice,
  gradeWorkedExample,
  shuffleOptions
} from '../../src/engine/exercises/grade';

const common = {
  conceptIds: ['academy.concept.one'],
  skillIds: ['academy.skill.one'],
  difficulty: 'beginner' as const,
  status: 'published' as const,
  holdout: false
};

const single: SingleChoiceExercise = {
  ...common,
  type: 'single-choice',
  id: 'academy.exercise.single',
  prompt: 'کدام گزینه درست است؟',
  options: [
    { id: 'a', text: 'الف' },
    { id: 'b', text: 'ب' },
    { id: 'c', text: 'ج' }
  ],
  correctOptionId: 'b',
  explanation: 'ب درست است چون دلیل مشخصی دارد.'
};

const multiple: MultipleChoiceExercise = {
  ...common,
  type: 'multiple-choice',
  id: 'academy.exercise.multiple',
  prompt: 'همهٔ گزینه‌های درست را انتخاب کن.',
  options: [
    { id: 'a', text: 'الف' },
    { id: 'b', text: 'ب' },
    { id: 'c', text: 'ج' },
    { id: 'd', text: 'د' }
  ],
  correctOptionIds: ['a', 'c'],
  explanation: 'الف و ج با معیارها هم‌خوان‌اند.'
};

const comparison: ComparisonExercise = {
  ...common,
  type: 'comparison',
  id: 'academy.exercise.comparison',
  prompt: 'هر مورد را دسته‌بندی کن.',
  buckets: [
    { id: 'left', label: 'چپ' },
    { id: 'right', label: 'راست' }
  ],
  items: [
    { id: 'one', text: 'مورد یک', bucketId: 'left', feedback: 'بازخورد یک' },
    { id: 'two', text: 'مورد دو', bucketId: 'right', feedback: 'بازخورد دو' },
    { id: 'three', text: 'مورد سه', bucketId: 'left', feedback: 'بازخورد سه' }
  ],
  explanation: 'معیار تمایز، هدف است.'
};

const worked: WorkedExampleExercise = {
  ...common,
  type: 'worked-example',
  id: 'academy.exercise.worked',
  workedExample: {
    problem: 'یک مسئلهٔ نمونه.',
    steps: [
      { title: 'گام یک', body: 'توضیح گام یک.' },
      { title: 'گام دو', body: 'توضیح گام دو.' }
    ]
  },
  followUp: {
    prompt: 'کدام گزینه ادامهٔ درست است؟',
    options: [
      { id: 'a', text: 'الف' },
      { id: 'b', text: 'ب' }
    ],
    correctOptionId: 'a',
    explanation: 'ادامهٔ درست الف است.'
  }
};

const multi: MultiStepExercise = {
  ...common,
  type: 'multi-step-scenario',
  id: 'academy.exercise.multi',
  context: 'یک موقعیت چندمرحله‌ای برای آزمون.',
  steps: [
    {
      id: 'step-1',
      title: 'گام یک',
      prompt: 'چه می‌کنی؟',
      options: [
        { id: 'a', text: 'الف' },
        { id: 'b', text: 'ب' }
      ],
      correctOptionId: 'a',
      feedback: 'دلیل گام یک.'
    },
    {
      id: 'step-2',
      title: 'گام دو',
      prompt: 'بعد چه؟',
      options: [
        { id: 'a', text: 'الف' },
        { id: 'b', text: 'ب' }
      ],
      correctOptionId: 'b',
      feedback: 'دلیل گام دو.'
    },
    {
      id: 'step-3',
      title: 'گام سه',
      prompt: 'و در پایان؟',
      options: [
        { id: 'a', text: 'الف' },
        { id: 'b', text: 'ب' }
      ],
      correctOptionId: 'a',
      feedback: 'دلیل گام سه.'
    }
  ],
  summary: 'جمع‌بندی این سناریو.',
  reflectionPrompt: 'چه چیزی را تغییر می‌دهی؟'
};

const scenario: ScenarioContent = {
  id: 'academy.scenario.one',
  slug: 'one',
  title: 'سناریوی نمونه',
  summary: 'یک سناریوی نمونه برای آزمون.',
  context: 'موقعیت نمونه با جزئیات کافی.',
  conceptIds: ['academy.concept.one'],
  skillIds: ['academy.skill.one'],
  difficulty: 'beginner',
  estimatedMinutes: 5,
  steps: multi.steps.map((step) => ({
    id: step.id,
    title: step.title,
    prompt: step.prompt,
    options: step.options,
    correctOptionId: step.correctOptionId,
    feedback: step.feedback
  })),
  finalReflection: {
    prompt: 'بازنگری پایانی',
    checklist: ['معیار یک', 'معیار دو']
  },
  summaryNote: 'این جمع‌بندی سناریو است.',
  sourceIds: ['academy.source.one'],
  status: 'published'
};

describe('exercise grading', () => {
  it('grades single choice only when one stable option id matches', () => {
    expect(gradeSingleChoice(single, ['b'])).toBe(true);
    expect(gradeSingleChoice(single, ['a'])).toBe(false);
    expect(gradeSingleChoice(single, ['b', 'a'])).toBe(false);
    expect(gradeSingleChoice(single, [])).toBe(false);
  });

  it('requires the exact set for multiple choice', () => {
    expect(gradeMultipleChoice(multiple, ['a', 'c'])).toBe(true);
    expect(gradeMultipleChoice(multiple, ['c', 'a'])).toBe(true);
    expect(gradeMultipleChoice(multiple, ['a'])).toBe(false);
    expect(gradeMultipleChoice(multiple, ['a', 'b', 'c'])).toBe(false);
  });

  it('grades every comparison item, not only the selected one', () => {
    expect(gradeComparison(comparison, { one: 'left', two: 'right', three: 'left' })).toBe(true);
    expect(gradeComparison(comparison, { one: 'left', two: 'left', three: 'left' })).toBe(false);
    expect(gradeComparison(comparison, { one: 'left', two: 'right' })).toBe(false);
  });

  it('grades worked-example and multi-step exercises', () => {
    expect(gradeWorkedExample(worked, 'a')).toBe(true);
    expect(gradeWorkedExample(worked, 'b')).toBe(false);
    expect(gradeMultiStep(multi, { 'step-1': 'a', 'step-2': 'b', 'step-3': 'a' })).toBe(true);
    expect(gradeMultiStep(multi, { 'step-1': 'a', 'step-2': 'a', 'step-3': 'a' })).toBe(false);
    expect(gradeScenario(scenario, { 'step-1': 'a', 'step-2': 'b', 'step-3': 'a' })).toBe(true);
  });

  it('shuffles deterministically without changing the correct id or set', () => {
    const first = shuffleOptions(single.options, 'run-1');
    const second = shuffleOptions(single.options, 'run-1');
    expect(first).toEqual(second);
    expect(first.map((option) => option.id).sort()).toEqual(['a', 'b', 'c']);
    expect(first.find((option) => option.id === single.correctOptionId)?.text).toBe('ب');
    const different = shuffleOptions(
      Array.from({ length: 8 }, (_, index) => ({ id: `o-${index}` })),
      'different-seed'
    );
    expect(different).toHaveLength(8);
    expect(new Set(different.map((option) => option.id)).size).toBe(8);
  });
});
