import { z } from 'zod';
import { featureFlagsSchema, shortText, slugSchema } from './shared.ts';

export const themePresetSchema = z.enum([
  'neutral',
  'indigo',
  'amber',
  'rose',
  'violet',
  'blue',
  'green'
]);

export const academyMotifSchema = z.enum(['converge', 'value', 'orbit', 'grid']);

export const academyConfigSchema = z.strictObject({
  id: z
    .string()
    .min(2)
    .max(32)
    .regex(/^[a-z][a-z0-9-]*$/, 'academy id must be lowercase latin kebab-case'),
  slug: slugSchema,
  name: shortText,
  titleFa: shortText,
  tagline: shortText,
  domainFa: shortText,
  outcomeFa: shortText,
  descriptionFa: z.string().trim().min(40).max(600),
  locale: z.literal('fa-IR'),
  direction: z.literal('rtl'),
  release: z.enum(['public', 'qa']),
  theme: z.strictObject({
    preset: themePresetSchema,
    logo: z
      .string()
      .regex(
        /^[a-z0-9-]+\.svg$/,
        'logo must be an svg filename inside the academy assets directory'
      ),
    motif: academyMotifSchema
  }),
  learning: z.strictObject({
    dailyMinutes: z.number().int().min(5).max(60),
    newCardsPerDay: z.number().int().min(1).max(30),
    reviewMinutes: z.number().int().min(1).max(30),
    lessonMinutes: z.number().int().min(1).max(30),
    practiceMinutes: z.number().int().min(1).max(30),
    reflectionMinutes: z.number().int().min(1).max(10),
    featuredPathId: z.string().regex(/^[a-z][a-z0-9-]*(?:\.[a-z0-9][a-z0-9-]*)+$/)
  }),
  features: featureFlagsSchema,
  labels: z.strictObject({
    practice: shortText,
    library: shortText.optional(),
    review: shortText.optional(),
    progress: shortText.optional(),
    evidence: shortText.optional(),
    playbook: shortText.optional(),
    challenges: shortText.optional(),
    dossiers: shortText.optional(),
    // The bottom bar has five columns, so a long academy label needs a short
    // form there. Sidebar labels stay unchanged.
    mobile: z
      .strictObject({
        library: shortText.optional(),
        review: shortText.optional(),
        practice: shortText.optional()
      })
      .optional()
  }),
  copy: z.strictObject({
    todayHeadline: shortText,
    todayLead: z.string().trim().min(20).max(400),
    practiceLead: z.string().trim().min(20).max(400),
    sessionComplete: z.string().trim().min(10).max(240)
  })
});

export type AcademyConfig = z.infer<typeof academyConfigSchema>;
export type ThemePreset = z.infer<typeof themePresetSchema>;
export type AcademyMotif = z.infer<typeof academyMotifSchema>;

/**
 * An academy config enriched at build time by the registry. `sourceDir` is
 * derived from the file location and is never authored by hand.
 */
export type AcademyDefinition = AcademyConfig & {
  sourceDir: string;
  assetsDir: string;
};

export function parseAcademyConfig(
  input: unknown,
  context: { sourceDir: string }
): AcademyDefinition {
  const result = academyConfigSchema.safeParse(input);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid academy config in ${context.sourceDir}/config.ts:\n${issues}`);
  }
  return {
    ...result.data,
    sourceDir: context.sourceDir,
    assetsDir: `${context.sourceDir}/assets`
  };
}
