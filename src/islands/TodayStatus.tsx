import { useEffect, useState } from 'preact/hooks';
import { fa, minutesFa } from '../lib/format';
import { pathCompletion, type PathStepLike } from '../engine/progress/path';

interface TodayPathStep extends PathStepLike {
  href: string;
}

interface Props {
  academyId: string;
  cardIds: string[];
  reviewUrl: string;
  baseDailyMinutes: number;
  pathSteps: TodayPathStep[];
}

type Status = {
  loading: boolean;
  due: number;
  upcoming: number;
  error: boolean;
};

const initial: Status = { loading: true, due: 0, upcoming: 0, error: false };

/**
 * Today's static markup is the no-JavaScript default. This island replaces the
 * duration with the saved preference, reads real review due dates, and moves
 * the path continuation to the first unread step. Nothing is fabricated when
 * the local tables are empty.
 */
export default function TodayStatus({
  academyId,
  cardIds,
  reviewUrl,
  baseDailyMinutes,
  pathSteps
}: Props) {
  const [status, setStatus] = useState<Status>(initial);

  useEffect(() => {
    let cancelled = false;
    import('../engine/storage/repository')
      .then(async (storage) => {
        const now = Date.now();
        const knownCardIds = new Set(cardIds);
        const [states, preferences] = await Promise.all([
          storage.getReviewStates(academyId),
          storage.getPreferences(academyId).catch(() => undefined)
        ]);
        if (cancelled) return;
        const due = states.filter(
          (state) => knownCardIds.has(state.cardId) && state.dueAt <= now
        ).length;
        const upcoming = states.filter(
          (state) =>
            knownCardIds.has(state.cardId) &&
            state.dueAt > now &&
            state.dueAt <= now + 24 * 60 * 60 * 1000
        ).length;
        const minutes = preferences?.dailyMinutes ?? baseDailyMinutes;
        const duration = document.querySelector<HTMLElement>('[data-today-duration]');
        if (duration) duration.textContent = minutesFa(minutes);
        const header = document.querySelector<HTMLElement>('[data-today-duration-aria]');
        if (header) header.setAttribute('title', `${fa(minutes)} دقیقه برنامهٔ پیشنهادی امروز`);

        if (pathSteps.length > 0) {
          const completion = pathCompletion(
            pathSteps,
            states.map((state) => state.cardId)
          );
          for (const step of pathSteps) {
            document
              .querySelectorAll<HTMLElement>(`[data-today-path-step="${step.id}"]`)
              .forEach((node) => {
                node.classList.toggle('is-done', completion.doneIds.has(step.id));
                node.setAttribute(
                  'title',
                  completion.doneIds.has(step.id) ? 'دست‌کم یک کارت مرور شده' : 'هنوز مرور نشده'
                );
              });
          }
          const progress = document.querySelector<HTMLElement>('[data-today-path-progress]');
          if (progress) {
            progress.textContent = `${fa(completion.done)} از ${fa(completion.total)} گام`;
          }
          const next = completion.next ?? pathSteps[0];
          const nextLink = document.querySelector<HTMLAnchorElement>('[data-today-path-next]');
          if (next && nextLink) {
            nextLink.href = next.href;
            const label = nextLink.querySelector<HTMLElement>('[data-today-path-next-label]');
            if (label) {
              label.textContent = completion.next ? `ادامه از ${next.title}` : 'مرور دوبارهٔ مسیر';
            }
          }
          if (completion.next) {
            const lessonStep = document.querySelector<HTMLAnchorElement>(
              '[data-plan-step="lesson"] a'
            );
            if (lessonStep) lessonStep.href = completion.next.href;
            const lessonText = document.querySelector<HTMLElement>('[data-plan-text="lesson"]');
            if (lessonText) {
              lessonText.textContent = `یک مفهوم را دقیق بخوان: ${completion.next.title}.`;
            }
          }
        }
        setStatus({ loading: false, due, upcoming, error: false });
      })
      .catch(() => {
        if (!cancelled) setStatus((current) => ({ ...current, loading: false, error: true }));
      });
    return () => {
      cancelled = true;
    };
  }, [academyId, baseDailyMinutes, cardIds, pathSteps]);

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
