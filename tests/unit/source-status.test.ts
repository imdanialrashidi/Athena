import { describe, expect, it } from 'vitest';
import { classifyHttpStatus, classifySource } from '../../scripts/lib/source-status.mjs';

describe('source reachability classification', () => {
  it('separates live, blocked, gone and error statuses', () => {
    expect(classifyHttpStatus(200)).toBe('live');
    expect(classifyHttpStatus(204)).toBe('live');
    expect(classifyHttpStatus(401)).toBe('blocked');
    expect(classifyHttpStatus(403)).toBe('blocked');
    expect(classifyHttpStatus(429)).toBe('blocked');
    expect(classifyHttpStatus(404)).toBe('gone');
    expect(classifyHttpStatus(410)).toBe('gone');
    expect(classifyHttpStatus(500)).toBe('gone');
    expect(classifyHttpStatus(400)).toBe('error-status');
  });

  it('does not let an access-limited no-DOI source pass as verified', () => {
    expect(classifySource({ status: 403 }).blocking).toBe(true);
    expect(classifySource({ status: 403 }).outcome).toBe('blocked');
    expect(classifySource({ status: 401, doi: '10.1/x', crossrefOk: true })).toMatchObject({
      outcome: 'metadata-only',
      blocking: false
    });
    expect(classifySource({ status: 429 })).toMatchObject({ outcome: 'blocked', blocking: true });
    expect(classifySource({ status: 410 })).toMatchObject({ outcome: 'gone', blocking: true });
    expect(classifySource({ status: 200, doi: '10.1/x', crossrefOk: false })).toMatchObject({
      outcome: 'doi-unverified',
      blocking: true
    });
    expect(classifySource({ status: 200, doi: '10.1/x', crossrefOk: true }).outcome).toBe(
      'live-verified'
    );
    expect(classifySource({ status: 200 }).outcome).toBe('live');
    expect(classifySource({ fetchError: 'timeout' })).toMatchObject({
      outcome: 'unreachable',
      blocking: true
    });
  });
});
