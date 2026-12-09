import { spawn, type ChildProcess } from 'node:child_process';
import { cpSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import path from 'node:path';

const root = process.cwd();
const liveDir = path.join(root, 'test-results', 'e2e-live');
const v2Dir = path.join(root, '.tmp', 'e2e-v2');

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      probe.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

async function waitForServer(origin: string): Promise<void> {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(`${origin}/athena/`);
      if (response.ok) return;
    } catch {
      /* retry */
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`live release server did not start at ${origin}`);
}

export interface LiveRelease {
  origin: string;
  /** Replaces the served tree with the pre-built next release. */
  switchToV2: () => void;
  stop: () => void;
}

/**
 * Serves a private copy of the current build. Updating means replacing that
 * copy, so two release versions never overwrite `dist/` and tests stay
 * independent of execution order.
 */
export async function startLiveRelease(): Promise<LiveRelease> {
  rmSync(liveDir, { recursive: true, force: true });
  cpSync(path.join(root, 'dist'), liveDir, { recursive: true });
  const port = await freePort();
  const server: ChildProcess = spawn(
    process.execPath,
    ['scripts/serve-static.mjs', liveDir, '--base', '/athena', '--port', String(port)],
    { cwd: root, stdio: 'ignore' }
  );
  const origin = `http://127.0.0.1:${port}`;
  await waitForServer(origin);
  return {
    origin,
    switchToV2() {
      rmSync(liveDir, { recursive: true, force: true });
      cpSync(v2Dir, liveDir, { recursive: true });
    },
    stop() {
      server.kill('SIGTERM');
    }
  };
}
