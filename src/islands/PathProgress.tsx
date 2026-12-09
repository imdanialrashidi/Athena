import { useEffect, useMemo, useState } from 'preact/hooks';
import { fa, faPercent } from '../lib/format';
import { academyUrl } from '../lib/url';
import { pathCompletion } from '../engine/progress/path';

type ConceptMeta = {
  id: string;
  title: string;
  slug: string;
  minutes: number;
  difficulty: string;
};

interface Props {
  academyId: string;
  academySlug: string;
  pathId: string;
  conceptMeta: ConceptMeta[];
  cardIdsByConcept: Record<string, string[]>;
  firstConceptSlug: string | null;
}

function conceptUrl(academySlug: string, slug: string): string {
  return academyUrl(academySlug, `learn/concept/${slug}`);
}

export default function PathProgress({
  academyId,
  academySlug,
  pathId,
  conceptMeta,
  cardIdsByConcept,
  firstConceptSlug
}: Props) {
  const [reviewed, setReviewed] = useState<Set<string> | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    import('../engine/storage/repository')
      .then(({ getReviewStates }) => getReviewStates(academyId))
      .then((states) => {
        if (!cancelled) setReviewed(new Set(states.map((state) => state.cardId)));
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [academyId]);

  const completion = useMemo(
    () =>
      pathCompletion(
        conceptMeta.map((concept) => ({
          id: concept.id,
          slug: concept.slug,
          title: concept.title,
          cardIds: cardIdsByConcept[concept.id] ?? []
        })),
        reviewed ?? []
      ),
    [cardIdsByConcept, conceptMeta, reviewed]
  );
  const done = completion.doneIds;
  const ratio = completion.ratio;
  const next = completion.next;

  useEffect(() => {
    if (!reviewed) return;
    for (const concept of conceptMeta) {
      document
        .querySelectorAll<HTMLElement>(`[data-path-step="${CSS.escape(concept.id)}"]`)
        .forEach((node) => {
          node.classList.toggle('is-done', done.has(concept.id));
          node.setAttribute(
            'title',
            done.has(concept.id) ? 'دست‌کم یک کارت مرور شده' : 'هنوز مرور نشده'
          );
        });
    }
  }, [conceptMeta, done, reviewed]);

  const target = next?.slug ?? firstConceptSlug;

  return (
    <section class="path-progress" aria-labelledby={`path-progress-${pathId}`}>
      <h2 id={`path-progress-${pathId}`}>پیشرفت این مسیر</h2>
      {error ? (
        <p class="path-progress-note">
          دادهٔ محلی خوانده نشد. پیشرفت همچنان در مرور و تمرین ذخیره می‌شود.
        </p>
      ) : reviewed === null ? (
        <p class="path-progress-note">در حال خواندن دادهٔ محلی…</p>
      ) : (
        <>
          <div
            class="progress-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(ratio * 100)}
            aria-label="درصد گام‌های مرورشده"
          >
            <div class="progress-fill" style={{ inlineSize: `${Math.round(ratio * 100)}%` }} />
          </div>
          <div class="path-progress-row">
            <strong>{faPercent(ratio)}</strong>
            <span>
              {fa(done.size)} از {fa(conceptMeta.length)} گام
            </span>
          </div>
          <p class="path-progress-note">
            هر گام وقتی «مرور شده» حساب می‌شود که دست‌کم یک کارت مرتبط با آن در مرور زمان‌بندی‌شده
            بازیابی شده باشد. خواندن تنها، این رقم را بالا نمی‌برد.
          </p>
          {target && (
            <a class="btn btn-primary btn-sm btn-block" href={conceptUrl(academySlug, target)}>
              {done.size === 0 ? 'شروع مسیر' : next ? 'ادامه از گام بعد' : 'مرور دوبارهٔ مسیر'}
            </a>
          )}
          {!target && (
            <p class="path-progress-note">همهٔ گام‌های این مسیر دست‌کم یک بار مرور شده‌اند.</p>
          )}
        </>
      )}
    </section>
  );
}
