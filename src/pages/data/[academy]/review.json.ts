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
    learning: academy.learning,
    cards: content.cards,
    concepts: content.concepts.map((concept) => ({
      id: concept.data.id,
      slug: concept.data.slug,
      title: concept.data.title,
      titleEn: concept.data.titleEn,
      categoryId: concept.data.categoryId
    })),
    categories: content.categories,
    skills: content.skills,
    paths: content.paths
  };
  return new Response(JSON.stringify(payload), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
};
