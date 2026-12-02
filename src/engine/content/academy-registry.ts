import type { AcademyDefinition } from '../../schemas/academy.ts';
import { parseAcademyConfig } from '../../schemas/academy.ts';

type ConfigModule = { default: unknown };

const configModules = import.meta.glob<ConfigModule>('../../../academies/*/config.ts', {
  eager: true
});

function sourceDirFromKey(key: string): { idHint: string; sourceDir: string } {
  const match = key.match(/(?:^|\/)academies\/([^/]+)\/config\.ts$/);
  if (!match?.[1]) {
    throw new Error(`Cannot derive academy directory from ${key}`);
  }
  return { idHint: match[1], sourceDir: `academies/${match[1]}` };
}

/**
 * The single source of academy discovery. Adding a directory with a valid
 * `config.ts` is enough for the build to see it; no engine code changes.
 */
export const allAcademies: AcademyDefinition[] = Object.entries(configModules)
  .map(([key, module]) => {
    const { sourceDir } = sourceDirFromKey(key);
    const academy = parseAcademyConfig(module.default, { sourceDir });
    if (
      !key.includes(`/academies/${academy.slug}/`) &&
      !key.includes(`/academies/${academy.id}/`)
    ) {
      throw new Error(
        `Academy directory "${sourceDir}" does not match its id/slug "${academy.id}" / "${academy.slug}"`
      );
    }
    if (academy.id !== academy.slug) {
      throw new Error(`Academy ${academy.id} must use the same stable id and slug in v1`);
    }
    return academy;
  })
  .sort((a, b) => a.name.localeCompare(b.name, 'en'));

const bySlug = new Map(allAcademies.map((academy) => [academy.slug, academy]));

export function includeQaAcademies(): boolean {
  return import.meta.env.PUBLIC_INCLUDE_FIXTURE === 'true';
}

/** Public builds ship only `release: 'public'` academies. */
export function getPublicAcademies(): AcademyDefinition[] {
  const includeQa = includeQaAcademies();
  return allAcademies.filter((academy) => academy.release === 'public' || includeQa);
}

export function getAcademy(slug: string): AcademyDefinition | undefined {
  return bySlug.get(slug);
}

export function requireAcademy(slug: string): AcademyDefinition {
  const academy = bySlug.get(slug);
  if (!academy) throw new Error(`Unknown academy "${slug}"`);
  return academy;
}
