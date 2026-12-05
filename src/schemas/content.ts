import { z } from 'zod';
import {
  difficultySchema,
  httpUrlSchema,
  idSchema,
  isoDateSchema,
  prioritySchema,
  shortText,
  slugSchema,
  sourceRefListSchema,
  statusSchema
} from './shared.ts';

const optionSchema = z.strictObject({
  id: slugSchema,
  text: z.string().trim().min(1).max(600)
});

const rubricSchema = z.array(z.string().trim().min(3).max(240)).min(2).max(8);

const exerciseBaseShape = {
  id: idSchema,
  title: shortText.optional(),
  conceptIds: z.array(idSchema).min(1).max(8),
  skillIds: z.array(idSchema).min(1).max(6),
  difficulty: difficultySchema,
  status: statusSchema,
  holdout: z.boolean().default(false),
  estimatedMinutes: z.number().int().min(1).max(30).optional(),
  sourceIds: sourceRefListSchema.optional()
};

const exerciseBase = z.strictObject(exerciseBaseShape);

export const singleChoiceExerciseSchema = exerciseBase.extend({
  type: z.literal('single-choice'),
  prompt: z.string().trim().min(10).max(1200),
  options: z.array(optionSchema).min(2).max(8),
  correctOptionId: slugSchema,
  explanation: z.string().trim().min(20).max(2000),
  optionFeedback: z.record(z.string(), z.string().trim().max(600)).optional()
});

export const multipleChoiceExerciseSchema = exerciseBase.extend({
  type: z.literal('multiple-choice'),
  prompt: z.string().trim().min(10).max(1200),
  options: z.array(optionSchema).min(3).max(8),
  correctOptionIds: z.array(slugSchema).min(2).max(6),
  explanation: z.string().trim().min(20).max(2000),
  optionFeedback: z.record(z.string(), z.string().trim().max(600)).optional()
});

export const freeResponseExerciseSchema = exerciseBase.extend({
  type: z.literal('free-response'),
  prompt: z.string().trim().min(10).max(1600),
  guidance: z.string().trim().max(600).optional(),
  sampleAnswer: z.string().trim().min(30).max(3000),
  rubric: rubricSchema
});

export const comparisonExerciseSchema = exerciseBase.extend({
  type: z.literal('comparison'),
  prompt: z.string().trim().min(10).max(1200),
  buckets: z
    .array(z.strictObject({ id: slugSchema, label: shortText }))
    .min(2)
    .max(3),
  items: z
    .array(
      z.strictObject({
        id: slugSchema,
        text: z.string().trim().min(5).max(600),
        bucketId: slugSchema,
        feedback: z.string().trim().min(5).max(600)
      })
    )
    .min(3)
    .max(8),
  explanation: z.string().trim().min(20).max(2000)
});

export const workedExampleExerciseSchema = exerciseBase.extend({
  type: z.literal('worked-example'),
  workedExample: z.strictObject({
    problem: z.string().trim().min(10).max(1600),
    steps: z
      .array(
        z.strictObject({
          title: shortText,
          body: z.string().trim().min(5).max(1200)
        })
      )
      .min(2)
      .max(6)
  }),
  followUp: z.strictObject({
    prompt: z.string().trim().min(10).max(1200),
    options: z.array(optionSchema).min(2).max(6),
    correctOptionId: slugSchema,
    explanation: z.string().trim().min(20).max(1600)
  })
});

export const scenarioExerciseSchema = exerciseBase.extend({
  type: z.literal('scenario'),
  context: z.string().trim().min(30).max(2400),
  prompt: z.string().trim().min(10).max(1200),
  sampleAnswer: z.string().trim().min(30).max(2400),
  constraints: z.array(z.string().trim().min(5).max(240)).min(1).max(6),
  alternatives: z.array(z.string().trim().min(5).max(300)).min(1).max(6),
  rubric: rubricSchema
});

export const multiStepExerciseSchema = exerciseBase.extend({
  type: z.literal('multi-step-scenario'),
  context: z.string().trim().min(30).max(2400),
  steps: z
    .array(
      z.strictObject({
        id: slugSchema,
        title: shortText,
        prompt: z.string().trim().min(10).max(1200),
        options: z.array(optionSchema).min(2).max(6),
        correctOptionId: slugSchema,
        feedback: z.string().trim().min(20).max(1200)
      })
    )
    .min(3)
    .max(5),
  summary: z.string().trim().min(20).max(1600),
  reflectionPrompt: z.string().trim().min(10).max(500)
});

export const reflectionExerciseSchema = exerciseBase.extend({
  type: z.literal('reflection'),
  prompt: z.string().trim().min(10).max(1000),
  guideQuestions: z.array(z.string().trim().min(5).max(300)).min(2).max(6),
  checklist: z.array(z.string().trim().min(3).max(240)).min(2).max(8),
  sampleResponse: z.string().trim().max(2000).optional()
});

export const exerciseSchema = z.discriminatedUnion('type', [
  singleChoiceExerciseSchema,
  multipleChoiceExerciseSchema,
  freeResponseExerciseSchema,
  comparisonExerciseSchema,
  workedExampleExerciseSchema,
  scenarioExerciseSchema,
  multiStepExerciseSchema,
  reflectionExerciseSchema
]);

export type Exercise = z.infer<typeof exerciseSchema>;
export type ExerciseType = Exercise['type'];
export type SingleChoiceExercise = z.infer<typeof singleChoiceExerciseSchema>;
export type MultipleChoiceExercise = z.infer<typeof multipleChoiceExerciseSchema>;
export type FreeResponseExercise = z.infer<typeof freeResponseExerciseSchema>;
export type ComparisonExercise = z.infer<typeof comparisonExerciseSchema>;
export type WorkedExampleExercise = z.infer<typeof workedExampleExerciseSchema>;
export type ScenarioExercise = z.infer<typeof scenarioExerciseSchema>;
export type MultiStepExercise = z.infer<typeof multiStepExerciseSchema>;
export type ReflectionExercise = z.infer<typeof reflectionExerciseSchema>;

export const categorySchema = z.strictObject({
  id: idSchema,
  slug: slugSchema,
  title: shortText,
  description: z.string().trim().min(20).max(400),
  order: z.number().int().min(0).max(99),
  status: statusSchema
});

const conceptFrontmatterBaseSchema = z.strictObject({
  id: idSchema,
  slug: slugSchema,
  title: shortText,
  titleEn: z.string().trim().min(1).max(200).optional(),
  categoryId: idSchema,
  difficulty: difficultySchema,
  priority: prioritySchema,
  estimatedMinutes: z.number().int().min(2).max(15),
  objectives: z.array(z.string().trim().min(5).max(240)).min(2).max(5),
  sourceIds: sourceRefListSchema,
  status: statusSchema,
  updatedAt: isoDateSchema
});

export const conceptFrontmatterSchema = conceptFrontmatterBaseSchema.superRefine(
  (value, context) => {
    if (value.status === 'published' && value.sourceIds.length === 0) {
      context.addIssue({
        code: 'custom',
        path: ['sourceIds'],
        message: 'published concepts must reference at least one human-reviewed source'
      });
    }
  }
);

export type ConceptFrontmatter = z.infer<typeof conceptFrontmatterSchema>;

export const flashcardSchema = z.strictObject({
  id: idSchema,
  conceptIds: z.array(idSchema).min(1).max(4),
  kind: z.enum(['definition', 'reverse', 'discrimination', 'application', 'production']),
  prompt: z.string().trim().min(5).max(600),
  answer: z.string().trim().min(10).max(2000),
  explanation: z.string().trim().max(1600).optional(),
  sourceIds: sourceRefListSchema.optional(),
  status: statusSchema
});

export const scenarioContentSchema = z.strictObject({
  id: idSchema,
  slug: slugSchema,
  title: shortText,
  summary: z.string().trim().min(20).max(600),
  context: z.string().trim().min(30).max(3000),
  conceptIds: z.array(idSchema).min(1).max(6),
  skillIds: z.array(idSchema).min(1).max(6),
  difficulty: difficultySchema,
  estimatedMinutes: z.number().int().min(3).max(20),
  steps: z
    .array(
      z.strictObject({
        id: slugSchema,
        title: shortText,
        prompt: z.string().trim().min(10).max(1200),
        options: z.array(optionSchema).min(2).max(6),
        correctOptionId: slugSchema,
        feedback: z.string().trim().min(20).max(1600),
        alternativeAngle: z.string().trim().max(600).optional()
      })
    )
    .min(3)
    .max(5),
  finalReflection: z.strictObject({
    prompt: z.string().trim().min(10).max(500),
    checklist: rubricSchema
  }),
  summaryNote: z.string().trim().min(20).max(1200),
  sourceIds: sourceRefListSchema.min(1),
  status: statusSchema
});

export const comparisonContentSchema = z.strictObject({
  id: idSchema,
  slug: slugSchema,
  title: shortText,
  description: z.string().trim().min(20).max(600),
  conceptIds: z.array(idSchema).length(2),
  dimensions: z
    .array(
      z.strictObject({
        id: slugSchema,
        label: shortText,
        cells: z.record(z.string(), z.string().trim().min(1).max(800))
      })
    )
    .min(3)
    .max(8),
  caveats: z.array(z.string().trim().min(10).max(600)).min(1).max(5),
  practiceExerciseId: idSchema.optional(),
  sourceIds: sourceRefListSchema.min(1),
  status: statusSchema
});

export const pathSchema = z.strictObject({
  id: idSchema,
  slug: slugSchema,
  title: shortText,
  description: z.string().trim().min(20).max(600),
  objectives: z.array(z.string().trim().min(5).max(240)).min(2).max(6),
  conceptIds: z.array(idSchema).min(1).max(120),
  prerequisitePathIds: z.array(idSchema).max(3).optional(),
  estimatedMinutes: z.number().int().min(10).max(600),
  status: statusSchema
});

export const evidenceFrontmatterSchema = z.strictObject({
  id: idSchema,
  slug: slugSchema,
  title: shortText,
  titleEn: z.string().trim().min(1).max(300).optional(),
  authors: z.array(z.string().trim().min(2).max(200)).min(1).max(8),
  year: z.number().int().min(1800).max(2100),
  type: z.enum([
    'journal-article',
    'book',
    'report',
    'reference',
    'standard',
    'dataset',
    'magazine-article',
    'web-article'
  ]),
  url: httpUrlSchema,
  doi: z
    .string()
    .trim()
    .regex(/^10\.\d{4,9}\/\S+$/, 'DOI must start with 10.')
    .optional(),
  claim: z.string().trim().min(20).max(1000),
  limitations: z.string().trim().min(20).max(1000),
  checkedAt: isoDateSchema,
  sourceIds: sourceRefListSchema.optional(),
  status: statusSchema
});

export const playbookFrontmatterSchema = z.strictObject({
  id: idSchema,
  slug: slugSchema,
  title: shortText,
  summary: z.string().trim().min(20).max(500),
  useWhen: z.array(z.string().trim().min(5).max(300)).min(1).max(6),
  avoidWhen: z.array(z.string().trim().min(5).max(300)).min(1).max(6),
  relatedConceptIds: z.array(idSchema).min(1).max(6),
  relatedExerciseIds: z.array(idSchema).max(8).optional(),
  sourceIds: sourceRefListSchema.min(1),
  status: statusSchema
});

export const challengeSchema = z.strictObject({
  id: idSchema,
  slug: slugSchema,
  title: shortText,
  description: z.string().trim().min(30).max(800),
  instructions: z.array(z.string().trim().min(10).max(500)).min(2).max(8),
  successCriteria: z.array(z.string().trim().min(5).max(300)).min(2).max(8),
  estimatedMinutes: z.number().int().min(5).max(180),
  reflectionPrompts: z.array(z.string().trim().min(5).max(300)).min(2).max(6),
  conceptIds: z.array(idSchema).min(1).max(6),
  consentNote: z.string().trim().max(500).optional(),
  status: statusSchema
});

const dossierDefinitionSchema = z.strictObject({
  term: shortText,
  definition: z.string().trim().min(10).max(700)
});

const dossierPositionSchema = z.strictObject({
  label: shortText,
  strongestArgument: z.string().trim().min(40).max(2400),
  replies: z.array(z.string().trim().min(20).max(1200)).min(1).max(4)
});

const distinctionsSchema = z.strictObject({
  fact: z.array(z.string().trim().min(5).max(600)).min(1).max(6),
  value: z.array(z.string().trim().min(5).max(600)).min(1).max(6),
  forecast: z.array(z.string().trim().min(5).max(600)).min(1).max(6)
});

/**
 * A debate dossier for one recurring disagreement. `question` stays neutral,
 * competing positions carry their strongest case and replies, and the
 * fact/value/forecast lists keep different kinds of disagreement separate.
 */
export const dossierSchema = z
  .strictObject({
    id: idSchema,
    slug: slugSchema,
    title: shortText,
    question: z.string().trim().min(10).max(320),
    summary: z.string().trim().min(40).max(900),
    conceptIds: z.array(idSchema).min(1).max(8),
    definitions: z.array(dossierDefinitionSchema).min(2).max(6),
    sharedPremises: z.array(z.string().trim().min(10).max(600)).min(2).max(6),
    positions: z.array(dossierPositionSchema).min(2).max(3),
    distinctions: distinctionsSchema,
    evidenceIds: z.array(idSchema).min(1).max(12),
    cruxes: z.array(z.string().trim().min(10).max(600)).min(2).max(6),
    shortResponse: z.string().trim().min(30).max(900),
    longResponse: z.string().trim().min(120).max(4000),
    discussionQuestions: z.array(z.string().trim().min(10).max(400)).min(2).max(3),
    status: statusSchema
  })
  .superRefine((value, context) => {
    const terms = new Set<string>();
    value.definitions.forEach((definition, index) => {
      if (terms.has(definition.term)) {
        context.addIssue({
          code: 'custom',
          path: ['definitions', index, 'term'],
          message: 'definition terms must be unique within a dossier'
        });
      }
      terms.add(definition.term);
    });
    const labels = new Set<string>();
    value.positions.forEach((position, index) => {
      if (labels.has(position.label)) {
        context.addIssue({
          code: 'custom',
          path: ['positions', index, 'label'],
          message: 'position labels must be unique within a dossier'
        });
      }
      labels.add(position.label);
    });
  });

export type Category = z.infer<typeof categorySchema>;
export type Flashcard = z.infer<typeof flashcardSchema>;
export type ScenarioContent = z.infer<typeof scenarioContentSchema>;
export type ComparisonContent = z.infer<typeof comparisonContentSchema>;
export type LearningPath = z.infer<typeof pathSchema>;
export type EvidenceFrontmatter = z.infer<typeof evidenceFrontmatterSchema>;
export type PlaybookFrontmatter = z.infer<typeof playbookFrontmatterSchema>;
export type Challenge = z.infer<typeof challengeSchema>;
export type Dossier = z.infer<typeof dossierSchema>;

export const skillSchema = z.strictObject({
  id: idSchema,
  title: shortText,
  description: z.string().trim().min(20).max(400),
  conceptIds: z.array(idSchema).min(1).max(12),
  status: statusSchema
});

export type Skill = z.infer<typeof skillSchema>;
