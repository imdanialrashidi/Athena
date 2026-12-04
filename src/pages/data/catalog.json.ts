import type { APIRoute } from 'astro';
import { getPublicAcademies } from '@/engine/content/academy-registry';
import { loadAcademyContent } from '@/engine/content/repository';
import { contentUrl } from '@/lib/content-url';

type CatalogEntry = {
  academyId: string;
  academyName: string;
  type: string;
  title: string;
  titleEn?: string;
  summary?: string;
  url: string;
  aliases?: string[];
};

export const GET: APIRoute = async () => {
  const entries: CatalogEntry[] = [];
  for (const academy of getPublicAcademies()) {
    const content = await loadAcademyContent(academy.slug);
    const categoryById = new Map(content.categories.map((category) => [category.id, category]));
    const conceptTitleById = new Map(
      content.concepts.map((concept) => [concept.data.id, concept.data.title])
    );
    for (const category of content.categories) {
      entries.push({
        academyId: academy.id,
        academyName: academy.name,
        type: 'category',
        title: category.title,
        summary: category.description,
        url: contentUrl(academy.slug, 'category', category.slug),
        aliases: [category.slug, category.description]
      });
    }
    for (const concept of content.concepts) {
      const category = categoryById.get(concept.data.categoryId);
      entries.push({
        academyId: academy.id,
        academyName: academy.name,
        type: 'concept',
        title: concept.data.title,
        titleEn: concept.data.titleEn,
        summary: category?.title,
        url: contentUrl(academy.slug, 'concept', concept.data.slug),
        aliases: [concept.data.slug, category?.title ?? '', ...concept.data.objectives]
      });
    }
    for (const path of content.paths) {
      entries.push({
        academyId: academy.id,
        academyName: academy.name,
        type: 'path',
        title: path.title,
        summary: path.description,
        url: contentUrl(academy.slug, 'path', path.slug),
        aliases: [path.slug, ...path.objectives]
      });
    }
    for (const comparison of content.comparisons) {
      entries.push({
        academyId: academy.id,
        academyName: academy.name,
        type: 'comparison',
        title: comparison.title,
        summary: comparison.description,
        url: contentUrl(academy.slug, 'comparison', comparison.slug),
        aliases: comparison.conceptIds.map((id) => conceptTitleById.get(id) ?? '')
      });
    }
    for (const item of content.evidence) {
      entries.push({
        academyId: academy.id,
        academyName: academy.name,
        type: 'evidence',
        title: item.data.title,
        titleEn: item.data.titleEn,
        summary: item.data.claim,
        url: contentUrl(academy.slug, 'evidence', item.data.slug),
        aliases: [item.data.slug, ...item.data.authors]
      });
    }
    for (const item of content.playbooks) {
      entries.push({
        academyId: academy.id,
        academyName: academy.name,
        type: 'playbook',
        title: item.data.title,
        summary: item.data.summary,
        url: contentUrl(academy.slug, 'playbook', item.data.slug),
        aliases: [item.data.slug, ...item.data.useWhen]
      });
    }
    for (const scenario of content.scenarios) {
      entries.push({
        academyId: academy.id,
        academyName: academy.name,
        type: 'scenario',
        title: scenario.title,
        summary: scenario.summary,
        url: contentUrl(academy.slug, 'scenario', scenario.slug),
        aliases: scenario.conceptIds.map((id) => conceptTitleById.get(id) ?? '')
      });
    }
    for (const challenge of content.challenges) {
      entries.push({
        academyId: academy.id,
        academyName: academy.name,
        type: 'challenge',
        title: challenge.title,
        summary: challenge.description,
        url: contentUrl(academy.slug, 'challenge'),
        aliases: [challenge.slug, ...challenge.successCriteria]
      });
    }
    for (const dossier of content.dossiers) {
      entries.push({
        academyId: academy.id,
        academyName: academy.name,
        type: 'dossier',
        title: dossier.title,
        summary: dossier.summary,
        url: contentUrl(academy.slug, 'dossier', dossier.slug),
        aliases: [
          dossier.slug,
          dossier.question,
          ...dossier.definitions.map((definition) => definition.term),
          ...dossier.cruxes
        ]
      });
    }
  }

  return new Response(JSON.stringify({ entries }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
};
