import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Flashcard } from '../schemas/content';
import type {
  RatingName,
  RatingPreview,
  ReviewStateRecord,
  SessionRecord
} from '../engine/learning/types';
import { createSession } from '../engine/learning/session';
import { buildReviewQueue } from '../engine/review/queue';
import { getFsrsAdapter } from '../engine/review/fsrs';
import {
  commitReview,
  finishSession,
  getActiveSession,
  getIntroducedToday,
  getPreferences,
  getReviewStates,
  reconcileSessionBudget,
  reconcileStoredSession,
  startSession
} from '../engine/storage/repository';
import { storageErrorMessage } from '../engine/storage/db';
import { Icon } from '../components/ui/Icon';
import { fa, formatIntervalMs } from '../lib/format';
import { academyUrl, withBase } from '../lib/url';
import { parseReviewEntry } from '../lib/content-url';
import { ratingHints, ratingKeys, ratingLabels } from '../lib/labels';
import { shortcutsAllowed } from '../lib/keyboard';

type ReviewDataset = {
  academyId: string;
  academySlug: string;
  learning: { newCardsPerDay: number; dailyMinutes: number };
  cards: Flashcard[];
  concepts: Array<{ id: string; title: string; slug: string; categoryId: string }>;
  categories: Array<{ id: string; title: string }>;
};

interface Props {
  academyId: string;
  academySlug: string;
  defaultNewCards: number;
}

const KIND_LABELS: Record<Flashcard['kind'], string> = {
  definition: 'تعریف',
  reverse: 'یادآوری معکوس',
  discrimination: 'تشخیص و تمایز',
  application: 'کاربرد',
  production: 'تولید پاسخ'
};

export default function ReviewSession({ academyId, academySlug, defaultNewCards }: Props) {
  const [phase, setPhase] = useState<'loading' | 'ready' | 'fatal'>('loading');
  const [data, setData] = useState<ReviewDataset | null>(null);
  const [session, setSession] = useState<SessionRecord | null>(null);
  const [states, setStates] = useState<Map<string, ReviewStateRecord>>(new Map());
  const [revealed, setRevealed] = useState(false);
  const [previews, setPreviews] = useState<RatingPreview[]>([]);
  const [previewError, setPreviewError] = useState('');
  const [previewRetry, setPreviewRetry] = useState(0);
  const [pending, setPending] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [budgetNotice, setBudgetNotice] = useState('');
  const [bootNonce, setBootNonce] = useState(0);
  const promptRef = useRef<HTMLHeadingElement | null>(null);
  const answerRef = useRef<HTMLHeadingElement | null>(null);
  const summaryRef = useRef<HTMLHeadingElement | null>(null);
  const pendingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    setPhase('loading');
    setError('');
    setConflict(false);
    setEmpty(false);

    async function boot() {
      const response = await fetch(withBase(`data/${academySlug}/review.json`));
      if (!response.ok)
        throw new Error(
          'دادهٔ مرور در دسترس نیست. اگر آفلاین هستی، آکادمی را از تنظیمات دانلود کن.'
        );
      const dataset = (await response.json()) as ReviewDataset;
      if (cancelled) return;

      // A focus link must start its own free session instead of resuming a
      // still-active scheduled one, so the active lookup is skipped entirely.
      const focus = parseReviewEntry(window.location.search).focus;
      const [preferences, stateRows, introduced, active] = await Promise.all([
        getPreferences(academyId),
        getReviewStates(academyId),
        getIntroducedToday(academyId),
        focus ? Promise.resolve(undefined) : getActiveSession(academyId, 'review')
      ]);
      if (cancelled) return;

      const stateMap = new Map(stateRows.map((state) => [state.cardId, state]));
      setData(dataset);
      setStates(stateMap);

      const cardIds = new Set(dataset.cards.map((card) => card.id));
      let nextSession: SessionRecord | undefined;

      if (active) {
        const reconciled = await reconcileStoredSession(
          active.sessionId,
          (item) => item.kind === 'review' && cardIds.has(item.cardId)
        );
        if (reconciled) {
          const cap = preferences?.newCardsPerDay ?? defaultNewCards;
          const remaining = Math.max(0, cap - introduced);
          const trimmed = await reconcileSessionBudget(reconciled.sessionId, remaining);
          nextSession = trimmed ?? reconciled;
          if (nextSession !== active) {
            setBudgetNotice('صف این جلسه بر اساس محتوای فعلی و سقف کارت امروز به‌روز شد.');
          }
        }
      } else {
        const conceptById = new Map(dataset.concepts.map((concept) => [concept.id, concept]));
        const queueCards = dataset.cards.map((card) => ({
          id: card.id,
          conceptIds: card.conceptIds,
          group: conceptById.get(card.conceptIds[0] ?? '')?.categoryId ?? 'general'
        }));
        const focusedCards = focus
          ? dataset.cards.filter((card) => card.conceptIds.includes(focus))
          : [];
        const useFocus = Boolean(focus && focusedCards.length > 0);
        const result = buildReviewQueue({
          cards: useFocus
            ? queueCards.filter((card) => focusedCards.some((item) => item.id === card.id))
            : queueCards,
          states: stateRows.map((state) => ({ cardId: state.cardId, dueAt: state.dueAt })),
          now: Date.now(),
          newCardsPerDay: preferences?.newCardsPerDay ?? defaultNewCards,
          mode: useFocus ? 'free' : 'scheduled',
          focusConceptIds: useFocus && focus ? [focus] : undefined,
          introducedToday: introduced,
          seed: useFocus ? `focus:${focus}:${Date.now()}` : undefined
        });
        if (result.items.length === 0) {
          setEmpty(true);
        } else {
          nextSession = createSession({
            academyId,
            kind: 'review',
            mode: useFocus ? 'free' : 'scheduled',
            queue: result.items.map((item) => ({
              kind: 'review' as const,
              cardId: item.cardId,
              origin: item.origin
            })),
            focusConceptId: useFocus ? (focus ?? undefined) : undefined
          });
          await startSession(nextSession);
        }
      }

      if (cancelled) return;
      setSession(nextSession ?? null);
      setPhase('ready');
    }

    boot().catch((cause) => {
      if (cancelled) return;
      setError(
        cause instanceof Error && cause.message.includes('دادهٔ مرور')
          ? cause.message
          : storageErrorMessage(cause)
      );
      setPhase('fatal');
    });

    return () => {
      cancelled = true;
    };
  }, [academyId, academySlug, bootNonce, defaultNewCards]);

  const currentItem = useMemo(() => {
    if (!session || session.cursor >= session.queue.length) return null;
    const item = session.queue[session.cursor];
    return item?.kind === 'review' ? item : null;
  }, [session]);

  const currentCard = useMemo(() => {
    if (!data || !currentItem) return null;
    return data.cards.find((card) => card.id === currentItem.cardId) ?? null;
  }, [currentItem, data]);

  const conceptTitles = useMemo(() => {
    if (!data || !currentCard) return [];
    return currentCard.conceptIds
      .map((id) => data.concepts.find((concept) => concept.id === id)?.title)
      .filter((title): title is string => Boolean(title));
  }, [currentCard, data]);

  const complete = Boolean(
    session && (session.status === 'complete' || session.cursor >= session.queue.length)
  );
  const position = session ? Math.min(session.cursor + 1, session.queue.length) : 0;
  const total = session?.queue.length ?? 0;
  const freeMode = session?.mode === 'free';

  useEffect(() => {
    if (!revealed || !session || !currentCard || freeMode) {
      setPreviews([]);
      setPreviewError('');
      return;
    }
    let cancelled = false;
    setPreviewError('');
    (async () => {
      try {
        const adapter = await getFsrsAdapter();
        const existing = states.get(currentCard.id);
        const baseState = existing?.state ?? adapter.newState(currentCard.id, new Date());
        const result = adapter.preview(baseState, new Date());
        if (!cancelled) setPreviews(result);
      } catch {
        if (!cancelled) {
          setPreviews([]);
          setPreviewError(
            'پیش‌نمایش زمان‌بندی برای این کارت در دسترس نیست. ممکن است دادهٔ ذخیره‌شدهٔ این کارت آسیب دیده باشد.'
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [revealed, session, currentCard, freeMode, states, previewRetry]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const editable = Boolean(
        target?.closest?.('input, textarea, select, [contenteditable="true"]')
      );
      const dialogOpen = Boolean(document.querySelector('dialog[open]'));
      if (event.key === 'Escape') {
        if (!shortcutsAllowed(event, { dialogOpen, editable })) return;
        window.location.assign(academyUrl(academySlug));
        return;
      }
      if (!shortcutsAllowed(event, { dialogOpen, editable })) return;
      if (!revealed && (event.key === ' ' || event.key === 'Enter')) {
        if (target?.closest('button, a')) return;
        event.preventDefault();
        setRevealed(true);
        window.setTimeout(() => answerRef.current?.focus(), 20);
        return;
      }
      const normalizedKey = event.key
        .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
        .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
      const codeDigit = event.code.match(/^(?:Digit|Numpad)([1-4])$/)?.[1];
      const ratingIndex = /^[1-4]$/.test(normalizedKey)
        ? Number(normalizedKey)
        : codeDigit
          ? Number(codeDigit)
          : null;
      if (revealed && currentCard && !pending && ratingIndex !== null) {
        event.preventDefault();
        const rating = (['again', 'hard', 'good', 'easy'] as RatingName[])[ratingIndex - 1];
        if (rating) void rate(rating);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  function reveal() {
    if (!currentCard || pending) return;
    setRevealed(true);
    window.setTimeout(() => answerRef.current?.focus(), 20);
  }

  async function rate(rating: RatingName) {
    if (!session || !currentCard || pendingRef.current) return;
    if (session.mode === 'scheduled' && previews.length === 0) return;
    pendingRef.current = true;
    setPending(true);
    setError('');
    try {
      const now = Date.now();
      let nextState;
      if (session.mode === 'scheduled') {
        const adapter = await getFsrsAdapter();
        const existing = states.get(currentCard.id);
        const baseState = existing?.state ?? adapter.newState(currentCard.id, new Date(now));
        const outcome = adapter.review(baseState, rating, new Date(now));
        nextState = outcome.state;
      }
      const result = await commitReview({
        academyId,
        sessionId: session.sessionId,
        cardId: currentCard.id,
        rating,
        mode: session.mode === 'free' ? 'free' : 'scheduled',
        now,
        expectedCursor: session.cursor,
        expectedStateUpdatedAt: states.get(currentCard.id)?.updatedAt ?? null,
        nextState
      });
      if (result.status === 'committed') {
        if (nextState) {
          setStates((previous) => {
            const next = new Map(previous);
            next.set(currentCard.id, {
              academyId,
              cardId: currentCard.id,
              dueAt: Date.parse(nextState.dueAt),
              updatedAt: now,
              state: nextState
            });
            return next;
          });
        }
        setSession(result.session);
        setRevealed(false);
        setPreviews([]);
        window.setTimeout(() => {
          if (result.session.status === 'complete') summaryRef.current?.focus();
          else promptRef.current?.focus();
        }, 30);
      } else if (result.status === 'duplicate') {
        setError('این مرور قبلاً ثبت شده است و دوباره شمرده نشد.');
      } else if (result.status === 'limit') {
        const finished = await finishSession(session.sessionId, now);
        if (finished) setSession(finished);
        setRevealed(false);
        setPreviews([]);
        setBudgetNotice(
          'سقف کارت‌های تازهٔ امروز پر شده است. بقیهٔ کارت‌های صف برای روزهای بعد باقی می‌مانند و این جلسه به پایان رسید.'
        );
        window.setTimeout(() => summaryRef.current?.focus(), 30);
      } else {
        const reason = result.status === 'conflict' ? result.reason : undefined;
        setConflict(true);
        setError(
          reason === 'item' || reason === 'kind'
            ? 'این کارت دیگر جایگاه فعلی جلسه نیست. جلسه را دوباره بارگذاری کن تا از دادهٔ ذخیره‌شده ادامه دهی.'
            : 'جلسه در جای دیگری تغییر کرده است. برای ادامه، جلسه را دوباره بارگذاری کن.'
        );
      }
    } catch (cause) {
      setError(storageErrorMessage(cause));
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  async function startFreeReview() {
    if (!data || pending) return;
    setPending(true);
    setError('');
    try {
      const conceptById = new Map(data.concepts.map((concept) => [concept.id, concept]));
      const result = buildReviewQueue({
        cards: data.cards.map((card) => ({
          id: card.id,
          conceptIds: card.conceptIds,
          group: conceptById.get(card.conceptIds[0] ?? '')?.categoryId ?? 'general'
        })),
        states: [],
        now: Date.now(),
        newCardsPerDay: 0,
        mode: 'free',
        seed: `free:${Date.now()}`
      });
      if (result.items.length === 0) {
        setError('کارتی برای مرور آزاد وجود ندارد.');
        return;
      }
      const next = createSession({
        academyId,
        kind: 'review',
        mode: 'free',
        queue: result.items.map((item) => ({
          kind: 'review' as const,
          cardId: item.cardId,
          origin: 'free' as const
        }))
      });
      await startSession(next);
      setSession(next);
      setEmpty(false);
      setRevealed(false);
    } catch (cause) {
      setError(storageErrorMessage(cause));
    } finally {
      setPending(false);
    }
  }

  if (phase === 'loading') {
    return (
      <section class="review-screen" aria-busy="true">
        <div class="review-loading">
          <span class="spinner" aria-hidden="true"></span>
          <p>در حال آماده‌سازی جلسهٔ مرور از دادهٔ همین دستگاه…</p>
        </div>
      </section>
    );
  }

  if (phase === 'fatal') {
    return (
      <section class="review-screen">
        <div class="empty-state">
          <span class="empty-icon">
            <Icon name="alert" size={18} />
          </span>
          <h2>جلسهٔ مرور آماده نشد.</h2>
          <p>{error || 'دادهٔ محلی خوانده نشد. اتصال و تنظیمات مرورگر را بررسی کن.'}</p>
          <div class="review-error-actions">
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              onClick={() => setBootNonce((value) => value + 1)}
            >
              تلاش دوباره
            </button>
            <a class="btn btn-ghost btn-sm" href={academyUrl(academySlug, 'learn')}>
              رفتن به کتابخانه
            </a>
          </div>
        </div>
      </section>
    );
  }

  if (complete && session) {
    const rated =
      session.counts.again + session.counts.hard + session.counts.good + session.counts.easy;
    return (
      <section class="review-screen review-summary">
        <p class="eyebrow">پایان جلسه</p>
        <h2 ref={summaryRef} tabIndex={-1}>
          این جلسه کامل شد.
        </h2>
        <p class="lede">
          {rated > 0
            ? `${fa(rated)} کارت را بازیابی و رتبه‌دهی کردی. رتبه‌ها همیشه بعد از دیدن پاسخ ثبت شده‌اند.`
            : 'همهٔ آیتم‌های صف انجام شدند.'}
        </p>
        {budgetNotice && <p class="review-note">{budgetNotice}</p>}
        {rated > 0 && (
          <div class="summary-grid" aria-label="توزیع رتبه‌ها">
            {(['again', 'hard', 'good', 'easy'] as RatingName[]).map((rating) => {
              const count = session.counts[rating];
              const percent = rated > 0 ? Math.round((count / rated) * 100) : 0;
              return (
                <div class="summary-row">
                  <span class="summary-label">{ratingLabels[rating]}</span>
                  <span class="summary-track">
                    <span
                      class={`summary-bar rating-${rating}`}
                      style={{ inlineSize: `${percent}%` }}
                    />
                  </span>
                  <span class="summary-count">{fa(count)}</span>
                </div>
              );
            })}
          </div>
        )}
        <div class="summary-note">
          <p>
            {freeMode
              ? 'این مرور آزاد بود و زمان‌بندی اصلی کارت‌ها را تغییر نداد.'
              : 'زمان‌بندی مرور بعدی هر کارت بر اساس پاسخ و عملکردت ثبت شد.'}
          </p>
        </div>
        <div class="summary-actions">
          <a class="btn btn-primary" href={academyUrl(academySlug)}>
            بازگشت به امروز
          </a>
          <a class="btn btn-secondary" href={academyUrl(academySlug, 'learn')}>
            ادامهٔ یادگیری
          </a>
          <button
            type="button"
            class="btn btn-ghost"
            onClick={() => {
              setSession(null);
              setEmpty(true);
              setRevealed(false);
            }}
          >
            مرور آزاد دیگر
          </button>
        </div>
      </section>
    );
  }

  if (!session || !currentCard) {
    return (
      <section class="review-screen">
        <header class="review-top">
          <a class="review-exit" href={academyUrl(academySlug)}>
            <Icon name="arrow-right" size={16} />
            خروج
          </a>
          <p class="review-status">مرور</p>
          <span class="review-kbd-hint">
            <span class="kbd">Esc</span> بازگشت
          </span>
        </header>
        <div class="review-empty">
          <span class="review-empty-mark">
            <Icon name="check-circle" size={24} />
          </span>
          <p class="eyebrow">صف مرور</p>
          <h2>{empty ? 'برای امروز چیزی در صف نیست.' : 'جلسه‌ای فعال نیست.'}</h2>
          <p class="lede">
            {empty
              ? 'سقف کارت‌های تازه امروز پر شده، یا هنوز کارت موعددار نداری. می‌توانی آزادانه روی کارت‌های موجود تمرین کنی؛ این کار زمان‌بندی اصلی را تغییر نمی‌دهد.'
              : 'برای شروع، یک مرور آزاد بساز یا به کتابخانه برگرد و مفهوم تازه‌ای بخوان.'}
          </p>
          {error && (
            <p class="form-error" role="alert">
              {error}
            </p>
          )}
          <div class="review-empty-actions">
            <button
              type="button"
              class="btn btn-primary"
              onClick={startFreeReview}
              disabled={pending}
            >
              {pending ? (
                <span class="spinner" aria-hidden="true" />
              ) : (
                <Icon name="rotate" size={16} />
              )}
              مرور آزاد
            </button>
            <a class="btn btn-secondary" href={academyUrl(academySlug, 'learn')}>
              رفتن به کتابخانه
            </a>
            <a class="btn btn-ghost" href={academyUrl(academySlug, 'settings')}>
              تنظیم سقف کارت روزانه
            </a>
          </div>
          <p class="review-note">مرور آزاد به‌طور پیش‌فرض زمان‌بندی FSRS را تغییر نمی‌دهد.</p>
        </div>
      </section>
    );
  }

  return (
    <section class="review-screen">
      <header class="review-top">
        <a class="review-exit" href={academyUrl(academySlug)}>
          <Icon name="arrow-right" size={16} />
          خروج
        </a>
        <div class="review-progress" aria-label={`کارت ${fa(position)} از ${fa(total)}`}>
          <div class="review-progress-row">
            <span>
              {fa(position)} از {fa(total)}
            </span>
            <span class="review-progress-label">
              {currentItem?.origin === 'new'
                ? 'کارت تازه'
                : currentItem?.origin === 'free'
                  ? 'مرور آزاد'
                  : 'موعددار'}
            </span>
          </div>
          <div
            class="progress-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={Math.max(0, session.cursor)}
            aria-label="پیشرفت جلسه"
          >
            <div
              class="progress-fill"
              style={{
                inlineSize: `${total > 0 ? Math.max(3, (session.cursor / total) * 100) : 0}%`
              }}
            />
          </div>
        </div>
        <span class="review-kbd-hint">
          <span class="kbd">Space</span> نمایش پاسخ
        </span>
      </header>

      {freeMode && (
        <p class="review-mode-note">
          <Icon name="info" size={15} />
          مرور آزاد؛ زمان‌بندی اصلی این کارت‌ها تغییر نمی‌کند.
        </p>
      )}

      <div class="review-card" aria-live="polite">
        <div class="review-card-head">
          <span class="review-kind">{KIND_LABELS[currentCard.kind]}</span>
          <span class="review-concept">{conceptTitles.join(' · ')}</span>
        </div>
        <h2 ref={promptRef} tabIndex={-1} class="review-prompt">
          {currentCard.prompt}
        </h2>
        {!revealed ? (
          <div class="review-reveal">
            <button
              type="button"
              class="btn btn-primary btn-lg"
              onClick={reveal}
              disabled={pending}
            >
              نمایش پاسخ
              <Icon name="arrow-left" size={17} />
            </button>
            <span class="review-note">اول خودت پاسخ بده، بعد مقایسه کن.</span>
          </div>
        ) : (
          <div class="review-answer">
            <h2 ref={answerRef} tabIndex={-1} class="review-answer-title">
              پاسخ
            </h2>
            <p class="review-answer-text">{currentCard.answer}</p>
            {currentCard.explanation && (
              <div class="review-explanation">
                <span class="review-explanation-label">چرا این‌طور است</span>
                <p>{currentCard.explanation}</p>
              </div>
            )}
            <div class="review-rating">
              <div class="review-rating-head">
                <h2>این بازیابی چقدر روان بود؟</h2>
                <p>رتبه فقط پس از دیدن پاسخ ثبت می‌شود.</p>
              </div>
              <div class="rating-grid" role="group" aria-label="رتبه‌بندی بازیابی">
                {(['again', 'hard', 'good', 'easy'] as RatingName[]).map((rating) => {
                  const preview = previews.find((item) => item.rating === rating);
                  return (
                    <button
                      type="button"
                      class={`rating-btn rating-${rating}`}
                      disabled={pending || (session.mode === 'scheduled' && previews.length === 0)}
                      onClick={() => void rate(rating)}
                      aria-label={`${ratingLabels[rating]}: ${ratingHints[rating]}${
                        preview ? `، مرور بعدی ${formatIntervalMs(preview.intervalMs)}` : ''
                      }`}
                    >
                      <span class="rating-key" aria-hidden="true">
                        {ratingKeys[rating]}
                      </span>
                      <span class="rating-label">{ratingLabels[rating]}</span>
                      <span class="rating-hint">{ratingHints[rating]}</span>
                      <span class="rating-interval">
                        {freeMode
                          ? 'مرور آزاد'
                          : preview
                            ? formatIntervalMs(preview.intervalMs)
                            : '…'}
                      </span>
                    </button>
                  );
                })}
              </div>
              {previewError && (
                <div class="review-error" role="alert">
                  <p>{previewError}</p>
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm"
                    onClick={() => setPreviewRetry((value) => value + 1)}
                  >
                    تلاش دوباره برای پیش‌نمایش
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {error && (
        <div class="review-error" role="alert">
          <p>{error}</p>
          {conflict && (
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              onClick={() => window.location.reload()}
            >
              بارگذاری دوبارهٔ جلسه
            </button>
          )}
        </div>
      )}

      <footer class="review-foot">
        <span>با خروج، جلسه ذخیره می‌شود و دفعهٔ بعد از همین کارت ادامه می‌دهی.</span>
        <span class="review-shortcuts">
          <span class="kbd">۱</span>
          <span class="kbd">۲</span>
          <span class="kbd">۳</span>
          <span class="kbd">۴</span>
          رتبه‌دهی
        </span>
      </footer>
    </section>
  );
}
