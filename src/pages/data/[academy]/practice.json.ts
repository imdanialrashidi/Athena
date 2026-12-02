import type { APIRoute, GetStaticPaths } from 'astro';
import { getPublicAcademies } from '@/engine/content/academy-registry';
import { loadAcademyContent } from '@/engine/content/repository';

export const getStaticPaths: GetStaticPaths = () => {
  return getPublicAcademies().map((academy) => ({ params: { academy: academy.slug } }));
};

export const GET: APIRoute = async ({ params }) => {
  const academy = getPublicAcademies().find((item) => item.slug === params.academy);
  if (!academy) return new Response(JSON.stringify({ error: 'unknown academy' }), { status: 404 });
  const content = await loadAcademyContent(academy.slug);
  const payload = {
    academyId: academy.id,
    academySlug: academy.slug,
    exercises: content.exercises,
    scenarios: content.scenarios.map((scenario) => ({
      id: scenario.id,
      title: scenario.title,
      skillIds: scenario.skillIds,
      conceptIds: scenario.conceptIds
    })),
    skills: content.skills,
    concepts: content.concepts.map((concept) => ({
      id: concept.data.id,
      title: concept.data.title,
      slug: concept.data.slug
    }))
  };
  return new Response(JSON.stringify(payload), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
};
