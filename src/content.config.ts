import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { allAcademies } from './engine/content/academy-registry.ts';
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
  skillSchema
} from './schemas/content.ts';

type Collections = Record<string, ReturnType<typeof defineCollection>>;

const registeredCollections: Collections = {};

/**
 * Content collections are registered per academy so each academy's files are
 * validated in isolation and can be added without touching application code.
 */
for (const academy of allAcademies) {
  const base = `./${academy.sourceDir}/content`;
  const key = (name: string) => `${academy.id}__${name}`;

  registeredCollections[key('skills')] = defineCollection({
    loader: file(`${base}/skills.json`),
    schema: skillSchema
  });
  registeredCollections[key('categories')] = defineCollection({
    loader: file(`${base}/categories.json`),
    schema: categorySchema
  });
  registeredCollections[key('flashcards')] = defineCollection({
    loader: file(`${base}/flashcards.json`),
    schema: flashcardSchema
  });
  registeredCollections[key('exercises')] = defineCollection({
    loader: file(`${base}/exercises.json`),
    schema: exerciseSchema
  });
  registeredCollections[key('scenarios')] = defineCollection({
    loader: file(`${base}/scenarios.json`),
    schema: scenarioContentSchema
  });
  registeredCollections[key('comparisons')] = defineCollection({
    loader: file(`${base}/comparisons.json`),
    schema: comparisonContentSchema
  });
  registeredCollections[key('paths')] = defineCollection({
    loader: file(`${base}/paths.json`),
    schema: pathSchema
  });
  registeredCollections[key('challenges')] = defineCollection({
    loader: file(`${base}/challenges.json`),
    schema: challengeSchema
  });
  registeredCollections[key('dossiers')] = defineCollection({
    loader: file(`${base}/dossiers.json`),
    schema: dossierSchema
  });
  registeredCollections[key('concepts')] = defineCollection({
    loader: glob({ base: `${base}/concepts`, pattern: '**/*.md' }),
    schema: conceptFrontmatterSchema
  });
  registeredCollections[key('evidence')] = defineCollection({
    loader: glob({ base: `${base}/evidence`, pattern: '**/*.md' }),
    schema: evidenceFrontmatterSchema
  });
  registeredCollections[key('playbooks')] = defineCollection({
    loader: glob({ base: `${base}/playbooks`, pattern: '**/*.md' }),
    schema: playbookFrontmatterSchema
  });
}

export const collections = registeredCollections;
