import { readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

/**
 * Independently reads academy configs for artifact verification. Rather than
 * pattern-matching a specific `release: 'public'` spelling in TypeScript, the
 * file is transpiled and imported, so any valid TS form yields the same
 * machine-readable metadata as the application build.
 */
export async function readAcademyConfigs(root) {
  const academiesDir = path.join(root, 'academies');
  const folders = readdirSync(academiesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const configs = [];
  for (const folder of folders) {
    const configPath = path.join(academiesDir, folder, 'config.ts');
    if (!existsSync(configPath)) continue;
    const source = readFileSync(configPath, 'utf8');
    const output = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
        verbatimModuleSyntax: false
      },
      fileName: configPath
    }).outputText;
    const url = `data:text/javascript;base64,${Buffer.from(output).toString('base64')}`;
    let config;
    try {
      config = (await import(url)).default;
    } catch (error) {
      throw new Error(
        `Cannot evaluate ${configPath}: ${error instanceof Error ? error.message : error}`,
        { cause: error }
      );
    }
    if (
      !config ||
      typeof config.id !== 'string' ||
      typeof config.slug !== 'string' ||
      (config.release !== 'public' && config.release !== 'qa')
    ) {
      throw new Error(`Malformed academy config at ${configPath}`);
    }
    configs.push({ ...config, folder, configPath });
  }
  return configs;
}
