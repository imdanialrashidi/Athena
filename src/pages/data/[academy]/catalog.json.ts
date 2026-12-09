import type { APIRoute, GetStaticPaths } from 'astro';
import { getPublicAcademies } from '@/engine/content/academy-registry';
import { loadAcademyContent } from '@/engine/content/repository';
import { buildCatalogEntries } from '@/engine/content/catalog';

export const getStaticPaths: GetStaticPaths = () => {
  return getPublicAcademies().map((academy) => ({ params: { academy: academy.slug } }));
};

/**
 * The default search scope only needs its own academy. Loading this shard
 * avoids transferring the global catalog on the first interaction.
 */
export const GET: APIRoute = async ({ params }) => {
  const academy = getPublicAcademies().find((item) => item.slug === params.academy);
  if (!academy) return new Response(JSON.stringify({ error: 'unknown academy' }), { status: 404 });
  const content = await loadAcademyContent(academy.slug);
  const entries = buildCatalogEntries(academy, content);
  return new Response(JSON.stringify({ entries }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
};
