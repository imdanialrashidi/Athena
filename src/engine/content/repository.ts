import { getCollection, render } from 'astro:content';
import type { AcademyDefinition } from '../../schemas/academy.ts';
import type {
  Category,
  Challenge,
  ComparisonContent,
  ConceptFrontmatter,
  Dossier,
  EvidenceFrontmatter,
  Exercise,
  Flashcard,
  LearningPath,
  PlaybookFrontmatter,
  ScenarioContent,
  Skill
} from '../../schemas/content.ts';
import { getAcademy } from './academy-registry.ts';
import { selectPublished } from './publish.ts';

type RawEntry = {
  id: string;
  data: unknown;
  body?: string;
  filePath?: string;
};

export interface MarkdownRecord<T> {
  id: string;
  data: T;
  body: string;
  filePath?: string;
  entry: RawEntry;
}

export interface AcademyContent {
  academy: AcademyDefinition;
  categories: Category[];
  skills: Skill[];
  concepts: MarkdownRecord<ConceptFrontmatter>[];
  cards: Flashcard[];
  exercises: Exercise[];
  holdout: Exercise[];
  scenarios: ScenarioContent[];
  comparisons: ComparisonContent[];
  paths: LearningPath[];
  evidence: MarkdownRecord<EvidenceFrontmatter>[];
  playbooks: MarkdownRecord<PlaybookFrontmatter>[];
  challenges: Challenge[];
  dossiers: Dossier[];
}

const cache = new Map<string, Promise<AcademyContent>>();

function collectionKey(academyId: string, name: string): string {
  return `${academyId}__${name}`;
}

async function readCollection(academyId: string, name: string): Promise<RawEntry[]> {
  const entries = (await getCollection(
    collectionKey(academyId, name) as never
  )) as unknown as RawEntry[];
  return entries;
}

function byText(a: { title: string }, b: { title: string }): number {
  return a.title.localeCompare(b.title, 'fa');
}

/**
 * Loads one academy's published content. The UI never imports a specific
 * academy's files; all access goes through this repository.
 */
export async function loadAcademyContent(slug: string): Promise<AcademyContent> {
  const cached = cache.get(slug);
  if (cached) return cached;

  const promise = loadAcademyContentUncached(slug);
  cache.set(slug, promise);
  try {
    return await promise;
  } catch (error) {
    cache.delete(slug);
    throw error;
  }
}

async function loadAcademyContentUncached(slug: string): Promise<AcademyContent> {
  const academy = getAcademy(slug);
  if (!academy) throw new Error(`Unknown academy: ${slug}`);

  const [
    categoryEntries,
    skillEntries,
    conceptEntries,
    cardEntries,
    exerciseEntries,
    scenarioEntries,
    comparisonEntries,
    pathEntries,
    evidenceEntries,
    playbookEntries,
    challengeEntries,
    dossierEntries
  ] = await Promise.all([
    readCollection(academy.id, 'categories'),
    readCollection(academy.id, 'skills'),
    readCollection(academy.id, 'concepts'),
    readCollection(academy.id, 'flashcards'),
    readCollection(academy.id, 'exercises'),
    readCollection(academy.id, 'scenarios'),
    readCollection(academy.id, 'comparisons'),
    readCollection(academy.id, 'paths'),
    readCollection(academy.id, 'evidence'),
    readCollection(academy.id, 'playbooks'),
    readCollection(academy.id, 'challenges'),
    readCollection(academy.id, 'dossiers')
  ]);

  const selected = selectPublished(
    {
      categories: categoryEntries.map((entry) => entry.data as Category),
      skills: skillEntries.map((entry) => entry.data as Skill),
      concepts: conceptEntries.map(toMarkdownRecord<ConceptFrontmatter>),
      cards: cardEntries.map((entry) => entry.data as Flashcard),
      exercises: exerciseEntries.map((entry) => entry.data as Exercise),
      scenarios: scenarioEntries.map((entry) => entry.data as ScenarioContent),
      comparisons: comparisonEntries.map((entry) => entry.data as ComparisonContent),
      paths: pathEntries.map((entry) => entry.data as LearningPath),
      evidence: evidenceEntries.map(toMarkdownRecord<EvidenceFrontmatter>),
      playbooks: playbookEntries.map(toMarkdownRecord<PlaybookFrontmatter>),
      challenges: challengeEntries.map((entry) => entry.data as Challenge),
      dossiers: dossierEntries.map((entry) => entry.data as Dossier)
    },
    academy
  );

  const categories = [...selected.categories].sort((a, b) => a.order - b.order);
  const skills = [...selected.skills].sort(byText);
  const concepts = [...selected.concepts].sort((a, b) => byText(a.data, b.data));
  const cards = [...selected.cards].sort((a, b) => a.id.localeCompare(b.id));
  const exercises = [...selected.exercises].sort((a, b) => a.id.localeCompare(b.id));
  const scenarios = [...selected.scenarios].sort(byText);
  const comparisons = [...selected.comparisons].sort(byText);
  const paths = [...selected.paths].sort(byText);
  const evidence = [...selected.evidence].sort(
    (a, b) => b.data.year - a.data.year || byText(a.data, b.data)
  );
  const playbooks = [...selected.playbooks].sort((a, b) => byText(a.data, b.data));
  const challenges = [...selected.challenges].sort(byText);
  const dossiers = [...selected.dossiers].sort(byText);

  return {
    academy,
    categories,
    skills,
    concepts,
    cards,
    exercises,
    holdout: selected.holdout,
    scenarios,
    comparisons,
    paths,
    evidence,
    playbooks,
    challenges,
    dossiers
  };
}

function toMarkdownRecord<T>(entry: RawEntry): MarkdownRecord<T> {
  return {
    id: entry.id,
    data: entry.data as T,
    body: entry.body ?? '',
    filePath: entry.filePath,
    entry
  };
}

/** Renders a Markdown collection entry without leaking the concrete collection type through pages. */
export async function renderMarkdown(entry: RawEntry): Promise<{
  Content: Awaited<ReturnType<typeof render>>['Content'];
  headings: Awaited<ReturnType<typeof render>>['headings'];
}> {
  const rendered = await render(entry as never);
  return { Content: rendered.Content, headings: rendered.headings };
}
