import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Attempt, ReviewEvent, ReviewStateRecord } from '../engine/learning/types';
import {
  computeProgress,
  type ProgressCard,
  type ProgressExercise,
  type ProgressSkill
} from '../engine/progress/metrics';
import {
  deleteNote,
  getAttempts,
  getBookmarks,
  getNotes,
  getReviewEvents,
  getReviewStates,
  saveNote
} from '../engine/storage/repository';
import type { BookmarkRecord, NoteRecord } from '../engine/storage/db';
import { storageErrorMessage } from '../engine/storage/db';
import { Icon } from '../components/ui/Icon';
import { fa, faPercent, formatDateShort, formatDateTime } from '../lib/format';
import { academyUrl, withBase } from '../lib/url';
import { practiceEntry, storedContentPath, wantsReflection } from '../lib/content-url';

type ReviewData = {
  cards: Array<{ id: string; conceptIds: string[] }>;
  concepts: Array<{ id: string; title: string; slug: string }>;
  skills: ProgressSkill[];
};

type PracticeData = {
  exercises: ProgressExercise[];
  scenarios: ProgressExercise[];
  skills: ProgressSkill[];
};

type HoldoutData = {
  holdout: ProgressExercise[];
  skills: ProgressSkill[];
};

interface Props {
  academyId: string;
  academySlug: string;
  journalEnabled: boolean;
}

const dayLabel = (timestamp: number) =>
  new Intl.DateTimeFormat('fa-IR', { day: 'numeric' }).format(timestamp);

export default function ProgressDashboard({ academyId, academySlug, journalEnabled }: Props) {
  const [reviewData, setReviewData] = useState<ReviewData | null>(null);
  const [practiceData, setPracticeData] = useState<PracticeData | null>(null);
  const [holdoutData, setHoldoutData] = useState<HoldoutData | null>(null);
  const [states, setStates] = useState<ReviewStateRecord[]>([]);
  const [events, setEvents] = useState<ReviewEvent[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>([]);
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [reflection, setReflection] = useState('');
  const [reflectionStatus, setReflectionStatus] = useState('');
  const [reflectionError, setReflectionError] = useState('');
  const [reflectionBusy, setReflectionBusy] = useState(false);
  const reflectionRef = useRef<HTMLTextAreaElement | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    Promise.all([
      fetch(withBase(`data/${academySlug}/review.json`)).then((response) => {
        if (!response.ok) throw new Error('review');
        return response.json() as Promise<ReviewData>;
      }),
      fetch(withBase(`data/${academySlug}/practice.json`)).then((response) => {
        if (!response.ok) throw new Error('practice');
        return response.json() as Promise<PracticeData>;
      }),
      fetch(withBase(`data/${academySlug}/holdout.json`)).then((response) => {
        if (!response.ok) throw new Error('holdout');
        return response.json() as Promise<HoldoutData>;
      }),
      getReviewStates(academyId),
      getReviewEvents(academyId),
      getAttempts(academyId),
      getBookmarks(academyId),
      getNotes(academyId)
    ])
      .then(
        ([
          review,
          practice,
          holdout,
          stateRows,
          eventRows,
          attemptRows,
          bookmarkRows,
          noteRows
        ]) => {
          if (cancelled) return;
          setReviewData(review);
          setPracticeData(practice);
          setHoldoutData(holdout);
          setStates(stateRows);
          setEvents(eventRows);
          setAttempts(attemptRows);
          setBookmarks(bookmarkRows);
          setNotes(noteRows);
          setLoading(false);
        }
      )
      .catch((cause) => {
        if (cancelled) return;
        setError(storageErrorMessage(cause));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [academyId, academySlug]);

  const snapshot = useMemo(() => {
    if (!reviewData || !practiceData || !holdoutData) return null;
    const exercises = [
      ...practiceData.exercises,
      ...(practiceData.scenarios ?? []),
      ...holdoutData.holdout
    ];
    return computeProgress({
      now,
      windowDays: 30,
      events,
      attempts,
      states,
      cards: reviewData.cards as ProgressCard[],
      exercises,
      skills: practiceData.skills,
      conceptsTotal: reviewData.concepts.length,
      holdoutExerciseIds: holdoutData.holdout.map((exercise) => exercise.id)
    });
  }, [attempts, events, holdoutData, now, practiceData, reviewData, states]);

  async function removeNote(noteId: string) {
    try {
      await deleteNote(noteId);
      setNotes((current) => current.filter((note) => note.noteId !== noteId));
    } catch (cause) {
      setError(storageErrorMessage(cause));
    }
  }

  useEffect(() => {
    if (loading) return;
    if (!wantsReflection(window.location.search)) return;
    const field = reflectionRef.current;
    if (!field) return;
    field.scrollIntoView({ block: 'center' });
    field.focus({ preventScroll: true });
  }, [loading]);

  async function saveReflection() {
    if (reflectionBusy) return;
    const text = reflection.trim();
    if (!text) {
      setReflectionError('بازنگری خالی را نمی‌شود ذخیره کرد.');
      return;
    }
    setReflectionBusy(true);
    setReflectionError('');
    setReflectionStatus('');
    try {
      const note = await saveNote({
        academyId,
        contentId: null,
        kind: 'reflection',
        text
      });
      setNotes((current) => [note, ...current]);
      setReflection('');
      setReflectionStatus('بازنگری ذخیره شد.');
      window.requestAnimationFrame(() => reflectionRef.current?.focus());
    } catch (cause) {
      setReflectionError(storageErrorMessage(cause));
    } finally {
      setReflectionBusy(false);
    }
  }

  if (loading) {
    return (
      <div class="progress-loading" aria-busy="true">
        <span class="spinner" aria-hidden="true"></span>
        <p>در حال جمع‌بندی دادهٔ محلی…</p>
      </div>
    );
  }

  if (error || !snapshot || !reviewData) {
    return (
      <div class="empty-state">
        <span class="empty-icon">
          <Icon name="alert" size={18} />
        </span>
        <h2>پیشرفت خوانده نشد.</h2>
        <p>{error || 'داده‌های محلی در دسترس نیستند. یک بار صفحه را دوباره بارگذاری کن.'}</p>
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          onClick={() => window.location.reload()}
        >
          تلاش دوباره
        </button>
      </div>
    );
  }

  const hasData =
    events.length > 0 ||
    attempts.length > 0 ||
    states.length > 0 ||
    bookmarks.length > 0 ||
    notes.length > 0;
  const maxActivity = Math.max(1, ...snapshot.activity.map((day) => day.reviews + day.attempts));
  const holdoutSeen = snapshot.holdout.seen > 0;

  const reflectionComposer = journalEnabled && (
    <div class="reflection-composer" id="reflection">
      <label class="label" for="reflection-text">
        بازنگری امروز
      </label>
      <p class="progress-muted">یک جمله: دفعهٔ بعد چه کاری را متفاوت انجام می‌دهم؟</p>
      <textarea
        id="reflection-text"
        ref={reflectionRef}
        class="textarea"
        maxLength={8000}
        value={reflection}
        placeholder="مثلاً: این هفته تمرین را کوتاه‌تر و دقیق‌تر انجام می‌دهم."
        onInput={(event) => setReflection((event.target as HTMLTextAreaElement).value)}
      />
      <div class="reflection-actions">
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          disabled={reflectionBusy}
          onClick={() => void saveReflection()}
        >
          {reflectionBusy ? 'در حال ذخیره…' : 'ذخیرهٔ بازنگری'}
        </button>
      </div>
      <p class="reflection-status" role="status" aria-live="polite">
        {reflectionStatus}
      </p>
      {reflectionError && (
        <p class="form-error" role="alert">
          {reflectionError}
        </p>
      )}
    </div>
  );

  if (!hasData) {
    return (
      <div class="progress-empty">
        <div class="empty-state">
          <span class="empty-icon">
            <Icon name="chart" size={19} />
          </span>
          <h2>هنوز داده‌ای برای نمایش نیست.</h2>
          <p>
            این صفحه از مرور، تمرین و یادداشت‌های واقعی تو ساخته می‌شود، نه از اعداد نمونه. با یک
            تمرین کوتاه شروع کن؛ بعد از آن، همین‌جا می‌بینی چه چیزی ثبت شده است.
          </p>
          <div class="progress-empty-actions">
            <a class="btn btn-primary" href={practiceEntry(academySlug, { mode: 'mixed' })}>
              تمرین اول
            </a>
            <a class="btn btn-secondary" href={academyUrl(academySlug, 'learn')}>
              خواندن یک مفهوم
            </a>
          </div>
        </div>
        {reflectionComposer}
        {snapshot.holdout.total > 0 && (
          <p class="progress-note">
            آزمون انتقال {fa(snapshot.holdout.total)} پرسش دیده‌نشده دارد و پس از اولین مشاهده، دیگر
            «تازه» حساب نمی‌شود.
          </p>
        )}
      </div>
    );
  }

  return (
    <div class="progress-dashboard">
      <section class="progress-strip" aria-label="خلاصهٔ عملکرد">
        <div class="progress-stat">
          <strong>{fa(snapshot.reviews.total)}</strong>
          <span>مرور در ۳۰ روز</span>
          <small>شامل {fa(snapshot.reviews.free)} مرور آزاد</small>
        </div>
        <div class="progress-stat">
          <strong>
            {snapshot.objective.rate === null ? '-' : faPercent(snapshot.objective.rate)}
          </strong>
          <span>پاسخ عینی درست</span>
          <small>
            {snapshot.objective.total === 0
              ? 'هنوز داده‌ای نیست'
              : `${fa(snapshot.objective.correct)} از ${fa(snapshot.objective.total)} پاسخ`}
          </small>
        </div>
        <div class="progress-stat">
          <strong>
            {snapshot.selfAssessment.average === null
              ? '-'
              : new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 }).format(
                  snapshot.selfAssessment.average
                )}
          </strong>
          <span>میانگین خودارزیابی</span>
          <small>
            {snapshot.selfAssessment.total === 0
              ? 'پاسخ آزاد ارزیابی‌نشده'
              : `${fa(snapshot.selfAssessment.total)} پاسخ آزاد`}
          </small>
        </div>
        <div class="progress-stat">
          <strong>{fa(snapshot.dueNow)}</strong>
          <span>کارت موعددار</span>
          <small>{fa(snapshot.dueNext24h)} کارت در ۲۴ ساعت آینده</small>
        </div>
      </section>

      <section class="progress-section" aria-labelledby="activity-title">
        <div class="section-label">
          <h2 id="activity-title">فعالیت دو هفتهٔ گذشته</h2>
        </div>
        <div class="activity-chart">
          {snapshot.activity.map((day) => {
            const total = day.reviews + day.attempts;
            const height = Math.round((total / maxActivity) * 100);
            return (
              <div class="activity-col" title={`${dayLabel(day.timestamp)}: ${fa(total)} فعالیت`}>
                <span
                  class="activity-bar"
                  style={{ blockSize: `${Math.max(total === 0 ? 2 : 8, height)}%` }}
                />
                <span class="activity-day">{dayLabel(day.timestamp)}</span>
                <span class="sr-only">
                  {dayLabel(day.timestamp)}: {fa(day.reviews)} مرور و {fa(day.attempts)} تمرین
                </span>
              </div>
            );
          })}
        </div>
        <div class="activity-legend">
          <span>{fa(snapshot.reviews.scheduled)} مرور زمان‌بندی‌شده</span>
          <span>{fa(snapshot.objective.correct)} پاسخ درست در تمرین</span>
        </div>
      </section>

      <section class="progress-section" aria-labelledby="skills-title">
        <div class="section-label">
          <h2 id="skills-title">عملکرد بر اساس مهارت</h2>
        </div>
        <div
          class="skills-table-wrap"
          role="region"
          aria-label="جدول عملکرد مهارت‌ها؛ برای دیدن ستون‌های بیشتر آن را افقی جابه‌جا کن"
          tabIndex={0}
        >
          <table class="skills-table">
            <caption class="sr-only">
              عملکرد بر اساس مهارت؛ پاسخ عینی، حجم نمونه و خودارزیابی جداگانه نمایش داده می‌شوند.
            </caption>
            <thead>
              <tr>
                <th scope="col">مهارت</th>
                <th scope="col">پاسخ عینی</th>
                <th scope="col">حجم نمونه</th>
                <th scope="col">خودارزیابی</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.skills.map((skill) => (
                <tr>
                  <th scope="row">{skill.title}</th>
                  <td>
                    {skill.rate === null ? (
                      <span class="muted">داده‌ای نیست</span>
                    ) : (
                      <span class="skill-rate">
                        <span>{faPercent(skill.rate)}</span>
                        <span class="skill-meter">
                          <span style={{ inlineSize: `${Math.round(skill.rate * 100)}%` }} />
                        </span>
                      </span>
                    )}
                  </td>
                  <td>{fa(skill.total)}</td>
                  <td>{skill.selfAssessed > 0 ? `${fa(skill.selfAssessed)} پاسخ` : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p class="metric-definition">
          درصد پاسخ عینی فقط از سؤال‌هایی می‌آید که پاسخ مشخص دارند. خودارزیابی پاسخ آزاد جداگانه
          نمایش داده می‌شود و با آن جمع نمی‌شود.
        </p>
      </section>

      <div class="progress-split">
        <section class="progress-section" aria-labelledby="mistakes-title">
          <div class="section-label">
            <h2 id="mistakes-title">اشتباه‌های اخیر</h2>
          </div>
          {snapshot.mistakes.length === 0 ? (
            <p class="progress-muted">در ۳۰ روز گذشته پاسخ عینی نادرستی ثبت نشده است.</p>
          ) : (
            <ul class="mistake-list">
              {snapshot.mistakes.slice(0, 5).map((mistake) => (
                <li>
                  <a href={practiceEntry(academySlug, { exercise: mistake.exerciseId })}>
                    <span>{mistake.title}</span>
                    <span class="mistake-date">{formatDateTime(mistake.timestamp)}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section class="progress-section" aria-labelledby="holdout-title">
          <div class="section-label">
            <h2 id="holdout-title">آزمون انتقال</h2>
          </div>
          <p class="holdout-copy">
            {snapshot.holdout.total === 0
              ? 'این آکادمی بانک انتقال جداگانه ندارد.'
              : holdoutSeen
                ? `این پرسش‌ها دیده شده‌اند. ${fa(snapshot.holdout.seen)} از ${fa(snapshot.holdout.total)} مورد آشکار شده است.`
                : `${fa(snapshot.holdout.total)} پرسش دیده‌نشده برای سنجش انتقال، جدا از تمرین عادی.`}
          </p>
          {holdoutSeen && snapshot.holdout.rate !== null && (
            <p class="holdout-result">
              {faPercent(snapshot.holdout.rate)} درست در نمونهٔ {fa(snapshot.holdout.answered)}{' '}
              پرسشی.
            </p>
          )}
          {snapshot.holdout.total > 0 && snapshot.holdout.seen < snapshot.holdout.total && (
            <a
              class="btn btn-secondary btn-sm"
              href={practiceEntry(academySlug, { assessment: true })}
            >
              شروع آزمون
              <Icon name="arrow-left" size={14} />
            </a>
          )}
          {holdoutSeen && (
            <p class="metric-definition">
              پس از دیدن بازخورد، این پرسش‌ها دیگر «دیده‌نشده» نیستند. سنجش دوباره به نسخهٔ تازه‌ای
              از محتوا نیاز دارد.
            </p>
          )}
        </section>
      </div>

      <div class="progress-split">
        <section class="progress-section" aria-labelledby="bookmarks-title">
          <div class="section-label">
            <h2 id="bookmarks-title">نشانک‌ها</h2>
            <span class="section-count">{fa(bookmarks.length)} مورد</span>
          </div>
          {bookmarks.length === 0 ? (
            <p class="progress-muted">هنوز چیزی را نشانک نکرده‌ای.</p>
          ) : (
            <ul class="bookmark-list">
              {bookmarks.slice(0, 6).map((bookmark) => (
                <li>
                  <a href={withBase(storedContentPath(bookmark.academyId, bookmark.url))}>
                    <span>{bookmark.title}</span>
                    <span>{formatDateShort(bookmark.createdAt)}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section class="progress-section" aria-labelledby="notes-title">
          <div class="section-label">
            <h2 id="notes-title">یادداشت‌ها</h2>
            <span class="section-count">{fa(notes.length)} مورد</span>
          </div>
          {reflectionComposer}
          {notes.length === 0 ? (
            <p class="progress-muted">
              هنوز یادداشت یا بازنگری‌ای ذخیره نکرده‌ای. در صفحهٔ هر مفهوم می‌توانی یادداشت بنویسی یا
              از همین‌جا بازنگری ثبت کنی.
            </p>
          ) : (
            <ul class="note-list">
              {notes.slice(0, 6).map((note) => (
                <li>
                  <div class="note-copy">
                    <p>{note.text}</p>
                    <span>{formatDateTime(note.updatedAt)}</span>
                    {note.kind === 'reflection' && <span class="note-kind">بازنگری</span>}
                  </div>
                  <button
                    type="button"
                    class="icon-btn note-delete"
                    aria-label="حذف یادداشت"
                    onClick={() => removeNote(note.noteId)}
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <p class="progress-note">
        این صفحه یک نمرهٔ ترکیبی از «تسلط» نمی‌سازد. دفعات مرور، دقت پاسخ عینی و خودارزیابی سه سنجهٔ
        متفاوت‌اند؛ هر کدام با حجم نمونه و بازهٔ زمانی خودش معنا دارد. داده فقط روی همین دستگاه است.
      </p>
    </div>
  );
}
