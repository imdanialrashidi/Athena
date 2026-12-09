/**
 * Cross-tab coordination for offline publication. The Web Locks API gives one
 * writer at a time even when two tabs download/promote the same academy; the
 * in-page fallback keeps the same serialization where Locks is unavailable
 * (older browsers and the unit-test environment).
 */
type LockManagerLike = {
  request<T>(name: string, callback: () => Promise<T>): Promise<T>;
  query?: () => Promise<{ held?: Array<{ name?: string }>; pending?: Array<{ name?: string }> }>;
};

const localChains = new Map<string, Promise<unknown>>();

function lockManager(): LockManagerLike | undefined {
  const manager = (globalThis.navigator as { locks?: LockManagerLike } | undefined)?.locks;
  return manager && typeof manager.request === 'function' ? manager : undefined;
}

export async function withOfflineLock<T>(name: string, task: () => Promise<T>): Promise<T> {
  const manager = lockManager();
  if (manager) {
    try {
      return await manager.request(name, task);
    } catch (error) {
      // A lock request failure is not a reason to skip serialization; fall
      // through to the in-page queue rather than running unguarded.
      if (!(error instanceof Error)) throw error;
    }
  }
  const previous = localChains.get(name) ?? Promise.resolve();
  let release: () => void = () => undefined;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  localChains.set(
    name,
    previous.then(() => current).catch(() => undefined)
  );
  await previous.catch(() => undefined);
  try {
    return await task();
  } finally {
    release();
    if (localChains.get(name) === current) localChains.delete(name);
  }
}

/** Names currently held by another tab, used to spare an active download. */
export async function heldOfflineLocks(): Promise<Set<string>> {
  const manager = lockManager();
  const held = new Set<string>();
  if (!manager?.query) return held;
  try {
    const snapshot = await manager.query();
    for (const item of [...(snapshot.held ?? []), ...(snapshot.pending ?? [])]) {
      if (item?.name) held.add(item.name);
    }
  } catch {
    /* A query failure means we cannot prove a lock is free; the caller keeps the cache. */
    held.add('*');
  }
  return held;
}
