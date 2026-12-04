import type {
  Category,
  ComparisonContent,
  ConceptFrontmatter,
  Dossier,
  EvidenceFrontmatter,
  Exercise,
  Flashcard,
  LearningPath,
  PlaybookFrontmatter,
  ScenarioContent
} from '../../schemas/content.ts';
import type { MarkdownRecord } from './repository.ts';
import type { ContentGraph } from './graph.ts';

export interface ConceptPage {
  concept: MarkdownRecord<ConceptFrontmatter>;
  category?: Category;
  sources: MarkdownRecord<EvidenceFrontmatter>[];
  cards: Flashcard[];
  exercises: Exercise[];
  related: MarkdownRecord<ConceptFrontmatter>[];
  paths: LearningPath[];
}

export interface PathPage {
  path: LearningPath;
  concepts: MarkdownRecord<ConceptFrontmatter>[];
  prerequisite?: LearningPath;
  cardIdsByConcept: Record<string, string[]>;
  conceptMeta: Array<{
    id: string;
    title: string;
    slug: string;
    minutes: number;
    difficulty: ConceptFrontmatter['difficulty'];
  }>;
}

export interface CategoryPage {
  category: Category;
  concepts: MarkdownRecord<ConceptFrontmatter>[];
}

export interface EvidencePage {
  source: MarkdownRecord<EvidenceFrontmatter>;
  relatedConcepts: MarkdownRecord<ConceptFrontmatter>[];
}

export interface PlaybookPage {
  playbook: MarkdownRecord<PlaybookFrontmatter>;
  concepts: MarkdownRecord<ConceptFrontmatter>[];
  exercises: Exercise[];
  sources: MarkdownRecord<EvidenceFrontmatter>[];
}

export interface ComparisonPage {
  comparison: ComparisonContent;
  concepts: MarkdownRecord<ConceptFrontmatter>[];
  exercise?: Exercise;
  sources: MarkdownRecord<EvidenceFrontmatter>[];
}

export interface ScenarioPage {
  scenario: ScenarioContent;
  concepts: MarkdownRecord<ConceptFrontmatter>[];
}

export interface DossierPage {
  dossier: Dossier;
  concepts: MarkdownRecord<ConceptFrontmatter>[];
  sources: MarkdownRecord<EvidenceFrontmatter>[];
}

export function conceptPage(graph: ContentGraph, slug: string): ConceptPage | undefined {
  const concept = graph.get('concept', slug);
  if (!concept) return undefined;
  return {
    concept,
    category: graph.categoryOfConcept(concept.data.id),
    sources: graph.sourcesForConcept(concept.data.id),
    cards: graph.cardsForConcept(concept.data.id),
    exercises: graph.exercisesForConcept(concept.data.id),
    related: graph.relatedConcepts(concept.data.id),
    paths: graph.pathsForConcept(concept.data.id)
  };
}

export function pathPage(graph: ContentGraph, slug: string): PathPage | undefined {
  const path = graph.get('path', slug);
  if (!path) return undefined;
  const concepts = graph.conceptsForPath(path);
  const prerequisiteId = path.prerequisitePathIds?.[0];
  const prerequisite = prerequisiteId ? graph.get('path', { id: prerequisiteId }) : undefined;
  return {
    path,
    concepts,
    prerequisite,
    cardIdsByConcept: Object.fromEntries(
      concepts.map((concept) => [
        concept.data.id,
        graph.cardsForConcept(concept.data.id).map((card) => card.id)
      ])
    ),
    conceptMeta: concepts.map((concept) => ({
      id: concept.data.id,
      title: concept.data.title,
      slug: concept.data.slug,
      minutes: concept.data.estimatedMinutes,
      difficulty: concept.data.difficulty
    }))
  };
}

export function categoryPage(graph: ContentGraph, slug: string): CategoryPage | undefined {
  const category = graph.get('category', slug);
  if (!category) return undefined;
  return { category, concepts: graph.conceptsForCategory(category.id) };
}

export function evidencePage(graph: ContentGraph, slug: string): EvidencePage | undefined {
  const source = graph.get('evidence', slug);
  if (!source) return undefined;
  return {
    source,
    relatedConcepts: graph.conceptsForSource(source.data.id)
  };
}

export function playbookPage(graph: ContentGraph, slug: string): PlaybookPage | undefined {
  const playbook = graph.get('playbook', slug);
  if (!playbook) return undefined;
  return {
    playbook,
    concepts: graph.content.concepts.filter((concept) =>
      playbook.data.relatedConceptIds.includes(concept.data.id)
    ),
    exercises: graph.exercisesForPlaybook(playbook),
    sources: playbook.data.sourceIds
      .map((id) => graph.get('evidence', { id }))
      .filter((source): source is MarkdownRecord<EvidenceFrontmatter> => source !== undefined)
  };
}

export function comparisonPage(graph: ContentGraph, slug: string): ComparisonPage | undefined {
  const comparison = graph.get('comparison', slug);
  if (!comparison) return undefined;
  const exercise = comparison.practiceExerciseId
    ? graph.get('exercise', { id: comparison.practiceExerciseId })
    : undefined;
  return {
    comparison,
    concepts: graph.conceptsForComparison(comparison),
    exercise,
    sources: comparison.sourceIds
      .map((id) => graph.get('evidence', { id }))
      .filter((source): source is MarkdownRecord<EvidenceFrontmatter> => source !== undefined)
  };
}

export function scenarioPage(graph: ContentGraph, slug: string): ScenarioPage | undefined {
  const scenario = graph.get('scenario', slug);
  if (!scenario) return undefined;
  return { scenario, concepts: graph.conceptsForScenario(scenario) };
}

export function dossierPage(graph: ContentGraph, slug: string): DossierPage | undefined {
  const dossier = graph.get('dossier', slug);
  if (!dossier) return undefined;
  return {
    dossier,
    concepts: graph.conceptsForDossier(dossier),
    sources: graph.sourcesForDossier(dossier)
  };
}
