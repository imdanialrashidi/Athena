import type { APIRoute } from 'astro';
import { getPublicAcademies } from '@/engine/content/academy-registry';
import { loadAcademyContent } from '@/engine/content/repository';
import { buildCatalogEntries } from '@/engine/content/catalog';

export const GET: APIRoute = async () => {
  const entries = [];
  for (const academy of getPublicAcademies()) {
    const content = await loadAcademyContent(academy.slug);
    entries.push(...buildCatalogEntries(academy, content));
  }

  return new Response(JSON.stringify({ entries }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
};
