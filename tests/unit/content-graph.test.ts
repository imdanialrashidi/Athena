import { describe, expect, it } from 'vitest';
import type { AcademyDefinition } from '../../src/schemas/academy';
import type {
  Category,
  ConceptFrontmatter,
  Dossier,
  EvidenceFrontmatter,
  Exercise,
  Flashcard,
  LearningPath,
  PlaybookFrontmatter,
  Skill
} from '../../src/schemas/content';
import type { AcademyContent, MarkdownRecord } from '../../src/engine/content/repository';
import { buildContentGraph } from '../../src/engine/content/graph';
import {
  categoryPage,
  conceptPage,
  dossierPage,
  pathPage,
  playbookPage
} from '../../src/engine/content/page-models';

const academy = {
  id: 'logos',
  slug: 'logos',
  name: 'Logos',
  features: {
    evidence: true,
    playbook: true,
    comparisons: true,
    scenarios: true,
    challenges: true,
    dossiers: true
  }
} as unknown as AcademyDefinition;

const category = {
  id: 'logos.cat.logic',
  slug: 'logic',
  title: 'منطق',
  description: 'دسته',
  order: 1,
  status: 'published'
} as Category;

function concept(
  id: string,
  slug: string,
  categoryId = category.id
): MarkdownRecord<ConceptFrontmatter> {
  return {
    id: slug,
    data: {
      id,
      slug,
      title: `عنوان ${slug}`,
      categoryId,
      sourceIds: ['logos.source.one'],
      estimatedMinutes: 10,
      difficulty: 'beginner',
      status: 'published'
    } as never,
    body: '',
    entry: { id: slug, data: {}, body: '' }
  } as unknown as MarkdownRecord<ConceptFrontmatter>;
}

const first = concept('logos.concept.first', 'first');
const second = concept('logos.concept.second', 'second');

const card = {
  id: 'logos.card.one',
  conceptIds: [first.data.id],
  kind: 'definition',
  prompt: 'پرسش کارت',
  answer: 'پاسخ کارت',
  status: 'published'
} as Flashcard;

const exercise = {
  id: 'logos.exercise.one',
  type: 'single-choice',
  conceptIds: [first.data.id],
  skillIds: ['logos.skill.one'],
  prompt: 'پرسش تمرین',
  options: [],
  correctOptionId: 'a',
  explanation: 'دلیل',
  status: 'published'
} as unknown as Exercise;

const path = {
  id: 'logos.path.one',
  slug: 'reasoning',
  title: 'مسیر',
  description: 'توضیح',
  objectives: ['هدف یک', 'هدف دو'],
  conceptIds: [second.data.id, first.data.id],
  estimatedMinutes: 20,
  status: 'published'
} as LearningPath;

const prerequisite = {
  ...path,
  id: 'logos.path.prereq',
  slug: 'prereq',
  title: 'پیش‌نیاز',
  prerequisitePathIds: undefined
} as LearningPath;

const source = {
  id: 'source-one',
  data: {
    id: 'logos.source.one',
    slug: 'source-one',
    title: 'منبع',
    authors: ['نویسنده'],
    year: 2020,
    type: 'book',
    url: 'https://example.com',
    claim: 'ادعا',
    limitations: 'محدودیت',
    checkedAt: '2026-01-01',
    status: 'published'
  },
  body: '',
  entry: { id: 'source-one', data: {}, body: '' }
} as unknown as MarkdownRecord<EvidenceFrontmatter>;

const dossier = {
  id: 'logos.dossier.one',
  slug: 'one',
  conceptIds: [first.data.id],
  evidenceIds: [source.data.id],
  status: 'published'
} as unknown as Dossier;

const playbook = {
  id: 'logos.playbook.one',
  data: {
    id: 'logos.playbook.one',
    slug: 'tactic',
    title: 'تاکتیک',
    summary: 'خلاصه',
    useWhen: ['وقتی'],
    avoidWhen: ['وقتی نه'],
    relatedConceptIds: [first.data.id],
    relatedExerciseIds: [exercise.id],
    sourceIds: [source.data.id],
    status: 'published'
  },
  body: '',
  entry: { id: 'tactic', data: {}, body: '' }
} as unknown as MarkdownRecord<PlaybookFrontmatter>;

const content = {
  academy,
  categories: [category],
  skills: [{ id: 'logos.skill.one', title: 'مهارت', status: 'published' } as Skill],
  concepts: [first, second],
  cards: [card],
  exercises: [exercise],
  holdout: [],
  scenarios: [],
  comparisons: [],
  paths: [{ ...path, prerequisitePathIds: [prerequisite.id] }, prerequisite],
  evidence: [source],
  playbooks: [playbook],
  challenges: [],
  dossiers: [dossier]
} as unknown as AcademyContent;

describe('content graph', () => {
  it('indexes by slug and id and keeps list order', () => {
    const graph = buildContentGraph(content);
    expect(graph.get('concept', 'first')).toBe(first);
    expect(graph.get('concept', { id: 'logos.concept.second' })).toBe(second);
    expect(graph.list('concept')).toEqual([first, second]);
    expect(graph.counts()).toMatchObject({ concept: 2, category: 1, path: 2, dossier: 1 });
  });

  it('assembles concept relations from one place', () => {
    const graph = buildContentGraph(content);
    expect(graph.cardsForConcept(first.data.id)).toEqual([card]);
    expect(graph.exercisesForConcept(first.data.id)).toEqual([exercise]);
    expect(graph.sourcesForConcept(first.data.id)).toEqual([source]);
    expect(graph.pathsForConcept(second.data.id)).toHaveLength(2);
    expect(graph.conceptsForCategory(category.id)).toEqual([first, second]);
    expect(graph.conceptsForPath(path).map((item) => item.data.slug)).toEqual(['second', 'first']);
    expect(graph.skillTitles(['logos.skill.one', 'missing'])).toEqual(['مهارت', 'missing']);
  });

  it('returns the same graph for the same content object', () => {
    expect(buildContentGraph(content)).toBe(buildContentGraph(content));
  });
});

describe('page models', () => {
  it('resolves a concept page without leaking raw arrays', () => {
    const page = conceptPage(buildContentGraph(content), 'first');
    expect(page?.concept).toBe(first);
    expect(page?.category).toBe(category);
    expect(page?.cards).toEqual([card]);
    expect(page?.exercises).toEqual([exercise]);
    expect(page?.sources).toEqual([source]);
    expect(page?.paths).toHaveLength(2);
    expect(page?.related.map((item) => item.data.slug)).toEqual(['second']);
  });

  it('keeps path order and prerequisite lookup', () => {
    const page = pathPage(buildContentGraph(content), 'reasoning');
    expect(page?.concepts.map((item) => item.data.slug)).toEqual(['second', 'first']);
    expect(page?.prerequisite?.id).toBe(prerequisite.id);
    expect(page?.cardIdsByConcept[first.data.id]).toEqual([card.id]);
    expect(page?.conceptMeta.map((item) => item.slug)).toEqual(['second', 'first']);
  });

  it('resolves category, playbook, and missing pages', () => {
    const graph = buildContentGraph(content);
    expect(categoryPage(graph, 'logic')?.concepts).toEqual([first, second]);
    const play = playbookPage(graph, 'tactic');
    expect(play?.concepts).toEqual([first]);
    expect(play?.exercises).toEqual([exercise]);
    expect(play?.sources).toEqual([source]);
    const debate = dossierPage(graph, 'one');
    expect(debate?.concepts).toEqual([first]);
    expect(debate?.sources).toEqual([source]);
    expect(dossierPage(graph, 'missing')).toBeUndefined();
    expect(conceptPage(graph, 'missing')).toBeUndefined();
    expect(categoryPage(graph, 'missing')).toBeUndefined();
  });
});
