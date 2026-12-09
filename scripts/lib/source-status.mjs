/**
 * Classification shared by the source audit and its unit test. Access limits
 * are not silently treated as verification: a blocked URL without verified DOI
 * metadata remains blocking.
 */
export function classifyHttpStatus(status) {
  if (!Number.isInteger(status)) return 'invalid';
  if (status >= 200 && status < 300) return 'live';
  if (status === 401 || status === 403 || status === 429) return 'blocked';
  if (status === 404 || status === 410 || status >= 500) return 'gone';
  return 'error-status';
}

export function classifySource(input) {
  const { status, doi, crossrefOk, fetchError } = input;
  if (fetchError) {
    return { outcome: 'unreachable', blocking: true, reason: fetchError };
  }
  const httpClass = classifyHttpStatus(status);
  if (httpClass === 'gone') {
    return { outcome: 'gone', blocking: true, reason: `HTTP ${status}` };
  }
  if (httpClass === 'blocked' || httpClass === 'error-status' || httpClass === 'invalid') {
    if (doi && crossrefOk) {
      return {
        outcome: 'metadata-only',
        blocking: false,
        reason: `HTTP ${status} with verified DOI metadata`
      };
    }
    return {
      outcome: httpClass === 'blocked' ? 'blocked' : 'error-status',
      blocking: true,
      reason:
        httpClass === 'blocked' ? `HTTP ${status} بدون فرادادهٔ DOI تأییدشده` : `HTTP ${status}`
    };
  }
  if (doi && !crossrefOk) {
    return { outcome: 'doi-unverified', blocking: true, reason: 'Crossref lookup failed' };
  }
  if (doi && crossrefOk) {
    return { outcome: 'live-verified', blocking: false, reason: 'live with verified DOI metadata' };
  }
  return { outcome: 'live', blocking: false, reason: 'live' };
}
