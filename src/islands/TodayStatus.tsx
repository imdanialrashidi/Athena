import { useEffect, useState } from 'preact/hooks';
import { fa } from '../lib/format';

interface Props {
  academyId: string;
  cardIds: string[];
  reviewUrl: string;
}

type Status = {
  loading: boolean;
  due: number;
  upcoming: number;
  error: boolean;
};

const initial: Status = { loading: true, due: 0, upcoming: 0, error: false };

/**
 * The due count is the one number "Today" cannot know at build time, so it is
 * the only hydrated fact on the page. Everything else is static.
 */
export default function TodayStatus({ academyId, cardIds, reviewUrl }: Props) {
  const [status, setStatus] = useState<Status>(initial);

  useEffect(() => {
    let cancelled = false;
    import('../engine/storage/repository')
      .then(async (storage) => {
        const now = Date.now();
        const knownCardIds = new Set(cardIds);
        const states = await storage.getReviewStates(academyId);
        const due = states.filter(
          (state) => knownCardIds.has(state.cardId) && state.dueAt <= now
        ).length;
        const upcoming = states.filter(
          (state) =>
            knownCardIds.has(state.cardId) &&
            state.dueAt > now &&
            state.dueAt <= now + 24 * 60 * 60 * 1000
        ).length;
        if (!cancelled) setStatus({ loading: false, due, upcoming, error: false });
      })
      .catch(() => {
        if (!cancelled) setStatus((current) => ({ ...current, loading: false, error: true }));
      });
    return () => {
      cancelled = true;
    };
  }, [academyId, cardIds]);

  const label = status.loading
    ? 'در حال خواندن موعدها'
    : status.error
      ? 'موعدها خوانده نشد'
      : status.due > 0
        ? `${fa(status.due)} کارت آمادهٔ مرور`
        : 'برای امروز کارت موعددار نداری';

  return (
    <p class="today-status" aria-live="polite">
      <span class="status-dot" aria-hidden="true" data-due={status.due > 0 ? 'true' : 'false'} />
      <span data-testid="today-review-status">{label}</span>
      {status.due > 0 && status.upcoming > 0 && (
        <span class="status-aside">{fa(status.upcoming)} کارت دیگر در ۲۴ ساعت آینده</span>
      )}
      <a class="status-link" href={reviewUrl}>
        مرور
        <span aria-hidden="true">←</span>
      </a>
    </p>
  );
}
