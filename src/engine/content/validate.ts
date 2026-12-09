import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse as parseYaml } from 'yaml';
import type { z } from 'zod';
import {
  categorySchema,
  challengeSchema,
  comparisonContentSchema,
  conceptFrontmatterSchema,
  dossierSchema,
  evidenceFrontmatterSchema,
  exerciseSchema,
  flashcardSchema,
  pathSchema,
  playbookFrontmatterSchema,
  scenarioContentSchema,
  skillSchema,
  type Category,
  type Challenge,
  type ComparisonContent,
  type ConceptFrontmatter,
  type Dossier,
  type EvidenceFrontmatter,
  type Exercise,
  type Flashcard,
  type LearningPath,
  type PlaybookFrontmatter,
  type ScenarioContent,
  type Skill
} from '../../schemas/content.ts';
import { parseAcademyConfig, type AcademyDefinition } from '../../schemas/academy.ts';
import type { AcademyFeature } from '../../schemas/shared.ts';
import { gatedKindLabel, selectPublished } from './publish.ts';
import { assertSafeAcademyMark } from './svg.ts';

export interface Loaded<T> {
  data: T;
  file: string;
  body?: string;
}

export interface LoadedAcademy {
  config: AcademyDefinition;
  categories: Loaded<Category>[];
  skills: Loaded<Skill>[];
  concepts: Loaded<ConceptFrontmatter>[];
  cards: Loaded<Flashcard>[];
  exercises: Loaded<Exercise>[];
  scenarios: Loaded<ScenarioContent>[];
  comparisons: Loaded<ComparisonContent>[];
  paths: Loaded<LearningPath>[];
  evidence: Loaded<EvidenceFrontmatter>[];
  playbooks: Loaded<PlaybookFrontmatter>[];
  challenges: Loaded<Challenge>[];
  dossiers: Loaded<Dossier>[];
}

export interface ValidationIssue {
  file: string;
  message: string;
}

export interface InventoryRow {
  academyId: string;
  name: string;
  release: string;
  categories: number;
  concepts: number;
  flashcards: number;
  exercises: number;
  scenarios: number;
  paths: number;
  evidence: number;
  comparisons: number;
  playbooks: number;
  challenges: number;
  dossiers: number;
  holdout: number;
}

export interface ValidationResult {
  ok: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  inventory: InventoryRow[];
  academies: LoadedAcademy[];
}

const DEMO_TARGETS = {
  categories: 3,
  concepts: 12,
  flashcards: 36,
  exercises: 16,
  scenarios: 3,
  paths: 2,
  evidence: 4,
  comparisons: 2,
  playbooks: 4,
  challenges: 3,
  dossiers: 30,
  holdout: 6
};

/**
 * Coverage minima are approved release assertions for fixtures that ship the
 * feature. A feature that is intentionally off must not be required to
 * publish records of its type.
 */
const DEMO_FEATURE_TARGETS: Partial<Record<keyof typeof DEMO_TARGETS, AcademyFeature>> = {
  scenarios: 'scenarios',
  evidence: 'evidence',
  comparisons: 'comparisons',
  playbooks: 'playbook',
  challenges: 'challenges',
  dossiers: 'dossiers',
  holdout: 'holdout'
};

/** Exposed so the feature-gated coverage rule can be tested in isolation. */
export function requiredDemoMinimums(
  features: Record<AcademyFeature, boolean>
): Array<[keyof typeof DEMO_TARGETS, number]> {
  return (Object.entries(DEMO_TARGETS) as Array<[keyof typeof DEMO_TARGETS, number]>).filter(
    ([key]) => {
      const feature = DEMO_FEATURE_TARGETS[key];
      return !feature || features[feature];
    }
  );
}

const EXERCISE_TYPES = [
  'single-choice',
  'multiple-choice',
  'free-response',
  'comparison',
  'worked-example',
  'scenario',
  'multi-step-scenario',
  'reflection'
];

const CARD_KINDS = ['definition', 'reverse', 'discrimination', 'application', 'production'];

const HOLDOUT_TYPES = new Set([
  'single-choice',
  'multiple-choice',
  'comparison',
  'worked-example',
  'multi-step-scenario',
  'free-response'
]);

/**
 * Reads and validates all academies under `<root>/academies`. Used by the
 * content command and by negative-path tests. It never writes to the tree.
 */
export async function validateContentRepository(
  root: string,
  options: { academy?: string; demo?: boolean; now?: Date } = {}
): Promise<ValidationResult> {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const academiesRoot = path.join(root, 'academies');
  let folderNames: string[];
  try {
    const entries = await readdir(academiesRoot, { withFileTypes: true });
    folderNames = entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
  } catch {
    errors.push({ file: academiesRoot, message: 'پوشهٔ academies پیدا نشد.' });
    return { ok: false, errors, warnings, inventory: [], academies: [] };
  }

  const loaded: LoadedAcademy[] = [];
  for (const folder of folderNames) {
    if (options.academy && folder !== options.academy) continue;
    const configPath = path.join(academiesRoot, folder, 'config.ts');
    try {
      await stat(configPath);
    } catch {
      continue;
    }
    try {
      const module = (await import(pathToFileURL(configPath).href)) as {
        default: unknown;
      };
      const config = parseAcademyConfig(module.default, { sourceDir: `academies/${folder}` });
      await assertAcademyMark(root, config, errors);
      const academy = await loadAcademy(root, folder, config, errors);
      loaded.push(academy);
    } catch (error) {
      errors.push({
        file: configPath,
        message: error instanceof Error ? error.message : 'خطای نامشخص در خواندن config'
      });
    }
  }

  if (loaded.length === 0) {
    errors.push({ file: academiesRoot, message: 'هیچ آکادمی معتبری پیدا نشد.' });
  }

  const seenGlobalIds = new Map<string, string>();
  const inventory: InventoryRow[] = [];
  const now = options.now ?? new Date();

  for (const academy of loaded) {
    validateAcademy(academy, errors, warnings, seenGlobalIds, now, options.demo !== false);
    inventory.push(inventoryFor(academy));
  }

  return { ok: errors.length === 0, errors, warnings, inventory, academies: loaded };
}

async function assertAcademyMark(
  root: string,
  config: AcademyDefinition,
  errors: ValidationIssue[]
): Promise<void> {
  const markPath = path.join(root, config.assetsDir, config.theme.logo);
  try {
    const source = await readFile(markPath, 'utf8');
    assertSafeAcademyMark(source);
  } catch (error) {
    errors.push({
      file: markPath,
      message: error instanceof Error ? error.message : 'نشان آکادمی خوانده یا اعتبارسنجی نشد.'
    });
  }
}

async function loadAcademy(
  root: string,
  folder: string,
  config: AcademyDefinition,
  errors: ValidationIssue[]
): Promise<LoadedAcademy> {
  const contentDir = path.join(root, 'academies', folder, 'content');
  const loadJson = async <T>(file: string, schema: z.ZodType<T>): Promise<Loaded<T>[]> => {
    const absolute = path.join(contentDir, file);
    try {
      const raw = await readFile(absolute, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) {
        errors.push({ file: absolute, message: 'فایل باید یک آرایهٔ JSON باشد.' });
        return [];
      }
      const result: Loaded<T>[] = [];
      parsed.forEach((entry, index) => {
        const validated = schema.safeParse(entry);
        if (!validated.success) {
          for (const issue of validated.error.issues) {
            errors.push({
              file: absolute,
              message: `[${index}].${issue.path.join('.') || '(root)'}: ${issue.message}`
            });
          }
        } else {
          result.push({ data: validated.data, file: absolute });
        }
      });
      return result;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        errors.push({
          file: absolute,
          message: error instanceof Error ? error.message : 'خطا در خواندن فایل'
        });
      } else {
        errors.push({ file: absolute, message: 'فایل لازم وجود ندارد.' });
      }
      return [];
    }
  };

  const loadMarkdown = async <T>(directory: string, schema: z.ZodType<T>): Promise<Loaded<T>[]> => {
    const absoluteDir = path.join(contentDir, directory);
    const files = await listMarkdownFiles(absoluteDir);
    const records: Loaded<T>[] = [];
    for (const absolute of files) {
      const raw = await readFile(absolute, 'utf8');
      const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
      if (!match) {
        errors.push({ file: absolute, message: 'frontmatter YAML معتبر نیست.' });
        continue;
      }
      try {
        const frontmatter = parseYaml(match[1] ?? '') as unknown;
        const validated = schema.safeParse(frontmatter);
        if (!validated.success) {
          for (const issue of validated.error.issues) {
            errors.push({
              file: absolute,
              message: `${issue.path.join('.') || '(frontmatter)'}: ${issue.message}`
            });
          }
          continue;
        }
        const body = match[2] ?? '';
        validateEditorialBody(absolute, body, directory, errors);
        records.push({ data: validated.data, file: absolute, body });
      } catch (error) {
        errors.push({
          file: absolute,
          message: error instanceof Error ? error.message : 'YAML نامعتبر'
        });
      }
    }
    return records;
  };

  const [
    categories,
    skills,
    cards,
    exercises,
    scenarios,
    comparisons,
    paths,
    challenges,
    dossiers,
    concepts,
    evidence,
    playbooks
  ] = await Promise.all([
    loadJson('categories.json', categorySchema),
    loadJson('skills.json', skillSchema),
    loadJson('flashcards.json', flashcardSchema),
    loadJson('exercises.json', exerciseSchema),
    loadJson('scenarios.json', scenarioContentSchema),
    loadJson('comparisons.json', comparisonContentSchema),
    loadJson('paths.json', pathSchema),
    loadJson('challenges.json', challengeSchema),
    loadJson('dossiers.json', dossierSchema),
    loadMarkdown('concepts', conceptFrontmatterSchema),
    loadMarkdown('evidence', evidenceFrontmatterSchema),
    loadMarkdown('playbooks', playbookFrontmatterSchema)
  ]);

  return {
    config,
    categories,
    skills,
    cards,
    exercises,
    scenarios,
    comparisons,
    paths,
    challenges,
    dossiers,
    concepts,
    evidence,
    playbooks
  };
}

/**
 * Astro's collection loaders read `**\/*.md`, so the CLI must validate the
 * same corpus. Matching the discovery rule is safer than assuming a flat
 * authoring layout that the build does not enforce.
 */
async function listMarkdownFiles(directory: string): Promise<string[]> {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    return [];
  }
  const files: string[] = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await listMarkdownFiles(absolute)));
    else if (entry.isFile() && entry.name.endsWith('.md')) files.push(absolute);
  }
  return files;
}

function validateEditorialBody(
  file: string,
  body: string,
  directory: string,
  errors: ValidationIssue[]
): void {
  const plain = body.trim();
  if (!plain) {
    errors.push({ file, message: 'متن Markdown خالی است.' });
    return;
  }
  const withoutCode = plain
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`\n]*`/g, '')
    .replace(/<https?:\/\/[^ >\n]+>/gi, '')
    .replace(/<mailto:[^ >\n]+>/gi, '');
  if (
    /<\/?[A-Za-z][^>]*>/.test(withoutCode) ||
    /<!--|<![A-Z]|<\?/i.test(withoutCode) ||
    /javascript:/i.test(withoutCode)
  ) {
    errors.push({
      file,
      message:
        'HTML خام در متن مجاز نیست؛ Markdown را بدون تگ بنویس یا نمونهٔ کد را در بلوک کد قرار بده.'
    });
  }
  if (/TODO|FIXME|لورم ایپسوم|lorem ipsum|placeholder/i.test(plain)) {
    errors.push({ file, message: 'متن حاوی placeholder یا TODO است.' });
  }
  if (directory === 'concepts') {
    if ([...plain].length < 1200) {
      errors.push({ file, message: 'متن مفهوم کمتر از حد لازم برای یک درس ۲–۵ دقیقه‌ای است.' });
    }
    const headings = [...plain.matchAll(/^##\s+(.+)$/gm)].map((match) => match[1]?.trim() ?? '');
    for (const required of ['تعریف', 'مثال', 'کاربرد', 'خطا']) {
      if (!headings.some((heading) => heading.includes(required))) {
        errors.push({ file, message: `بخش «${required}» در متن مفهوم پیدا نشد.` });
      }
    }
  } else if (directory === 'evidence' && [...plain].length < 300) {
    errors.push({ file, message: 'خلاصهٔ منبع کوتاه‌تر از حد قابل‌قبول است.' });
  } else if (directory === 'playbooks' && [...plain].length < 500) {
    errors.push({ file, message: 'متن تاکتیک کوتاه‌تر از حد قابل‌قبول است.' });
  }
}

function validateAcademy(
  academy: LoadedAcademy,
  errors: ValidationIssue[],
  warnings: ValidationIssue[],
  seenGlobalIds: Map<string, string>,
  now: Date,
  enforceDemo: boolean
): void {
  const config = academy.config;
  const categoryById = new Map(academy.categories.map((item) => [item.data.id, item]));
  const skillById = new Map(academy.skills.map((item) => [item.data.id, item]));
  const conceptById = new Map(academy.concepts.map((item) => [item.data.id, item]));
  const sourceById = new Map(academy.evidence.map((item) => [item.data.id, item]));
  const exerciseById = new Map(academy.exercises.map((item) => [item.data.id, item]));
  const pathById = new Map(academy.paths.map((item) => [item.data.id, item]));

  const publicAcademy = config.release === 'public';
  const target = enforceDemo && publicAcademy;

  const selection = selectPublished(
    {
      categories: academy.categories,
      skills: academy.skills,
      concepts: academy.concepts,
      cards: academy.cards,
      exercises: academy.exercises,
      scenarios: academy.scenarios,
      comparisons: academy.comparisons,
      paths: academy.paths,
      evidence: academy.evidence,
      playbooks: academy.playbooks,
      challenges: academy.challenges,
      dossiers: academy.dossiers
    },
    config
  );
  for (const key of selection.gated) {
    errors.push({
      file: path.join(config.sourceDir, 'content'),
      message: `${gatedKindLabel(key)} منتشرشده برای آکادمی با قابلیت خاموش وجود دارد.`
    });
  }

  const allCollections = [
    ...academy.categories,
    ...academy.skills,
    ...academy.concepts,
    ...academy.cards,
    ...academy.exercises,
    ...academy.scenarios,
    ...academy.comparisons,
    ...academy.paths,
    ...academy.evidence,
    ...academy.playbooks,
    ...academy.challenges,
    ...academy.dossiers
  ];

  for (const entity of allCollections) {
    const id = (entity.data as unknown as { id: string }).id;
    if (!id.startsWith(`${config.id}.`)) {
      errors.push({ file: entity.file, message: `شناسه باید با ${config.id}. شروع شود: ${id}` });
    }
    const previous = seenGlobalIds.get(id);
    if (previous) {
      errors.push({ file: entity.file, message: `شناسهٔ تکراری ${id} (قبلاً در ${previous})` });
    } else {
      seenGlobalIds.set(id, entity.file);
    }
  }

  uniqueSlug(academy.categories, 'دسته', errors);
  uniqueSlug(academy.concepts, 'مفهوم', errors);
  uniqueSlug(academy.evidence, 'منبع', errors);
  uniqueSlug(academy.playbooks, 'تاکتیک', errors);
  uniqueSlug(academy.scenarios, 'سناریو', errors);
  uniqueSlug(academy.comparisons, 'مقایسه', errors);
  uniqueSlug(academy.paths, 'مسیر', errors);
  uniqueSlug(academy.challenges, 'چالش', errors);
  uniqueSlug(academy.dossiers, 'پروندهٔ مناظره', errors);

  const categoryOrders = new Map<number, string>();
  for (const category of academy.categories) {
    if (!Number.isInteger(category.data.order)) {
      errors.push({ file: category.file, message: 'ترتیب دسته باید عدد صحیح باشد.' });
    }
    const previous = categoryOrders.get(category.data.order);
    if (previous) {
      errors.push({
        file: category.file,
        message: `ترتیب دسته ${category.data.order} تکراری است (قبلاً در ${previous}).`
      });
    } else {
      categoryOrders.set(category.data.order, category.file);
    }
  }

  for (const skill of academy.skills) {
    checkRefs(skill.file, skill.data.conceptIds, conceptById, 'conceptId', errors);
    checkPublishedRefs(
      skill.file,
      skill.data.conceptIds,
      conceptById,
      'conceptId',
      skill.data.status,
      errors
    );
  }

  for (const concept of academy.concepts) {
    checkRefs(
      concept.file,
      concept.data.categoryId ? [concept.data.categoryId] : [],
      categoryById,
      'categoryId',
      errors
    );
    checkRefs(concept.file, concept.data.sourceIds, sourceById, 'sourceId', errors);
    checkPublishedRefs(
      concept.file,
      concept.data.categoryId ? [concept.data.categoryId] : [],
      categoryById,
      'categoryId',
      concept.data.status,
      errors
    );
    checkPublishedRefs(
      concept.file,
      concept.data.sourceIds,
      sourceById,
      'sourceId',
      concept.data.status,
      errors
    );
    if (concept.data.status !== 'published') {
      warnings.push({
        file: concept.file,
        message: 'مفهوم منتشرنشده در خروجی عمومی ساخته نمی‌شود.'
      });
    }
  }

  for (const card of academy.cards) {
    checkRefs(card.file, card.data.conceptIds, conceptById, 'conceptId', errors);
    checkRefs(card.file, card.data.sourceIds ?? [], sourceById, 'sourceId', errors);
    checkPublishedRefs(
      card.file,
      card.data.conceptIds,
      conceptById,
      'conceptId',
      card.data.status,
      errors
    );
    checkPublishedRefs(
      card.file,
      card.data.sourceIds ?? [],
      sourceById,
      'sourceId',
      card.data.status,
      errors
    );
  }

  const holdoutExercises = academy.exercises.filter((exercise) => exercise.data.holdout);
  const allExerciseIds = new Set(academy.exercises.map((exercise) => exercise.data.id));

  for (const exercise of academy.exercises) {
    checkRefs(exercise.file, exercise.data.conceptIds, conceptById, 'conceptId', errors);
    checkRefs(exercise.file, exercise.data.skillIds, skillById, 'skillId', errors);
    checkRefs(exercise.file, exercise.data.sourceIds ?? [], sourceById, 'sourceId', errors);
    checkPublishedRefs(
      exercise.file,
      exercise.data.conceptIds,
      conceptById,
      'conceptId',
      exercise.data.status,
      errors
    );
    checkPublishedRefs(
      exercise.file,
      exercise.data.skillIds,
      skillById,
      'skillId',
      exercise.data.status,
      errors
    );
    checkPublishedRefs(
      exercise.file,
      exercise.data.sourceIds ?? [],
      sourceById,
      'sourceId',
      exercise.data.status,
      errors
    );
    validateExerciseOptions(exercise, errors);
    if (exercise.data.holdout && !HOLDOUT_TYPES.has(exercise.data.type)) {
      errors.push({
        file: exercise.file,
        message:
          'آیتم‌های holdout باید عینی یا پاسخ آزاد با rubric خودارزیابی باشند؛ انواع تأملی/سناریوی آزاد پشتیبانی نمی‌شوند.'
      });
    }
  }

  for (const scenario of academy.scenarios) {
    checkRefs(scenario.file, scenario.data.conceptIds, conceptById, 'conceptId', errors);
    checkRefs(scenario.file, scenario.data.skillIds, skillById, 'skillId', errors);
    checkRefs(scenario.file, scenario.data.sourceIds, sourceById, 'sourceId', errors);
    checkPublishedRefs(
      scenario.file,
      scenario.data.conceptIds,
      conceptById,
      'conceptId',
      scenario.data.status,
      errors
    );
    checkPublishedRefs(
      scenario.file,
      scenario.data.skillIds,
      skillById,
      'skillId',
      scenario.data.status,
      errors
    );
    checkPublishedRefs(
      scenario.file,
      scenario.data.sourceIds,
      sourceById,
      'sourceId',
      scenario.data.status,
      errors
    );
    validateScenarioSteps(scenario, errors);
  }

  for (const comparison of academy.comparisons) {
    checkRefs(comparison.file, comparison.data.conceptIds, conceptById, 'conceptId', errors);
    checkRefs(comparison.file, comparison.data.sourceIds, sourceById, 'sourceId', errors);
    checkPublishedRefs(
      comparison.file,
      comparison.data.conceptIds,
      conceptById,
      'conceptId',
      comparison.data.status,
      errors
    );
    checkPublishedRefs(
      comparison.file,
      comparison.data.sourceIds,
      sourceById,
      'sourceId',
      comparison.data.status,
      errors
    );
    checkPublishedRefs(
      comparison.file,
      comparison.data.practiceExerciseId ? [comparison.data.practiceExerciseId] : [],
      exerciseById,
      'exerciseId',
      comparison.data.status,
      errors
    );
    const compared = new Set(comparison.data.conceptIds);
    for (const dimension of comparison.data.dimensions) {
      for (const conceptId of compared) {
        if (!dimension.cells[conceptId]?.trim()) {
          errors.push({
            file: comparison.file,
            message: `بُعد «${dimension.label}» برای ${conceptId} سلول ندارد.`
          });
        }
      }
    }
    if (
      comparison.data.practiceExerciseId &&
      !allExerciseIds.has(comparison.data.practiceExerciseId)
    ) {
      errors.push({ file: comparison.file, message: 'تمرین مقایسه وجود ندارد.' });
    }
    if (
      comparison.data.practiceExerciseId &&
      holdoutExercises.some((exercise) => exercise.data.id === comparison.data.practiceExerciseId)
    ) {
      errors.push({ file: comparison.file, message: 'تمرین مقایسه نباید از بانک holdout باشد.' });
    }
  }

  for (const path of academy.paths) {
    checkRefs(path.file, path.data.conceptIds, conceptById, 'conceptId', errors);
    checkRefs(
      path.file,
      path.data.prerequisitePathIds ?? [],
      pathById,
      'prerequisitePathId',
      errors
    );
    checkPublishedRefs(
      path.file,
      path.data.conceptIds,
      conceptById,
      'conceptId',
      path.data.status,
      errors
    );
    checkPublishedRefs(
      path.file,
      path.data.prerequisitePathIds ?? [],
      pathById,
      'prerequisitePathId',
      path.data.status,
      errors
    );
  }

  for (const playbook of academy.playbooks) {
    checkRefs(playbook.file, playbook.data.relatedConceptIds, conceptById, 'conceptId', errors);
    checkRefs(
      playbook.file,
      playbook.data.relatedExerciseIds ?? [],
      exerciseById,
      'exerciseId',
      errors
    );
    checkRefs(playbook.file, playbook.data.sourceIds, sourceById, 'sourceId', errors);
    checkPublishedRefs(
      playbook.file,
      playbook.data.relatedConceptIds,
      conceptById,
      'conceptId',
      playbook.data.status,
      errors
    );
    checkPublishedRefs(
      playbook.file,
      playbook.data.relatedExerciseIds ?? [],
      exerciseById,
      'exerciseId',
      playbook.data.status,
      errors
    );
    checkPublishedRefs(
      playbook.file,
      playbook.data.sourceIds,
      sourceById,
      'sourceId',
      playbook.data.status,
      errors
    );
    for (const exerciseId of playbook.data.relatedExerciseIds ?? []) {
      if (holdoutExercises.some((exercise) => exercise.data.id === exerciseId)) {
        errors.push({ file: playbook.file, message: 'تاکتیک نباید به holdout ارجاع دهد.' });
      }
    }
  }

  for (const challenge of academy.challenges) {
    checkRefs(challenge.file, challenge.data.conceptIds, conceptById, 'conceptId', errors);
    checkPublishedRefs(
      challenge.file,
      challenge.data.conceptIds,
      conceptById,
      'conceptId',
      challenge.data.status,
      errors
    );
  }

  for (const dossier of academy.dossiers) {
    checkRefs(dossier.file, dossier.data.conceptIds, conceptById, 'conceptId', errors);
    checkRefs(dossier.file, dossier.data.evidenceIds, sourceById, 'evidenceId', errors);
    checkPublishedRefs(
      dossier.file,
      dossier.data.conceptIds,
      conceptById,
      'conceptId',
      dossier.data.status,
      errors
    );
    checkPublishedRefs(
      dossier.file,
      dossier.data.evidenceIds,
      sourceById,
      'evidenceId',
      dossier.data.status,
      errors
    );
  }

  for (const source of academy.evidence) {
    const checked = Date.parse(source.data.checkedAt);
    if (checked > now.getTime() + 24 * 60 * 60 * 1000) {
      errors.push({ file: source.file, message: 'تاریخ بررسی منبع در آینده است.' });
    }
    if (source.data.status !== 'published') {
      warnings.push({ file: source.file, message: 'منبع منتشرنشده در خروجی عمومی ساخته نمی‌شود.' });
    }
  }

  const publishedCounts = {
    categories: selection.counts.categories,
    concepts: selection.counts.concepts,
    flashcards: selection.counts.cards,
    exercises: selection.counts.exercises,
    scenarios: selection.counts.scenarios,
    paths: selection.counts.paths,
    evidence: selection.counts.evidence,
    comparisons: selection.counts.comparisons,
    playbooks: selection.counts.playbooks,
    challenges: selection.counts.challenges,
    dossiers: selection.counts.dossiers,
    holdout: selection.counts.holdout
  };

  if (target) {
    for (const [key, minimum] of requiredDemoMinimums(config.features)) {
      if (publishedCounts[key] < minimum) {
        errors.push({
          file: path.join(config.sourceDir, 'content'),
          message: `هدف محتوای نسخهٔ اول: ${key} باید دست‌کم ${minimum} باشد؛ اکنون ${publishedCounts[key]} است.`
        });
      }
    }
    const types = new Set(selection.exercises.map((exercise) => exercise.data.type));
    for (const type of EXERCISE_TYPES) {
      if (!types.has(type as Exercise['type'])) {
        errors.push({
          file: path.join(config.sourceDir, 'content', 'exercises.json'),
          message: `نوع تمرین ${type} در مجموعهٔ منتشرشده پوشش داده نشده است.`
        });
      }
    }
    const kinds = new Set(selection.cards.map((card) => card.data.kind));
    for (const kind of CARD_KINDS) {
      if (!kinds.has(kind as Flashcard['kind'])) {
        errors.push({
          file: path.join(config.sourceDir, 'content', 'flashcards.json'),
          message: `نوع کارت ${kind} در مجموعهٔ منتشرشده پوشش داده نشده است.`
        });
      }
    }
    const featured = selection.paths.find(
      (item) => item.data.id === config.learning.featuredPathId
    );
    if (!featured) {
      errors.push({
        file: config.sourceDir + '/config.ts',
        message: 'featuredPathId به یک مسیر منتشرشده اشاره نمی‌کند.'
      });
    }
    for (const comparison of academy.comparisons) {
      if (comparison.data.practiceExerciseId === undefined) {
        errors.push({ file: comparison.file, message: 'مقایسهٔ عمومی تمرین تمایز مرتبط ندارد.' });
      }
    }
  }

  const ids = new Set(
    allCollections.map((entity) => (entity.data as unknown as { id: string }).id)
  );
  if (ids.size !== allCollections.length) {
    warnings.push({
      file: config.sourceDir,
      message: 'برخی شناسه‌ها بین انواع محتوا تکرار شده‌اند.'
    });
  }
}

function uniqueSlug<T extends { slug: string }>(
  entities: Array<Loaded<T>>,
  label: string,
  errors: ValidationIssue[]
): void {
  const seen = new Set<string>();
  for (const entity of entities) {
    if (seen.has(entity.data.slug)) {
      errors.push({ file: entity.file, message: `slug تکراری ${label}: ${entity.data.slug}` });
    }
    seen.add(entity.data.slug);
  }
}

function checkRefs<T>(
  file: string,
  ids: string[],
  known: Map<string, Loaded<T>>,
  label: string,
  errors: ValidationIssue[]
): void {
  for (const id of ids) {
    if (!known.has(id)) {
      errors.push({ file, message: `${label} ${id} در آکادمی وجود ندارد.` });
    }
  }
}

/**
 * A published entity may only point at published rows: the repository drops
 * drafts before rendering, so a published→draft reference silently removes
 * content or prints a raw id. Draft entities may reference anything.
 */
function checkPublishedRefs<T extends { status: string }>(
  file: string,
  ids: string[],
  known: Map<string, Loaded<T>>,
  label: string,
  ownerStatus: string,
  errors: ValidationIssue[]
): void {
  if (ownerStatus !== 'published') return;
  for (const id of ids) {
    const entity = known.get(id);
    if (entity && entity.data.status !== 'published') {
      errors.push({
        file,
        message: `${label} ${id} منتشر نشده است و نمی‌تواند از محتوای منتشرشده ارجاع بگیرد.`
      });
    }
  }
}

function validateExerciseOptions(exercise: Loaded<Exercise>, errors: ValidationIssue[]): void {
  const data = exercise.data;
  if (data.type === 'single-choice' || data.type === 'multiple-choice') {
    const optionIds = new Set(data.options.map((option) => option.id));
    if (optionIds.size !== data.options.length) {
      errors.push({ file: exercise.file, message: 'شناسهٔ گزینه‌های تمرین تکراری است.' });
    }
    const correctIds =
      data.type === 'single-choice' ? [data.correctOptionId] : data.correctOptionIds;
    for (const correctId of correctIds) {
      if (!optionIds.has(correctId)) {
        errors.push({ file: exercise.file, message: `گزینهٔ صحیح ${correctId} وجود ندارد.` });
      }
    }
    for (const feedbackId of Object.keys(data.optionFeedback ?? {})) {
      if (!optionIds.has(feedbackId)) {
        errors.push({
          file: exercise.file,
          message: `بازخورد گزینهٔ ناموجود ${feedbackId} تعریف شده است.`
        });
      }
    }
  } else if (data.type === 'comparison') {
    const bucketIds = new Set(data.buckets.map((bucket) => bucket.id));
    if (bucketIds.size !== data.buckets.length) {
      errors.push({ file: exercise.file, message: 'شناسهٔ دسته‌های مقایسه تکراری است.' });
    }
    for (const item of data.items) {
      if (!bucketIds.has(item.bucketId)) {
        errors.push({
          file: exercise.file,
          message: `دستهٔ ${item.bucketId} برای آیتم مقایسه وجود ندارد.`
        });
      }
    }
  } else if (data.type === 'worked-example') {
    if (!data.followUp.options.some((option) => option.id === data.followUp.correctOptionId)) {
      errors.push({ file: exercise.file, message: 'گزینهٔ صحیح سؤال مثال حل‌شده وجود ندارد.' });
    }
  } else if (data.type === 'multi-step-scenario') {
    for (const step of data.steps) {
      if (!step.options.some((option) => option.id === step.correctOptionId)) {
        errors.push({ file: exercise.file, message: `گزینهٔ صحیح گام ${step.id} وجود ندارد.` });
      }
    }
  }
}

function validateScenarioSteps(scenario: Loaded<ScenarioContent>, errors: ValidationIssue[]): void {
  if (scenario.data.steps.length < 3 || scenario.data.steps.length > 5) {
    errors.push({
      file: scenario.file,
      message: 'سناریوی چندمرحله‌ای باید ۳ تا ۵ گام داشته باشد.'
    });
  }
  for (const step of scenario.data.steps) {
    if (!step.options.some((option) => option.id === step.correctOptionId)) {
      errors.push({ file: scenario.file, message: `گزینهٔ صحیح گام ${step.id} وجود ندارد.` });
    }
  }
}

export function inventoryFor(academy: LoadedAcademy): InventoryRow {
  return {
    academyId: academy.config.id,
    name: academy.config.name,
    release: academy.config.release,
    categories: academy.categories.filter((item) => item.data.status === 'published').length,
    concepts: academy.concepts.filter((item) => item.data.status === 'published').length,
    flashcards: academy.cards.filter((item) => item.data.status === 'published').length,
    exercises: academy.exercises.filter(
      (item) => !item.data.holdout && item.data.status === 'published'
    ).length,
    scenarios: academy.scenarios.filter((item) => item.data.status === 'published').length,
    paths: academy.paths.filter((item) => item.data.status === 'published').length,
    evidence: academy.evidence.filter((item) => item.data.status === 'published').length,
    comparisons: academy.comparisons.filter((item) => item.data.status === 'published').length,
    playbooks: academy.playbooks.filter((item) => item.data.status === 'published').length,
    challenges: academy.challenges.filter((item) => item.data.status === 'published').length,
    dossiers: academy.dossiers.filter((item) => item.data.status === 'published').length,
    holdout: academy.exercises.filter(
      (item) => item.data.holdout && item.data.status === 'published'
    ).length
  };
}

export function formatInventory(rows: InventoryRow[]): string {
  const header =
    '| Academy | Release | Categories | Concepts | Flashcards | Exercises | Scenarios | Paths | Evidence | Comparisons | Playbooks | Challenges | Dossiers | Holdout |';
  const divider =
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |';
  return [
    header,
    divider,
    ...rows.map(
      (row) =>
        `| ${row.name} | ${row.release} | ${row.categories} | ${row.concepts} | ${row.flashcards} | ${row.exercises} | ${row.scenarios} | ${row.paths} | ${row.evidence} | ${row.comparisons} | ${row.playbooks} | ${row.challenges} | ${row.dossiers} | ${row.holdout} |`
    )
  ].join('\n');
}
