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
import type { AcademyContent, MarkdownRecord } from './repository.ts';

export type ContentKind =
  | 'category'
  | 'skill'
  | 'concept'
  | 'card'
  | 'exercise'
  | 'scenario'
  | 'comparison'
  | 'path'
  | 'evidence'
  | 'playbook'
  | 'challenge'
  | 'dossier';

export interface ContentKindMap {
  category: Category;
  skill: Skill;
  concept: MarkdownRecord<ConceptFrontmatter>;
  card: Flashcard;
  exercise: Exercise;
  scenario: ScenarioContent;
  comparison: ComparisonContent;
  path: LearningPath;
  evidence: MarkdownRecord<EvidenceFrontmatter>;
  playbook: MarkdownRecord<PlaybookFrontmatter>;
  challenge: Challenge;
  dossier: Dossier;
}

export type ContentEntry = ContentKindMap[ContentKind];
export type ContentRef = string | { id?: string; slug?: string };

const KINDS: ContentKind[] = [
  'category',
  'skill',
  'concept',
  'card',
  'exercise',
  'scenario',
  'comparison',
  'path',
  'evidence',
  'playbook',
  'challenge',
  'dossier'
];

const LISTS: { [K in ContentKind]: (content: AcademyContent) => ContentKindMap[K][] } = {
  category: (content) => content.categories,
  skill: (content) => content.skills,
  concept: (content) => content.concepts,
  card: (content) => content.cards,
  exercise: (content) => content.exercises,
  scenario: (content) => content.scenarios,
  comparison: (content) => content.comparisons,
  path: (content) => content.paths,
  evidence: (content) => content.evidence,
  playbook: (content) => content.playbooks,
  challenge: (content) => content.challenges,
  dossier: (content) => content.dossiers
};

function payload(entry: ContentEntry): { id?: string; slug?: string } {
  return 'data' in entry ? (entry.data as { id?: string; slug?: string }) : entry;
}

function sameRef(entry: ContentEntry, ref: string): boolean {
  const data = payload(entry);
  return data.id === ref || data.slug === ref;
}

function pushIndex<T>(map: Map<string, T[]>, key: string, value: T): void {
  const current = map.get(key);
  if (current) current.push(value);
  else map.set(key, [value]);
}

export interface ContentGraph {
  academy: AcademyContent['academy'];
  content: AcademyContent;
  list<K extends ContentKind>(kind: K): ContentKindMap[K][];
  get<K extends ContentKind>(kind: K, ref: ContentRef): ContentKindMap[K] | undefined;
  counts(): Record<ContentKind | 'holdout', number>;
  categoryOfConcept(conceptId: string): Category | undefined;
  conceptsForCategory(categoryId: string): MarkdownRecord<ConceptFrontmatter>[];
  cardsForConcept(conceptId: string): Flashcard[];
  exercisesForConcept(conceptId: string): Exercise[];
  sourcesForConcept(conceptId: string): MarkdownRecord<EvidenceFrontmatter>[];
  relatedConcepts(conceptId: string, limit?: number): MarkdownRecord<ConceptFrontmatter>[];
  pathsForConcept(conceptId: string): LearningPath[];
  conceptsForPath(path: LearningPath): MarkdownRecord<ConceptFrontmatter>[];
  skillTitles(ids: string[]): string[];
  conceptsForSource(sourceId: string): MarkdownRecord<ConceptFrontmatter>[];
  exercisesForPlaybook(playbook: MarkdownRecord<PlaybookFrontmatter>): Exercise[];
  conceptsForComparison(comparison: ComparisonContent): MarkdownRecord<ConceptFrontmatter>[];
  conceptsForScenario(scenario: ScenarioContent): MarkdownRecord<ConceptFrontmatter>[];
  conceptsForChallenge(challenge: Challenge): MarkdownRecord<ConceptFrontmatter>[];
  conceptsForDossier(dossier: Dossier): MarkdownRecord<ConceptFrontmatter>[];
  sourcesForDossier(dossier: Dossier): MarkdownRecord<EvidenceFrontmatter>[];
}

const cache = new WeakMap<AcademyContent, ContentGraph>();

/**
 * Wraps one academy's published content in a single indexed view. The raw
 * arrays remain available for code that genuinely needs a list; joins,
 * adjacency, and lookups go through this interface.
 */
export function buildContentGraph(content: AcademyContent): ContentGraph {
  const cached = cache.get(content);
  if (cached) return cached;

  const byId = {} as Record<ContentKind, Map<string, ContentEntry>>;
  const bySlug = {} as Record<ContentKind, Map<string, ContentEntry>>;
  for (const kind of KINDS) {
    byId[kind] = new Map();
    bySlug[kind] = new Map();
  }

  const cardsByConcept = new Map<string, Flashcard[]>();
  const exercisesByConcept = new Map<string, Exercise[]>();
  const conceptsByCategory = new Map<string, MarkdownRecord<ConceptFrontmatter>[]>();
  const conceptsBySource = new Map<string, MarkdownRecord<ConceptFrontmatter>[]>();
  const pathsByConcept = new Map<string, LearningPath[]>();
  const exercisesById = new Map<string, Exercise>();

  for (const kind of KINDS) {
    for (const entry of LISTS[kind](content) as ContentEntry[]) {
      const data = payload(entry);
      if (data.id) byId[kind].set(data.id, entry);
      if (data.slug) bySlug[kind].set(data.slug, entry);
    }
  }
  for (const card of content.cards) {
    for (const conceptId of card.conceptIds) pushIndex(cardsByConcept, conceptId, card);
  }
  for (const exercise of content.exercises) {
    exercisesById.set(exercise.id, exercise);
    for (const conceptId of exercise.conceptIds) {
      pushIndex(exercisesByConcept, conceptId, exercise);
    }
  }
  for (const concept of content.concepts) {
    pushIndex(conceptsByCategory, concept.data.categoryId, concept);
    for (const sourceId of concept.data.sourceIds) {
      pushIndex(conceptsBySource, sourceId, concept);
    }
  }
  for (const path of content.paths) {
    for (const conceptId of path.conceptIds) pushIndex(pathsByConcept, conceptId, path);
  }

  function get<K extends ContentKind>(kind: K, ref: ContentRef): ContentKindMap[K] | undefined {
    if (typeof ref === 'string') {
      return (bySlug[kind].get(ref) ?? byId[kind].get(ref)) as ContentKindMap[K] | undefined;
    }
    if (ref.id) return byId[kind].get(ref.id) as ContentKindMap[K] | undefined;
    if (ref.slug) return bySlug[kind].get(ref.slug) as ContentKindMap[K] | undefined;
    return undefined;
  }

  const graph: ContentGraph = {
    academy: content.academy,
    content,
    list: (kind) => LISTS[kind](content),
    get,
    counts: () => {
      const counts = {} as Record<ContentKind, number>;
      for (const kind of KINDS) counts[kind] = LISTS[kind](content).length;
      return { ...counts, holdout: content.holdout.length };
    },
    categoryOfConcept: (conceptId) => {
      const concept = get('concept', { id: conceptId });
      return concept ? get('category', { id: concept.data.categoryId }) : undefined;
    },
    conceptsForCategory: (categoryId) => conceptsByCategory.get(categoryId) ?? [],
    cardsForConcept: (conceptId) => cardsByConcept.get(conceptId) ?? [],
    exercisesForConcept: (conceptId) => exercisesByConcept.get(conceptId) ?? [],
    sourcesForConcept: (conceptId) => {
      const concept = get('concept', { id: conceptId });
      if (!concept) return [];
      return concept.data.sourceIds
        .map((id) => get('evidence', { id }))
        .filter((source): source is MarkdownRecord<EvidenceFrontmatter> => source !== undefined);
    },
    relatedConcepts: (conceptId, limit) => {
      const concept = get('concept', { id: conceptId });
      if (!concept) return [];
      const related = (conceptsByCategory.get(concept.data.categoryId) ?? []).filter(
        (item) => item.data.id !== conceptId
      );
      return limit === undefined ? related : related.slice(0, limit);
    },
    pathsForConcept: (conceptId) => pathsByConcept.get(conceptId) ?? [],
    conceptsForPath: (path) =>
      path.conceptIds
        .map((id) => get('concept', { id }))
        .filter((concept): concept is MarkdownRecord<ConceptFrontmatter> => concept !== undefined),
    skillTitles: (ids) => ids.map((id) => get('skill', { id })?.title ?? id),
    conceptsForSource: (sourceId) => conceptsBySource.get(sourceId) ?? [],
    exercisesForPlaybook: (playbook) =>
      (playbook.data.relatedExerciseIds ?? [])
        .map((id) => exercisesById.get(id))
        .filter((exercise): exercise is Exercise => exercise !== undefined),
    conceptsForComparison: (comparison) =>
      comparison.conceptIds
        .map((id) => get('concept', { id }))
        .filter((concept): concept is MarkdownRecord<ConceptFrontmatter> => concept !== undefined),
    conceptsForScenario: (scenario) =>
      scenario.conceptIds
        .map((id) => get('concept', { id }))
        .filter((concept): concept is MarkdownRecord<ConceptFrontmatter> => concept !== undefined),
    conceptsForChallenge: (challenge) =>
      challenge.conceptIds
        .map((id) => get('concept', { id }))
        .filter((concept): concept is MarkdownRecord<ConceptFrontmatter> => concept !== undefined),
    conceptsForDossier: (dossier) =>
      dossier.conceptIds
        .map((id) => get('concept', { id }))
        .filter((concept): concept is MarkdownRecord<ConceptFrontmatter> => concept !== undefined),
    sourcesForDossier: (dossier) =>
      dossier.evidenceIds
        .map((id) => get('evidence', { id }))
        .filter((source): source is MarkdownRecord<EvidenceFrontmatter> => source !== undefined)
  };

  cache.set(content, graph);
  return graph;
}

export { sameRef };
