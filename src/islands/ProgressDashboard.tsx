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
  getNoteForContent,
  getNotes,
  getReviewEvents,
  getReviewStates,
  saveNote
} from '../engine/storage/repository';
import type { BookmarkRecord, NoteRecord } from '../engine/storage/db';
import { storageErrorMessage } from '../engine/storage/db';
import { writeStudyMirror } from '../engine/storage/mirror';
import { Icon } from '../components/ui/Icon';
import { fa, faPercent, formatDateShort, formatDateTime } from '../lib/format';
import { academyUrl, withBase } from '../lib/url';
import { practiceEntry, wantsReflection } from '../lib/content-url';
import { bookmarkHref, contentDestination } from '../lib/destinations';

type ProgressData = {
  cards: Array<{ id: string; conceptIds: string[] }>;
  concepts: Array<{ id: string; title: string; slug: string }>;
  skills: ProgressSkill[];
  exercises: ProgressExercise[];
  scenarios: ProgressExercise[];
  holdout: ProgressExercise[];
  links: Record<string, string>;
};

interface Props {
  academyId: string;
  academySlug: string;
  journalEnabled: boolean;
}

const PAGE_SIZE = 6;

const dayLabel = (timestamp: number) =>
  new Intl.DateTimeFormat('fa-IR', { day: 'numeric' }).format(timestamp);

export default function ProgressDashboard({ academyId, academySlug, journalEnabled }: Props) {
  const [data, setData] = useState<ProgressData | null>(null);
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
  const [noteError, setNoteError] = useState('');
  const [noteBusy, setNoteBusy] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [bookmarkLimit, setBookmarkLimit] = useState(PAGE_SIZE);
  const [noteLimit, setNoteLimit] = useState(PAGE_SIZE);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    Promise.all([
      fetch(withBase(`data/${academySlug}/progress.json`)).then((response) => {
        if (!response.ok) throw new Error('progress');
        return response.json() as Promise<ProgressData>;
      }),
      getReviewStates(academyId),
      getReviewEvents(academyId),
      getAttempts(academyId),
      getBookmarks(academyId),
      getNotes(academyId)
    ])
      .then(([progress, stateRows, eventRows, attemptRows, bookmarkRows, noteRows]) => {
        if (cancelled) return;
        setData(progress);
        setStates(stateRows);
        setEvents(eventRows);
        setAttempts(attemptRows);
        setBookmarks(bookmarkRows);
        setNotes(noteRows);
        setLoading(false);
      })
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
    if (!data) return null;
    const exercises = [...data.exercises, ...(data.scenarios ?? []), ...data.holdout];
    return computeProgress({
      now,
      windowDays: 30,
      events,
      attempts,
      states,
      cards: data.cards as ProgressCard[],
      exercises,
      skills: data.skills,
      conceptsTotal: data.concepts.length,
      holdoutExerciseIds: data.holdout.map((exercise) => exercise.id)
    });
  }, [attempts, data, events, now, states]);

  async function removeNote(noteId: string) {
    if (noteBusy) return;
    const note = notes.find((item) => item.noteId === noteId);
    setNoteBusy(noteId);
    setNoteError('');
    try {
      await deleteNote(noteId);
      setNotes((current) => current.filter((item) => item.noteId !== noteId));
      if (note?.contentId) {
        // Reconcile the non-authoritative mirror from IndexedDB instead of
        // assuming the deleted note was the last one for this concept.
        const remaining = await getNoteForContent(academyId, note.contentId);
        writeStudyMirror(academyId, note.contentId, { hasNote: Boolean(remaining) });
      }
      if (editingNoteId === noteId) {
        setEditingNoteId(null);
        setEditText('');
      }
    } catch (cause) {
      setNoteError(storageErrorMessage(cause));
    } finally {
      setNoteBusy(null);
    }
  }

  function startEditing(note: NoteRecord) {
    setNoteError('');
    setEditingNoteId(note.noteId);
    setEditText(note.text);
  }

  async function saveEdit(note: NoteRecord) {
    const text = editText.trim();
    if (!text) {
      setNoteError('یادداشت خالی را نمی‌شود ذخیره کرد.');
      return;
    }
    setNoteBusy(note.noteId);
    setNoteError('');
    try {
      const updated = await saveNote({
        noteId: note.noteId,
        academyId,
        contentId: note.contentId,
        kind: note.kind,
        text
      });
      setNotes((current) => [updated, ...current.filter((item) => item.noteId !== updated.noteId)]);
      if (note.contentId) writeStudyMirror(academyId, note.contentId, { hasNote: true });
      setEditingNoteId(null);
      setEditText('');
    } catch (cause) {
      setNoteError(storageErrorMessage(cause));
    } finally {
      setNoteBusy(null);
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

  if (error || !snapshot || !data) {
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
  const destinations = {
    exercises: data.exercises,
    scenarios: data.scenarios ?? []
  };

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
              {snapshot.mistakes.slice(0, 5).map((mistake) => {
                const destination = contentDestination(
                  academySlug,
                  mistake.exerciseId,
                  destinations
                );
                return (
                  <li>
                    {destination.kind === 'archived' ? (
                      <div class="mistake-archived">
                        <span>{mistake.title}</span>
                        <span class="badge">{destination.label}</span>
                      </div>
                    ) : (
                      <a href={destination.href}>
                        <span>{mistake.title}</span>
                        <span class="mistake-date">{formatDateTime(mistake.timestamp)}</span>
                      </a>
                    )}
                  </li>
                );
              })}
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
                ? `این پرسش‌ها دیده شده‌اند. ${fa(snapshot.holdout.seen)} از ${fa(snapshot.holdout.total)} مورد از بانک فعلی آشکار شده است.`
                : `${fa(snapshot.holdout.total)} پرسش دیده‌نشده برای سنجش انتقال، جدا از تمرین عادی.`}
          </p>
          {holdoutSeen && snapshot.holdout.rate !== null && (
            <p class="holdout-result">
              {faPercent(snapshot.holdout.rate)} درست در نمونهٔ {fa(snapshot.holdout.answered)} پرسشی
              (نخستین نتیجهٔ هر آیتم).
            </p>
          )}
          {snapshot.holdout.rubric.rated > 0 && (
            <p class="metric-definition">
              خودارزیابی پاسخ آزاد: میانگین{' '}
              {new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 }).format(
                snapshot.holdout.rubric.average ?? 0
              )}{' '}
              از ۴ در {fa(snapshot.holdout.rubric.rated)} آیتم. این عدد از دقت عینی جدا است.
            </p>
          )}
          {(snapshot.holdout.retries > 0 || snapshot.holdout.retired.seen > 0) && (
            <p class="metric-definition">
              {snapshot.holdout.retries > 0 &&
                `${fa(snapshot.holdout.retries)} تلاش تکراری روی بانک فعلی ثبت شده و در دقت فعلی شمرده نمی‌شود. `}
              {snapshot.holdout.retired.seen > 0 &&
                `${fa(snapshot.holdout.retired.seen)} آیتم از بانک بازنشسته هم در تاریخچه هست؛ جدا از مخرج فعلی.`}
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
              پس از دیدن بازخورد، این پرسش‌ها دیگر «دیده‌نشده» نیستند. سنجش دوباره فقط با نسخهٔ
              تازه‌ای از محتوا ممکن است.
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
            <>
              <ul class="bookmark-list">
                {bookmarks.slice(0, bookmarkLimit).map((bookmark) => {
                  const href = bookmarkHref(data.links, bookmark.contentId);
                  return (
                    <li>
                      {href ? (
                        <a href={withBase(href)}>
                          <span>{bookmark.title}</span>
                          <span>{formatDateShort(bookmark.createdAt)}</span>
                        </a>
                      ) : (
                        <div class="bookmark-archived">
                          <span>{bookmark.title}</span>
                          <span class="badge">از محتوای فعلی حذف شده</span>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              {bookmarks.length > bookmarkLimit && (
                <button
                  type="button"
                  class="btn btn-ghost btn-sm"
                  onClick={() => setBookmarkLimit((value) => value + PAGE_SIZE)}
                >
                  نمایش {fa(Math.min(PAGE_SIZE, bookmarks.length - bookmarkLimit))} نشانک دیگر
                </button>
              )}
            </>
          )}
        </section>

        <section class="progress-section" aria-labelledby="notes-title">
          <div class="section-label">
            <h2 id="notes-title">یادداشت‌ها</h2>
            <span class="section-count">{fa(notes.length)} مورد</span>
          </div>
          {reflectionComposer}
          {noteError && (
            <p class="form-error" role="alert">
              {noteError}
            </p>
          )}
          {notes.length === 0 ? (
            <p class="progress-muted">
              هنوز یادداشت یا بازنگری‌ای ذخیره نکرده‌ای. در صفحهٔ هر مفهوم می‌توانی یادداشت بنویسی یا
              از همین‌جا بازنگری ثبت کنی.
            </p>
          ) : (
            <>
              <ul class="note-list">
                {notes.slice(0, noteLimit).map((note) => (
                  <li>
                    {editingNoteId === note.noteId ? (
                      <div class="note-edit">
                        <label class="sr-only" for={`note-edit-${note.noteId}`}>
                          ویرایش یادداشت
                        </label>
                        <textarea
                          id={`note-edit-${note.noteId}`}
                          class="textarea"
                          maxLength={12000}
                          value={editText}
                          onInput={(event) =>
                            setEditText((event.target as HTMLTextAreaElement).value)
                          }
                        />
                        <div class="note-edit-actions">
                          <button
                            type="button"
                            class="btn btn-primary btn-sm"
                            disabled={noteBusy === note.noteId}
                            onClick={() => void saveEdit(note)}
                          >
                            {noteBusy === note.noteId ? 'در حال ذخیره…' : 'ذخیره'}
                          </button>
                          <button
                            type="button"
                            class="btn btn-ghost btn-sm"
                            onClick={() => {
                              setEditingNoteId(null);
                              setEditText('');
                            }}
                          >
                            انصراف
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div class="note-copy">
                        <p>{note.text}</p>
                        <span>{formatDateTime(note.updatedAt)}</span>
                        {note.kind === 'reflection' && <span class="note-kind">بازنگری</span>}
                      </div>
                    )}
                    {editingNoteId !== note.noteId && (
                      <div class="note-actions">
                        <button
                          type="button"
                          class="icon-btn"
                          aria-label="ویرایش یادداشت"
                          disabled={noteBusy !== null}
                          onClick={() => startEditing(note)}
                        >
                          <Icon name="pen" size={15} />
                        </button>
                        <button
                          type="button"
                          class="icon-btn note-delete"
                          aria-label="حذف یادداشت"
                          disabled={noteBusy !== null}
                          onClick={() => void removeNote(note.noteId)}
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {notes.length > noteLimit && (
                <button
                  type="button"
                  class="btn btn-ghost btn-sm"
                  onClick={() => setNoteLimit((value) => value + PAGE_SIZE)}
                >
                  نمایش {fa(Math.min(PAGE_SIZE, notes.length - noteLimit))} یادداشت دیگر
                </button>
              )}
            </>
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
