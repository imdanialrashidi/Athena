import type { APIRoute, GetStaticPaths } from 'astro';
import { getPublicAcademies } from '@/engine/content/academy-registry';
import { loadAcademyContent } from '@/engine/content/repository';
import { contentPath } from '@/lib/content-url';

export const getStaticPaths: GetStaticPaths = () => {
  return getPublicAcademies().map((academy) => ({ params: { academy: academy.slug } }));
};

/**
 * A lightweight projection for the Progress island. It carries only the ids,
 * titles and relations the dashboard derives metrics from; full question and
 * feedback payloads stay out of the first interaction.
 */
export const GET: APIRoute = async ({ params }) => {
  const academy = getPublicAcademies().find((item) => item.slug === params.academy);
  if (!academy) return new Response(JSON.stringify({ error: 'unknown academy' }), { status: 404 });
  const content = await loadAcademyContent(academy.slug);

  const links: Record<string, string> = {};
  for (const category of content.categories) {
    links[category.id] = contentPath(academy.slug, 'category', category.slug);
  }
  for (const concept of content.concepts) {
    links[concept.data.id] = contentPath(academy.slug, 'concept', concept.data.slug);
  }
  for (const path of content.paths) {
    links[path.id] = contentPath(academy.slug, 'path', path.slug);
  }
  for (const comparison of content.comparisons) {
    links[comparison.id] = contentPath(academy.slug, 'comparison', comparison.slug);
  }
  for (const item of content.evidence) {
    links[item.data.id] = contentPath(academy.slug, 'evidence', item.data.slug);
  }
  for (const item of content.playbooks) {
    links[item.data.id] = contentPath(academy.slug, 'playbook', item.data.slug);
  }
  for (const item of content.dossiers) {
    links[item.id] = contentPath(academy.slug, 'dossier', item.slug);
  }
  for (const challenge of content.challenges) {
    links[challenge.id] = contentPath(academy.slug, 'challenge');
  }
  for (const scenario of content.scenarios) {
    links[scenario.id] = contentPath(academy.slug, 'scenario', scenario.slug);
  }

  const payload = {
    academyId: academy.id,
    academySlug: academy.slug,
    cards: content.cards.map((card) => ({ id: card.id, conceptIds: card.conceptIds })),
    concepts: content.concepts.map((concept) => ({
      id: concept.data.id,
      title: concept.data.title,
      slug: concept.data.slug
    })),
    skills: content.skills.map((skill) => ({ id: skill.id, title: skill.title })),
    exercises: content.exercises.map((exercise) => ({
      id: exercise.id,
      title: exercise.title,
      skillIds: exercise.skillIds,
      conceptIds: exercise.conceptIds
    })),
    scenarios: content.scenarios.map((scenario) => ({
      id: scenario.id,
      title: scenario.title,
      slug: scenario.slug,
      skillIds: scenario.skillIds,
      conceptIds: scenario.conceptIds
    })),
    holdout: content.holdout.map((exercise) => ({
      id: exercise.id,
      title: exercise.title,
      skillIds: exercise.skillIds,
      conceptIds: exercise.conceptIds
    })),
    links
  };
  return new Response(JSON.stringify(payload), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
};
