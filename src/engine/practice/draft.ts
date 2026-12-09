import { sha256Hex } from '../../lib/sha256.ts';
import type { DraftRecord } from '../storage/db.ts';

export interface DraftSaveOutcome {
  ok: boolean;
  error?: unknown;
}

/**
 * Runs a draft write and reports whether it committed. Callers reveal feedback
 * or advance a step only on success, so an explanation is never shown for
 * state that would be lost on reload.
 */
export async function saveBeforeReveal(save: () => Promise<unknown>): Promise<DraftSaveOutcome> {
  try {
    await save();
    return { ok: true };
  } catch (error) {
    return { ok: false, error };
  }
}

/**
 * Scopes a draft to the exact item revision. A content change that alters any
 * step invalidates an old draft instead of silently replaying stale answers.
 */
export function draftRevision(value: unknown): string {
  return sha256Hex(new TextEncoder().encode(JSON.stringify(value)));
}

export function mergeFeedback(shown: string[], stepId: string): string[] {
  return shown.includes(stepId) ? shown : [...shown, stepId];
}

export function draftOwner(sessionId: string | null, fallback: string): string {
  return sessionId ?? fallback;
}

export type { DraftRecord };
