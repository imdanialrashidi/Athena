import { z } from 'zod';

/** Latin, stable, URL-safe slug. Titles are localized separately. */
export const slugSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug must be lowercase latin kebab-case');

/** Globally namespaced stable identifier, e.g. `logos.logic.straw-man`. */
export const idSchema = z
  .string()
  .min(3)
  .max(120)
  .regex(/^[a-z][a-z0-9-]*(?:\.[a-z0-9][a-z0-9-]*)+$/, 'id must be a namespaced latin identifier');

export const statusSchema = z.enum(['draft', 'reviewed', 'published']);
export type ContentStatus = z.infer<typeof statusSchema>;

export const difficultySchema = z.enum(['beginner', 'intermediate', 'advanced']);
export type Difficulty = z.infer<typeof difficultySchema>;

export const prioritySchema = z.enum(['essential', 'important', 'supplementary']);
export type Priority = z.infer<typeof prioritySchema>;

export const isoDateSchema = z.preprocess(
  (value) => (value instanceof Date ? value.toISOString().slice(0, 10) : value),
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'expected an ISO date (YYYY-MM-DD)')
    .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), 'invalid calendar date')
);

export const httpUrlSchema = z
  .string()
  .url()
  .refine((value) => /^https?:\/\//i.test(value), 'only http(s) URLs are allowed');

const nonEmptyText = z.string().trim().min(1).max(4000);
const shortText = z.string().trim().min(1).max(400);

export const sourceRefListSchema = z.array(idSchema).max(12);

export const personSchema = z.union([
  z.strictObject({ name: shortText, role: shortText.optional() }),
  z.string().trim().min(1).max(200)
]);

export type AcademyFeature = keyof typeof featureFlagsSchema.shape;
export const featureFlagsSchema = z.strictObject({
  evidence: z.boolean(),
  playbook: z.boolean(),
  comparisons: z.boolean(),
  scenarios: z.boolean(),
  challenges: z.boolean(),
  dossiers: z.boolean(),
  journal: z.boolean(),
  holdout: z.boolean()
});

export { nonEmptyText, shortText };
