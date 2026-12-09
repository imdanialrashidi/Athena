import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import path from 'node:path';

/**
 * Builds the "next release" once per run into its own directory. The update
 * tests then switch the served tree instead of rebuilding `dist/` in place.
 */
export default function globalSetup(): void {
  const root = process.cwd();
  const outDir = path.join('.tmp', 'e2e-v2');
  rmSync(path.join(root, outDir), { recursive: true, force: true });
  execFileSync('pnpm', ['exec', 'astro', 'build', '--outDir', outDir], {
    cwd: root,
    env: {
      ...process.env,
      BASE_PATH: '/athena',
      PUBLIC_INCLUDE_FIXTURE: 'true',
      PUBLIC_DESIGN_GALLERY: 'true',
      ATHENA_BUILD_STAMP: 'e2e-update'
    },
    stdio: 'pipe',
    timeout: 240_000
  });
  execFileSync(process.execPath, ['scripts/postbuild.mjs'], {
    cwd: root,
    env: { ...process.env, BASE_PATH: '/athena', DIST_DIR: outDir },
    stdio: 'pipe',
    timeout: 240_000
  });
}
