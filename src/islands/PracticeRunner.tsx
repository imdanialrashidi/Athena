import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type {
  ComparisonExercise,
  Exercise,
  FreeResponseExercise,
  MultiStepExercise,
  MultipleChoiceExercise,
  ReflectionExercise,
  ScenarioExercise,
  SingleChoiceExercise,
  WorkedExampleExercise
} from '../schemas/content';
import type { ExerciseMode, Attempt, SessionRecord } from '../engine/learning/types';
import { createSession, sessionStage } from '../engine/learning/session';
import {
  commitAttempt,
  deleteDraft,
  draftId,
  getActiveSession,
  getAttempts,
  getAttemptsBySession,
  getDraft,
  reconcileStoredSession,
  saveDraft,
  setAttemptSelfRating,
  startSession
} from '../engine/storage/repository';
import { storageErrorMessage } from '../engine/storage/db';
import { Icon } from '../components/ui/Icon';
import { exerciseTypeLabels } from '../lib/labels';
import {
  gradeComparison,
  gradeMultiStep,
  gradeMultipleChoice,
  gradeSingleChoice,
  gradeWorkedExample,
  shuffleOptions
} from '../engine/exercises/grade';
import { fa } from '../lib/format';
import { attemptKey, needsSelfRating, planPractice } from '../engine/practice/session';
import { academyUrl, withBase } from '../lib/url';
import { parsePracticeEntry } from '../lib/content-url';
import { shortcutsAllowed } from '../lib/keyboard';
import { draftRevision, mergeFeedback, saveBeforeReveal } from '../engine/practice/draft';

type Skill = { id: string; title: string };
type ConceptMeta = { id: string; title: string };
type Dataset = {
  exercises: Exercise[];
  skills: Skill[];
  concepts: ConceptMeta[];
};

type AttemptPayload = { response: string[]; correct: boolean | null };
type AttemptResult = {
  ok: boolean;
  error?: string;
  attemptId?: string;
  duplicate?: boolean;
  canonicalResponse?: string[];
};

interface ViewProps<T extends Exercise> {
  exercise: T;
  onAttempt: (payload: AttemptPayload) => Promise<AttemptResult>;
  onSelfRating: (attemptId: string, rating: number) => Promise<{ ok: boolean; error?: string }>;
  onContinue: () => void;
  continueLabel: string;
  resume?: Attempt | null;
}

interface PracticeProps {
  academyId: string;
  academySlug: string;
}

const SELF_LABELS = ['دور از معیار', 'ناقص', 'نزدیک', 'هم‌خوان'] as const;

export default function PracticeRunner({ academyId, academySlug }: PracticeProps) {
  const [phase, setPhase] = useState<'idle' | 'loading' | 'ready' | 'summary' | 'fatal'>('idle');
  const [session, setSession] = useState<SessionRecord | null>(null);
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [resumeAttempt, setResumeAttempt] = useState<Attempt | null>(null);
  const [mode, setMode] = useState<ExerciseMode>('practice');
  const [error, setError] = useState('');
  const [errorKind, setErrorKind] = useState<'content' | 'network' | 'storage'>('storage');
  const [resumed, setResumed] = useState(false);
  const [viewKey, setViewKey] = useState(0);
  const runId = useRef(
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
  const assessment = useRef(false);

  useEffect(() => {
    const entry = parsePracticeEntry(window.location.search);
    const isAssessment = entry.assessment === true;
    assessment.current = isAssessment;
    const start =
      isAssessment ||
      entry.exercise !== undefined ||
      entry.mode === 'mixed' ||
      entry.focus !== undefined ||
      entry.resume === true;
    if (!start) {
      setPhase('idle');
      return;
    }

    let cancelled = false;
    setPhase('loading');
    setError('');

    async function boot() {
      const endpoint = isAssessment ? 'holdout' : 'practice';
      const response = await fetch(withBase(`data/${academySlug}/${endpoint}.json`));
      if (!response.ok) {
        throw new Error(
          'دادهٔ تمرین در دسترس نیست. اگر آفلاین هستی، آکادمی را از تنظیمات دانلود کن.'
        );
      }
      const raw = await response.json();
      const loaded: Dataset = isAssessment
        ? { exercises: raw.holdout, skills: raw.skills, concepts: raw.concepts }
        : { exercises: raw.exercises, skills: raw.skills, concepts: raw.concepts };
      if (cancelled) return;

      const kind = isAssessment ? 'assessment' : 'practice';
      const explicitSelection = Boolean(entry.exercise || entry.focus);
      const active = await getActiveSession(academyId, kind);
      let next: SessionRecord | undefined = active;

      if (next) {
        const activeStage = sessionStage(next, await getAttemptsBySession(next.sessionId));
        // An explicit link starts a fresh run only when the active session is a
        // different selection. Reloading the same exercise (or a focus run)
        // resumes the stored queue, so persisted step drafts stay attached to
        // their session. A pending self-rating is never discarded.
        const currentItem = next.queue[next.cursor];
        const matchesExercise =
          entry.exercise !== undefined &&
          currentItem?.kind === 'exercise' &&
          currentItem.exerciseId === entry.exercise;
        const matchesFocus = entry.focus !== undefined && next.focusConceptId === entry.focus;
        const awaitingRating = activeStage.phase === 'awaitingRating';
        if (explicitSelection && !awaitingRating && !matchesExercise && !matchesFocus) {
          next = undefined;
        } else {
          const validExerciseIds = new Set(loaded.exercises.map((exercise) => exercise.id));
          const reconciled = await reconcileStoredSession(
            next.sessionId,
            (item) => item.kind === 'exercise' && validExerciseIds.has(item.exerciseId)
          );
          if (reconciled) next = reconciled;
        }
      }

      if (!next) {
        let assessedExerciseIds: string[] = [];
        if (isAssessment) {
          const attemptRows = await getAttempts(academyId);
          assessedExerciseIds = [
            ...new Set(
              attemptRows
                .filter((attempt) => attempt.mode === 'assessment')
                .map((attempt) => attempt.exerciseId)
            )
          ];
        }
        const selected = planPractice(loaded.exercises, {
          exerciseId: entry.exercise,
          focusConceptId: entry.focus,
          assessment: isAssessment,
          assessedExerciseIds
        });
        if (selected.length === 0) {
          throw new Error(
            isAssessment
              ? 'همهٔ پرسش‌های انتقال این بانک دیده شده‌اند. برای سنجش تازه، نسخهٔ تازه‌ای از محتوا لازم است.'
              : 'برای این انتخاب تمرینی پیدا نشد. فیلتر دیگری را امتحان کن.'
          );
        }
        next = createSession({
          academyId,
          kind,
          mode: 'mixed',
          queue: selected.map((item) => ({ kind: 'exercise' as const, exerciseId: item.id })),
          focusConceptId: entry.focus
        });
        await startSession(next);
      } else {
        setResumed(true);
      }

      if (cancelled) return;
      setDataset(loaded);
      setMode(isAssessment ? 'assessment' : 'practice');
      setSession(next);

      const attempts = await getAttemptsBySession(next.sessionId);
      if (cancelled) return;
      const stage = sessionStage(next, attempts);
      if (stage.phase === 'summary') {
        setResumeAttempt(null);
        setExercise(null);
        setPhase('summary');
      } else if (stage.phase === 'awaitingRating') {
        const pendingItem = stage.item;
        const pendingExercise =
          pendingItem.kind === 'exercise'
            ? loaded.exercises.find((item) => item.id === pendingItem.exerciseId)
            : undefined;
        setResumeAttempt(stage.attempt);
        setExercise(pendingExercise ?? null);
        setPhase(pendingExercise ? 'ready' : 'summary');
      } else {
        const firstId = stage.item.kind === 'exercise' ? stage.item.exerciseId : undefined;
        setResumeAttempt(null);
        setExercise(loaded.exercises.find((item) => item.id === firstId) ?? null);
        setPhase('ready');
      }
    }

    boot().catch((cause) => {
      if (cancelled) return;
      const message = cause instanceof Error ? cause.message : '';
      if (message.includes('دادهٔ تمرین') || message.includes('دریافت نشد')) {
        setErrorKind('network');
        setError(message);
      } else if (
        message.includes('تمرینی پیدا نشد') ||
        message.includes('پرسش‌های انتقال') ||
        message.includes('دیده شده')
      ) {
        setErrorKind('content');
        setError(message);
      } else {
        setErrorKind('storage');
        setError(storageErrorMessage(cause));
      }
      setPhase('fatal');
    });

    return () => {
      cancelled = true;
    };
  }, [academyId, academySlug]);

  useEffect(() => {
    if (phase !== 'ready') return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      const target = event.target as HTMLElement | null;
      const editable = Boolean(
        target?.closest?.('input, textarea, select, [contenteditable="true"]')
      );
      const dialogOpen = Boolean(document.querySelector('dialog[open]'));
      // An Escape while writing is never destructive; the draft is persisted
      // and the page stays.
      if (!shortcutsAllowed(event, { dialogOpen, editable })) return;
      window.location.assign(academyUrl(academySlug, 'practice'));
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [academySlug, phase]);

  const skillTitles = useMemo(() => {
    if (!dataset || !exercise) return [];
    return exercise.skillIds
      .map((id) => dataset.skills.find((skill) => skill.id === id)?.title)
      .filter((title): title is string => Boolean(title));
  }, [dataset, exercise]);

  async function submitAttempt(payload: AttemptPayload): Promise<AttemptResult> {
    if (!session || !exercise) return { ok: false, error: 'جلسه در دسترس نیست.' };
    try {
      const attemptMode = assessment.current ? 'assessment' : 'practice';
      // The logical slot, not a per-tab run, owns the attempt id: two tabs at
      // the same cursor produce one attempt and a second submission is a
      // duplicate that returns the canonical answer.
      const owner = session ? `${session.sessionId}:${session.cursor}` : runId.current;
      const attemptId = attemptKey(attemptMode, owner, exercise.id);
      const result = await commitAttempt({
        attemptId,
        academyId,
        exerciseId: exercise.id,
        mode: attemptMode,
        sessionId: session.sessionId,
        response: payload.response,
        correct: payload.correct,
        expectedCursor: session.cursor,
        expectedKind: assessment.current ? 'assessment' : 'practice',
        finalize: needsSelfRating(exercise) ? 'awaitRating' : 'advance'
      });
      if (result.status === 'committed') {
        if (result.session) setSession(result.session);
        return { ok: true, attemptId };
      }
      if (result.status === 'duplicate') {
        return {
          ok: true,
          attemptId: result.attempt.attemptId,
          duplicate: true,
          canonicalResponse: result.attempt.response
        };
      }
      if (result.status === 'missing-session') {
        setError('جلسهٔ ذخیره‌شده پیدا نشد؛ پاسخ جدیدی ثبت نشد.');
        return { ok: false, error: 'جلسهٔ ذخیره‌شده پیدا نشد.' };
      }
      if (result.reason === 'slot') {
        setError('این تمرین دیگر جایگاه فعلی جلسه نیست. صفحه را دوباره بارگذاری کن.');
        return { ok: false, error: 'این تمرین دیگر جایگاه فعلی جلسه نیست.' };
      }
      if (result.reason === 'kind') {
        setError('این جلسه از نوع دیگری است و پاسخ در آن ثبت نشد.');
        return { ok: false, error: 'این جلسه از نوع دیگری است.' };
      }
      setError('جلسه در جای دیگری تغییر کرده است. صفحه را دوباره بارگذاری کن.');
      return { ok: false, error: 'جلسه در جای دیگری تغییر کرده است.' };
    } catch (cause) {
      const message = storageErrorMessage(cause);
      setError(message);
      return { ok: false, error: message };
    }
  }

  async function submitSelfRating(
    attemptId: string,
    rating: number
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const result = await setAttemptSelfRating(attemptId, rating);
      if (result.session) setSession(result.session);
      if (!result.ok) return { ok: false, error: result.error };
      return { ok: true };
    } catch (cause) {
      return { ok: false, error: storageErrorMessage(cause) };
    }
  }

  useEffect(() => {
    if (viewKey === 0) return;
    const prompt = document.querySelector<HTMLElement>('.exercise-prompt');
    prompt?.focus();
  }, [viewKey]);

  function advance() {
    if (!session) return;
    if (session.status === 'complete' || session.cursor >= session.queue.length) {
      setResumeAttempt(null);
      setPhase('summary');
      return;
    }
    const nextItem = session.queue[session.cursor];
    const nextExercise =
      nextItem?.kind === 'exercise' && dataset
        ? dataset.exercises.find((item) => item.id === nextItem.exerciseId)
        : undefined;
    if (!nextExercise) {
      setResumeAttempt(null);
      setPhase('summary');
      return;
    }
    setExercise(nextExercise);
    setResumeAttempt(null);
    setViewKey((value) => value + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (phase === 'idle') return null;

  if (phase === 'loading') {
    return (
      <div class="practice-runner practice-loading" aria-busy="true">
        <span class="spinner" aria-hidden="true"></span>
        <p>در حال آماده‌سازی تمرین…</p>
      </div>
    );
  }

  if (phase === 'fatal') {
    const title =
      errorKind === 'content'
        ? 'این تمرین در این نسخه در دسترس نیست.'
        : errorKind === 'network'
          ? 'دادهٔ تمرین دریافت نشد.'
          : 'تمرین شروع نشد.';
    const lead =
      errorKind === 'content'
        ? error || 'ممکن است این تمرین حذف یا جایگزین شده باشد. یک تمرین تازه انتخاب کن.'
        : errorKind === 'network'
          ? 'اتصال را بررسی کن، یا آکادمی را از تنظیمات برای مطالعهٔ آفلاین دانلود کن.'
          : error;
    return (
      <div class="practice-runner">
        <div class="empty-state">
          <span class="empty-icon">
            <Icon name="alert" size={18} />
          </span>
          <h2>{title}</h2>
          <p>{lead}</p>
          <div class="practice-actions">
            {errorKind === 'network' ? (
              <a class="btn btn-secondary btn-sm" href={academyUrl(academySlug, 'settings')}>
                تنظیمات آفلاین
              </a>
            ) : (
              <a class="btn btn-secondary btn-sm" href={academyUrl(academySlug, 'practice')}>
                فهرست تمرین‌ها
              </a>
            )}
            <button
              type="button"
              class="btn btn-ghost btn-sm"
              onClick={() => {
                setPhase('idle');
                window.location.reload();
              }}
            >
              تلاش دوباره
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'summary' && session) {
    const correct = session.counts.correct;
    const incorrect = session.counts.incorrect;
    const self = session.counts.selfAssessed;
    const objectiveTotal = correct + incorrect;
    const rate = objectiveTotal > 0 ? Math.round((correct / objectiveTotal) * 100) : null;
    return (
      <div class="practice-runner practice-summary">
        <p class="eyebrow">{mode === 'assessment' ? 'پایان آزمون انتقال' : 'پایان تمرین'}</p>
        <h2>{mode === 'assessment' ? 'این پرسش‌ها دیگر تازه نیستند.' : 'جلسهٔ تمرین کامل شد.'}</h2>
        {mode === 'assessment' ? (
          <>
            <p class="lede">
              {rate === null
                ? 'پاسخ‌ها ثبت شدند.'
                : `${fa(correct)} پاسخ درست از ${fa(objectiveTotal)} پرسش عینی؛ این یک نمونهٔ کوچک است، نه حکم کلی دربارهٔ تسلط.`}
            </p>
            <p class="practice-note">
              بازخورد پرسش‌ها دیده شد و این موارد از بانک «دیده‌نشده» خارج شدند. برای سنجش دوباره،
              باید نسخهٔ تازه‌ای از آزمون در به‌روزرسانی محتوا منتشر شود.
            </p>
          </>
        ) : (
          <p class="lede">
            {objectiveTotal > 0
              ? `${fa(correct)} پاسخ عینی درست از ${fa(objectiveTotal)}؛ ${fa(self)} پاسخ نیز خودارزیابی شدند.`
              : `${fa(self)} پاسخ خودارزیابی شد.`}
          </p>
        )}
        <div class="practice-summary-stats">
          <div>
            <strong>{fa(correct)}</strong>
            <span>درست عینی</span>
          </div>
          <div>
            <strong>{fa(incorrect)}</strong>
            <span>نیازمند بازبینی</span>
          </div>
          <div>
            <strong>{fa(self)}</strong>
            <span>خودارزیابی</span>
          </div>
        </div>
        <div class="practice-actions">
          <a class="btn btn-primary" href={academyUrl(academySlug, 'progress')}>
            دیدن پیشرفت
          </a>
          <a class="btn btn-secondary" href={academyUrl(academySlug, 'practice')}>
            تمرین دیگر
          </a>
          <a class="btn btn-ghost" href={academyUrl(academySlug)}>
            بازگشت به امروز
          </a>
        </div>
      </div>
    );
  }

  if (!session || !exercise || !dataset) {
    return (
      <div class="practice-runner">
        <div class="empty-state">
          <h2>تمرینی برای نمایش نیست.</h2>
          <p>از صفحهٔ تمرین یک تمرین یا جلسهٔ آمیخته انتخاب کن.</p>
          <a class="btn btn-secondary btn-sm" href={academyUrl(academySlug, 'practice')}>
            بازگشت
          </a>
        </div>
      </div>
    );
  }

  const nextIsSummary = session.status === 'complete' || session.cursor >= session.queue.length;
  const continueLabel =
    mode === 'assessment' ? 'پرسش بعدی' : nextIsSummary ? 'دیدن خلاصه' : 'تمرین بعدی';

  return (
    <div class="practice-runner">
      <header class="practice-top">
        <a class="practice-exit" href={academyUrl(academySlug, 'practice')}>
          <Icon name="arrow-right" size={16} />
          خروج
        </a>
        <span class="practice-mode">{mode === 'assessment' ? 'آزمون انتقال' : 'تمرین'}</span>
        <div class="practice-progress">
          <span>
            {fa(session.cursor)} از {fa(session.queue.length)} انجام‌شده
          </span>
          <div
            class="progress-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={session.queue.length}
            aria-valuenow={session.cursor}
            aria-label="پیشرفت تمرین"
          >
            <div
              class="progress-fill"
              style={{
                inlineSize: `${Math.round((session.cursor / session.queue.length) * 100)}%`
              }}
            />
          </div>
        </div>
        <span class="practice-kbd">
          <span class="kbd">Esc</span> خروج
        </span>
      </header>

      {resumed && (
        <p class="practice-resumed">
          <Icon name="info" size={15} />
          جلسهٔ نیمه‌تمام از همین‌جا ادامه یافت.
        </p>
      )}

      {mode === 'assessment' && (
        <p class="practice-note assessment-note">
          این پرسش‌ها برای سنجش انتقال کنار گذاشته شده‌اند. پس از دیدن بازخورد، دیگر «دیده‌نشده»
          نیستند.
        </p>
      )}

      <div class="exercise-meta">
        <span class="badge badge-accent">{exerciseTypeLabels[exercise.type]}</span>
        {skillTitles.length > 0 && <span class="exercise-skills">{skillTitles.join(' · ')}</span>}
      </div>

      <div class="exercise-shell" key={viewKey}>
        {exercise.type === 'single-choice' && (
          <SingleChoiceView
            exercise={exercise}
            onAttempt={submitAttempt}
            onSelfRating={submitSelfRating}
            onContinue={advance}
            continueLabel={continueLabel}
          />
        )}
        {exercise.type === 'multiple-choice' && (
          <MultipleChoiceView
            exercise={exercise}
            onAttempt={submitAttempt}
            onSelfRating={submitSelfRating}
            onContinue={advance}
            continueLabel={continueLabel}
          />
        )}
        {exercise.type === 'comparison' && (
          <ComparisonView
            exercise={exercise}
            onAttempt={submitAttempt}
            onSelfRating={submitSelfRating}
            onContinue={advance}
            continueLabel={continueLabel}
          />
        )}
        {exercise.type === 'worked-example' && (
          <WorkedExampleView
            exercise={exercise}
            onAttempt={submitAttempt}
            onSelfRating={submitSelfRating}
            onContinue={advance}
            continueLabel={continueLabel}
          />
        )}
        {exercise.type === 'free-response' && (
          <FreeResponseView
            exercise={exercise}
            onAttempt={submitAttempt}
            onSelfRating={submitSelfRating}
            onContinue={advance}
            continueLabel={continueLabel}
            resume={resumeAttempt}
          />
        )}
        {exercise.type === 'scenario' && (
          <ScenarioView
            exercise={exercise}
            onAttempt={submitAttempt}
            onSelfRating={submitSelfRating}
            onContinue={advance}
            continueLabel={continueLabel}
            resume={resumeAttempt}
          />
        )}
        {exercise.type === 'multi-step-scenario' && (
          <MultiStepView
            exercise={exercise}
            onAttempt={submitAttempt}
            onSelfRating={submitSelfRating}
            onContinue={advance}
            continueLabel={continueLabel}
            academyId={academyId}
            draftOwner={session.sessionId}
            draftSessionId={session.sessionId}
          />
        )}
        {exercise.type === 'reflection' && (
          <ReflectionView
            exercise={exercise}
            onAttempt={submitAttempt}
            onSelfRating={submitSelfRating}
            onContinue={advance}
            continueLabel={continueLabel}
          />
        )}
      </div>

      {error && (
        <div class="practice-error" role="alert">
          <p>{error}</p>
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            onClick={() => window.location.reload()}
          >
            بارگذاری دوباره
          </button>
        </div>
      )}
    </div>
  );
}

function useFeedbackFocus(active: boolean) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (active) ref.current?.focus();
  }, [active]);
  return ref;
}

function ExercisePrompt({ children }: { children: ComponentChildren }) {
  return (
    <h2 class="exercise-prompt" tabIndex={-1}>
      {children}
    </h2>
  );
}

function submitButtonLabel(pending: boolean): string {
  return pending ? 'در حال ثبت…' : 'ثبت پاسخ';
}

function Feedback({
  tone,
  heading,
  explanation,
  children
}: {
  tone: 'correct' | 'revise';
  heading: string;
  explanation?: string;
  children?: ComponentChildren;
}) {
  return (
    <div class={`exercise-feedback ${tone}`} tabIndex={-1}>
      <div class="feedback-head">
        <span class="feedback-icon">
          <Icon name={tone === 'correct' ? 'check-circle' : 'alert'} size={18} />
        </span>
        <strong>{heading}</strong>
      </div>
      {explanation && <p class="feedback-explanation">{explanation}</p>}
      {children}
    </div>
  );
}

function SingleChoiceView({
  exercise,
  onAttempt,
  onContinue,
  continueLabel
}: ViewProps<SingleChoiceExercise>) {
  const [selected, setSelected] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [correct, setCorrect] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const feedbackRef = useFeedbackFocus(submitted);
  const options = useMemo(() => shuffleOptions(exercise.options), [exercise.options]);

  async function submit() {
    if (!selected || pending) return;
    setPending(true);
    setError('');
    const isCorrect = gradeSingleChoice(exercise, [selected]);
    const result = await onAttempt({
      response: [selected],
      correct: isCorrect
    });
    setPending(false);
    if (result.ok) {
      setCorrect(isCorrect);
      setSubmitted(true);
    } else {
      setError(result.error ?? 'ثبت پاسخ انجام نشد.');
    }
  }

  return (
    <>
      <ExercisePrompt>{exercise.prompt}</ExercisePrompt>
      <fieldset class="exercise-options" disabled={submitted || pending}>
        <legend class="sr-only">یک گزینه را انتخاب کن</legend>
        {options.map((option) => {
          const isCorrect = option.id === exercise.correctOptionId;
          const state = submitted
            ? isCorrect
              ? 'correct'
              : selected === option.id
                ? 'wrong'
                : undefined
            : undefined;
          return (
            <label class="choice" data-state={state}>
              <input
                type="radio"
                name={`option-${exercise.id}`}
                value={option.id}
                checked={selected === option.id}
                onChange={() => setSelected(option.id)}
              />
              <span class="choice-mark">
                <Icon name="check" size={13} />
              </span>
              <span class="choice-body">
                <span class="choice-title">{option.text}</span>
                {submitted && exercise.optionFeedback?.[option.id] && (
                  <span class="choice-note">{exercise.optionFeedback[option.id]}</span>
                )}
              </span>
            </label>
          );
        })}
      </fieldset>
      {!submitted ? (
        <div class="exercise-actions">
          <button
            type="button"
            class="btn btn-primary"
            disabled={!selected || pending}
            onClick={submit}
          >
            {submitButtonLabel(pending)}
          </button>
          {error && (
            <span class="form-error" role="alert">
              {error}
            </span>
          )}
        </div>
      ) : (
        <>
          <div ref={feedbackRef} aria-live="polite">
            <Feedback
              tone={correct ? 'correct' : 'revise'}
              heading={correct ? 'پاسخ درست است.' : 'این پاسخ درست نبود.'}
              explanation={exercise.explanation}
            >
              {exercise.optionFeedback?.[exercise.correctOptionId] && (
                <p class="feedback-detail">{exercise.optionFeedback[exercise.correctOptionId]}</p>
              )}
            </Feedback>
          </div>
          <div class="exercise-continue">
            <button type="button" class="btn btn-primary" onClick={onContinue}>
              {continueLabel}
              <Icon name="arrow-left" size={16} />
            </button>
          </div>
        </>
      )}
    </>
  );
}

function MultipleChoiceView({
  exercise,
  onAttempt,
  onContinue,
  continueLabel
}: ViewProps<MultipleChoiceExercise>) {
  const [selected, setSelected] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [correct, setCorrect] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const feedbackRef = useFeedbackFocus(submitted);
  const options = useMemo(() => shuffleOptions(exercise.options), [exercise.options]);
  const correctSet = useMemo(() => new Set(exercise.correctOptionIds), [exercise.correctOptionIds]);

  function toggle(id: string) {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  }

  async function submit() {
    if (selected.length === 0 || pending) return;
    setPending(true);
    setError('');
    const isCorrect = gradeMultipleChoice(exercise, selected);
    const result = await onAttempt({ response: selected, correct: isCorrect });
    setPending(false);
    if (result.ok) {
      setCorrect(isCorrect);
      setSubmitted(true);
    } else {
      setError(result.error ?? 'ثبت پاسخ انجام نشد.');
    }
  }

  return (
    <>
      <ExercisePrompt>{exercise.prompt}</ExercisePrompt>
      <fieldset class="exercise-options" disabled={submitted || pending}>
        <legend class="sr-only">همهٔ گزینه‌های درست را انتخاب کن</legend>
        {options.map((option) => {
          const isCorrect = correctSet.has(option.id);
          const isSelected = selected.includes(option.id);
          const state = submitted
            ? isCorrect
              ? 'correct'
              : isSelected
                ? 'wrong'
                : undefined
            : undefined;
          return (
            <label class="choice" data-state={state}>
              <input
                type="checkbox"
                value={option.id}
                checked={isSelected}
                onChange={() => toggle(option.id)}
              />
              <span class="choice-mark multi">
                <Icon name="check" size={13} />
              </span>
              <span class="choice-body">
                <span class="choice-title">{option.text}</span>
                {submitted && !isCorrect && isSelected && exercise.optionFeedback?.[option.id] && (
                  <span class="choice-note">{exercise.optionFeedback[option.id]}</span>
                )}
              </span>
            </label>
          );
        })}
      </fieldset>
      {!submitted ? (
        <div class="exercise-actions">
          <button
            type="button"
            class="btn btn-primary"
            disabled={selected.length === 0 || pending}
            onClick={submit}
          >
            {submitButtonLabel(pending)}
          </button>
          <span class="review-note">بیش از یک گزینه می‌تواند درست باشد.</span>
          {error && (
            <span class="form-error" role="alert">
              {error}
            </span>
          )}
        </div>
      ) : (
        <>
          <div ref={feedbackRef} aria-live="polite">
            <Feedback
              tone={correct ? 'correct' : 'revise'}
              heading={correct ? 'همهٔ گزینه‌های درست را انتخاب کردی.' : 'مجموعهٔ انتخابی کامل نبود.'}
              explanation={exercise.explanation}
            />
          </div>
          <div class="exercise-continue">
            <button type="button" class="btn btn-primary" onClick={onContinue}>
              {continueLabel}
              <Icon name="arrow-left" size={16} />
            </button>
          </div>
        </>
      )}
    </>
  );
}

function ComparisonView({
  exercise,
  onAttempt,
  onContinue,
  continueLabel
}: ViewProps<ComparisonExercise>) {
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [correct, setCorrect] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const feedbackRef = useFeedbackFocus(submitted);
  const allAssigned = exercise.items.every((item) => assignments[item.id]);

  async function submit() {
    if (!allAssigned || pending) return;
    setPending(true);
    setError('');
    const isCorrect = gradeComparison(exercise, assignments);
    const result = await onAttempt({
      response: Object.entries(assignments).map(([key, value]) => `${key}:${value}`),
      correct: isCorrect
    });
    setPending(false);
    if (result.ok) {
      setCorrect(isCorrect);
      setSubmitted(true);
    } else {
      setError(result.error ?? 'ثبت پاسخ انجام نشد.');
    }
  }

  return (
    <>
      <ExercisePrompt>{exercise.prompt}</ExercisePrompt>
      <div class="comparison-exercise">
        {exercise.items.map((item) => {
          const chosen = assignments[item.id];
          const itemCorrect = submitted && chosen === item.bucketId;
          return (
            <fieldset
              class="comparison-item"
              data-state={submitted ? (itemCorrect ? 'correct' : 'wrong') : undefined}
            >
              <legend>{item.text}</legend>
              <div class="bucket-options">
                {exercise.buckets.map((bucket) => (
                  <label class="bucket-choice">
                    <input
                      type="radio"
                      name={`${exercise.id}-${item.id}`}
                      value={bucket.id}
                      checked={chosen === bucket.id}
                      disabled={submitted || pending}
                      onChange={() =>
                        setAssignments((current) => ({ ...current, [item.id]: bucket.id }))
                      }
                    />
                    <span>{bucket.label}</span>
                  </label>
                ))}
              </div>
              {submitted && (
                <p class="comparison-feedback">
                  {itemCorrect ? 'درست: ' : 'بازبینی: '}
                  {item.feedback}
                </p>
              )}
            </fieldset>
          );
        })}
      </div>
      {!submitted ? (
        <div class="exercise-actions">
          <button
            type="button"
            class="btn btn-primary"
            disabled={!allAssigned || pending}
            onClick={submit}
          >
            {submitButtonLabel(pending)}
          </button>
          {error && (
            <span class="form-error" role="alert">
              {error}
            </span>
          )}
        </div>
      ) : (
        <>
          <div ref={feedbackRef} aria-live="polite">
            <Feedback
              tone={correct ? 'correct' : 'revise'}
              heading={
                correct ? 'همهٔ موارد را درست دسته‌بندی کردی.' : 'برخی موارد جای دیگری دارند.'
              }
              explanation={exercise.explanation}
            />
          </div>
          <div class="exercise-continue">
            <button type="button" class="btn btn-primary" onClick={onContinue}>
              {continueLabel}
              <Icon name="arrow-left" size={16} />
            </button>
          </div>
        </>
      )}
    </>
  );
}

function WorkedExampleView({
  exercise,
  onAttempt,
  onContinue,
  continueLabel
}: ViewProps<WorkedExampleExercise>) {
  const [selected, setSelected] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [correct, setCorrect] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const feedbackRef = useFeedbackFocus(submitted);
  const options = useMemo(
    () => shuffleOptions(exercise.followUp.options),
    [exercise.followUp.options]
  );

  async function submit() {
    if (!selected || pending) return;
    setPending(true);
    setError('');
    const isCorrect = gradeWorkedExample(exercise, selected);
    const result = await onAttempt({ response: [selected], correct: isCorrect });
    setPending(false);
    if (result.ok) {
      setCorrect(isCorrect);
      setSubmitted(true);
    } else {
      setError(result.error ?? 'ثبت پاسخ انجام نشد.');
    }
  }

  return (
    <>
      <p class="exercise-kicker">مرحله ۱: مثال حل‌شده</p>
      <div class="worked-example">
        <p class="worked-problem">{exercise.workedExample.problem}</p>
        <ol class="worked-steps">
          {exercise.workedExample.steps.map((step, index) => (
            <li>
              <span class="worked-number">{fa(index + 1)}</span>
              <div>
                <strong>{step.title}</strong>
                <p>{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <p class="exercise-kicker">مرحله ۲: حالا خودت حل کن</p>
      <ExercisePrompt>{exercise.followUp.prompt}</ExercisePrompt>
      <fieldset class="exercise-options" disabled={submitted || pending}>
        <legend class="sr-only">یک گزینه را انتخاب کن</legend>
        {options.map((option) => {
          const isCorrect = option.id === exercise.followUp.correctOptionId;
          const state = submitted
            ? isCorrect
              ? 'correct'
              : selected === option.id
                ? 'wrong'
                : undefined
            : undefined;
          return (
            <label class="choice" data-state={state}>
              <input
                type="radio"
                name={`worked-${exercise.id}`}
                checked={selected === option.id}
                onChange={() => setSelected(option.id)}
              />
              <span class="choice-mark">
                <Icon name="check" size={13} />
              </span>
              <span class="choice-body">
                <span class="choice-title">{option.text}</span>
              </span>
            </label>
          );
        })}
      </fieldset>
      {!submitted ? (
        <div class="exercise-actions">
          <button
            type="button"
            class="btn btn-primary"
            disabled={!selected || pending}
            onClick={submit}
          >
            {submitButtonLabel(pending)}
          </button>
          {error && (
            <span class="form-error" role="alert">
              {error}
            </span>
          )}
        </div>
      ) : (
        <>
          <div ref={feedbackRef} aria-live="polite">
            <Feedback
              tone={correct ? 'correct' : 'revise'}
              heading={correct ? 'مثال را به‌درستی تعمیم دادی.' : 'این گام را دوباره ببین.'}
              explanation={exercise.followUp.explanation}
            />
          </div>
          <div class="exercise-continue">
            <button type="button" class="btn btn-primary" onClick={onContinue}>
              {continueLabel}
              <Icon name="arrow-left" size={16} />
            </button>
          </div>
        </>
      )}
    </>
  );
}

function SelfRating({
  rubric,
  attemptId,
  onSelfRating,
  onRated,
  rated,
  error
}: {
  rubric: string[];
  attemptId: string | null;
  onSelfRating: (attemptId: string, rating: number) => Promise<{ ok: boolean; error?: string }>;
  onRated: () => void;
  rated: boolean;
  error?: string;
}) {
  const [checked, setChecked] = useState<number[]>([]);
  const [chosen, setChosen] = useState<number | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const [localError, setLocalError] = useState('');
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  async function rate(value: number) {
    if (!attemptId || pending !== null) return;
    setPending(value);
    setLocalError('');
    const result = await onSelfRating(attemptId, value);
    setPending(null);
    if (result.ok) {
      setChosen(value);
      onRated();
      window.setTimeout(() => headingRef.current?.focus(), 20);
    } else {
      setLocalError(result.error ?? 'ثبت خودارزیابی انجام نشد.');
    }
  }

  return (
    <div class="self-rating">
      <h3 ref={headingRef} tabIndex={-1}>
        پاسخ خودت را با معیارها بسنج
      </h3>
      <p class="review-note">
        پاسخ آزاد به‌طور خودکار نمره نمی‌گیرد. این ارزیابی خروجی خودت از خواندن پاسخ نمونه است.
      </p>
      <ul class="rubric-list">
        {rubric.map((criterion, index) => {
          const isChecked = checked.includes(index);
          return (
            <li>
              <label>
                <input
                  type="checkbox"
                  class="checkbox"
                  checked={isChecked}
                  onChange={() =>
                    setChecked((current) =>
                      current.includes(index)
                        ? current.filter((item) => item !== index)
                        : [...current, index]
                    )
                  }
                />
                <span>{criterion}</span>
              </label>
            </li>
          );
        })}
      </ul>
      <div class="self-rating-buttons" role="group" aria-label="خودارزیابی">
        {SELF_LABELS.map((label, index) => (
          <button
            type="button"
            class="self-rating-btn"
            aria-pressed={chosen === index + 1}
            disabled={pending !== null || rated}
            onClick={() => rate(index + 1)}
          >
            <span class="self-rating-number">{fa(index + 1)}</span>
            <span>{label}</span>
          </button>
        ))}
      </div>
      {rated && (
        <p class="study-tools-status" role="status">
          خودارزیابی ثبت شد.
        </p>
      )}
      {(localError || error) && (
        <p class="form-error" role="alert">
          {localError || error}
        </p>
      )}
    </div>
  );
}

function FreeResponseView({
  exercise,
  onAttempt,
  onSelfRating,
  onContinue,
  continueLabel,
  resume
}: ViewProps<FreeResponseExercise>) {
  const [text, setText] = useState(resume?.response[0] ?? '');
  const [submitted, setSubmitted] = useState(Boolean(resume));
  const [attemptId, setAttemptId] = useState<string | null>(resume?.attemptId ?? null);
  const [rated, setRated] = useState(typeof resume?.selfRating === 'number');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const feedbackRef = useFeedbackFocus(submitted);

  async function submit() {
    if (text.trim().length < 5 || pending) return;
    setPending(true);
    setError('');
    const result = await onAttempt({ response: [text.trim()], correct: null });
    setPending(false);
    if (result.ok) {
      const canonical = result.canonicalResponse?.[0];
      if (result.duplicate && canonical && canonical !== text.trim()) setText(canonical);
      setAttemptId(result.attemptId ?? null);
      setSubmitted(true);
    } else {
      setError(result.error ?? 'ثبت پاسخ انجام نشد.');
    }
  }

  return (
    <>
      <ExercisePrompt>{exercise.prompt}</ExercisePrompt>
      {exercise.guidance && <p class="exercise-guidance">{exercise.guidance}</p>}
      <p class="review-note">
        می‌توانی پاسخ را بلند بگویی و سپس خلاصه‌اش را اینجا بنویسی. هیچ صدا یا ورودی میکروفونی ضبط
        نمی‌شود.
      </p>
      {!submitted ? (
        <div class="exercise-response">
          <label class="label" for={`response-${exercise.id}`}>
            پاسخ من
          </label>
          <textarea
            id={`response-${exercise.id}`}
            class="textarea"
            value={text}
            maxLength={12000}
            placeholder="پاسخ را با زبان خودت، به‌صورت مشخص و کوتاه بنویس…"
            onInput={(event) => setText((event.target as HTMLTextAreaElement).value)}
          />
          <div class="exercise-actions">
            <button
              type="button"
              class="btn btn-primary"
              disabled={text.trim().length < 5 || pending}
              onClick={submit}
            >
              {submitButtonLabel(pending)}
            </button>
            <span class="review-note">{fa(text.trim().length)} نویسه</span>
            {error && (
              <span class="form-error" role="alert">
                {error}
              </span>
            )}
          </div>
        </div>
      ) : (
        <div class="free-answer" ref={feedbackRef} aria-live="polite" tabIndex={-1}>
          <div class="free-answer-block">
            <h3>پاسخ تو</h3>
            <p>{text}</p>
          </div>
          <div class="free-answer-block sample">
            <h3>پاسخ نمونه</h3>
            <p>{exercise.sampleAnswer}</p>
          </div>
          <SelfRating
            rubric={exercise.rubric}
            attemptId={attemptId}
            onSelfRating={onSelfRating}
            onRated={() => setRated(true)}
            rated={rated}
            error={error}
          />
          <div class="exercise-continue">
            <button type="button" class="btn btn-primary" disabled={!rated} onClick={onContinue}>
              {continueLabel}
              <Icon name="arrow-left" size={16} />
            </button>
            {!rated && <span class="review-note">برای ادامه، خودارزیابی را ثبت کن.</span>}
          </div>
        </div>
      )}
    </>
  );
}

function ScenarioView({
  exercise,
  onAttempt,
  onSelfRating,
  onContinue,
  continueLabel,
  resume
}: ViewProps<ScenarioExercise>) {
  const [text, setText] = useState(resume?.response[0] ?? '');
  const [submitted, setSubmitted] = useState(Boolean(resume));
  const [attemptId, setAttemptId] = useState<string | null>(resume?.attemptId ?? null);
  const [rated, setRated] = useState(typeof resume?.selfRating === 'number');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const feedbackRef = useFeedbackFocus(submitted);

  async function submit() {
    if (text.trim().length < 5 || pending) return;
    setPending(true);
    setError('');
    const result = await onAttempt({ response: [text.trim()], correct: null });
    setPending(false);
    if (result.ok) {
      const canonical = result.canonicalResponse?.[0];
      if (result.duplicate && canonical && canonical !== text.trim()) setText(canonical);
      setAttemptId(result.attemptId ?? null);
      setSubmitted(true);
    } else {
      setError(result.error ?? 'ثبت پاسخ انجام نشد.');
    }
  }

  return (
    <>
      <div class="scenario-context">
        <span class="scenario-label">موقعیت</span>
        <p>{exercise.context}</p>
      </div>
      <ExercisePrompt>{exercise.prompt}</ExercisePrompt>
      {!submitted ? (
        <div class="exercise-response">
          <label class="label" for={`scenario-${exercise.id}`}>
            پاسخ من
          </label>
          <textarea
            id={`scenario-${exercise.id}`}
            class="textarea"
            value={text}
            maxLength={12000}
            placeholder="اول تصمیمت را بگو، بعد دلیل و معیارت را بنویس…"
            onInput={(event) => setText((event.target as HTMLTextAreaElement).value)}
          />
          <div class="exercise-actions">
            <button
              type="button"
              class="btn btn-primary"
              disabled={text.trim().length < 5 || pending}
              onClick={submit}
            >
              {submitButtonLabel(pending)}
            </button>
            {error && (
              <span class="form-error" role="alert">
                {error}
              </span>
            )}
          </div>
        </div>
      ) : (
        <div class="free-answer" ref={feedbackRef} aria-live="polite" tabIndex={-1}>
          {text.trim() && (
            <div class="free-answer-block">
              <h3>پاسخ تو</h3>
              <p>{text}</p>
            </div>
          )}
          <div class="free-answer-block">
            <h3>پاسخ پیشنهادی</h3>
            <p>{exercise.sampleAnswer}</p>
          </div>
          <div class="scenario-columns">
            <div class="free-answer-block">
              <h3>محدودیت‌ها</h3>
              <ul class="plain-list">
                {exercise.constraints.map((item) => (
                  <li>{item}</li>
                ))}
              </ul>
            </div>
            <div class="free-answer-block">
              <h3>گزینه‌های جایگزین</h3>
              <ul class="plain-list">
                {exercise.alternatives.map((item) => (
                  <li>{item}</li>
                ))}
              </ul>
            </div>
          </div>
          <SelfRating
            rubric={exercise.rubric}
            attemptId={attemptId}
            onSelfRating={onSelfRating}
            onRated={() => setRated(true)}
            rated={rated}
            error={error}
          />
          <div class="exercise-continue">
            <button type="button" class="btn btn-primary" disabled={!rated} onClick={onContinue}>
              {continueLabel}
              <Icon name="arrow-left" size={16} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function MultiStepView({
  exercise,
  onAttempt,
  onContinue,
  continueLabel,
  academyId,
  draftOwner,
  draftSessionId
}: ViewProps<MultiStepExercise> & {
  academyId: string;
  draftOwner: string;
  draftSessionId: string | null;
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [feedbackShown, setFeedbackShown] = useState<string[]>([]);
  const [completed, setCompleted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [reflection, setReflection] = useState('');
  const [reflectionSaving, setReflectionSaving] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const feedbackRef = useFeedbackFocus(completed);
  const revision = useMemo(() => draftRevision(exercise), [exercise]);
  const draftKey = draftId('practice', draftOwner, exercise.id);
  const step = exercise.steps[stepIndex]!;
  const isLast = stepIndex === exercise.steps.length - 1;
  const stepChecked = feedbackShown.includes(step.id);
  const allCorrect = gradeMultiStep(exercise, answers);

  useEffect(() => {
    let cancelled = false;
    setDraftReady(false);
    getDraft(draftKey)
      .then((row) => {
        if (cancelled) return;
        if (row && row.revision === revision) {
          setStepIndex(Math.min(Math.max(row.stepIndex, 0), exercise.steps.length - 1));
          setAnswers(row.answers);
          setFeedbackShown(row.feedbackShown);
        }
        setDraftReady(true);
      })
      .catch(() => {
        if (!cancelled) setDraftReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [draftKey, revision, exercise.steps.length]);

  async function persistDraft(
    nextIndex: number,
    nextAnswers: Record<string, string>,
    shown: string[]
  ): Promise<boolean> {
    const outcome = await saveBeforeReveal(() =>
      saveDraft({
        draftId: draftKey,
        academyId,
        scope: 'practice',
        sessionId: draftSessionId,
        exerciseId: exercise.id,
        revision,
        stepIndex: nextIndex,
        answers: nextAnswers,
        feedbackShown: shown
      })
    );
    if (!outcome.ok) {
      setError(storageErrorMessage(outcome.error));
      return false;
    }
    return true;
  }

  async function checkStep() {
    if (!answers[step.id] || pending || !draftReady) return;
    if (!isLast) {
      const shown = mergeFeedback(feedbackShown, step.id);
      // The explanation is revealed only after the step state is durable; a
      // failed write leaves the answer and feedback unexposed.
      if (!(await persistDraft(stepIndex, answers, shown))) return;
      setFeedbackShown(shown);
      return;
    }
    setPending(true);
    setError('');
    const result = await onAttempt({
      response: exercise.steps.map((item) => answers[item.id] ?? ''),
      correct: allCorrect
    });
    setPending(false);
    if (result.ok) {
      setFeedbackShown(mergeFeedback(feedbackShown, step.id));
      setCompleted(true);
      await deleteDraft(draftKey).catch(() => undefined);
    } else {
      setError(result.error ?? 'ثبت پاسخ انجام نشد.');
    }
  }

  async function nextStep() {
    if (isLast) return;
    const nextIndex = stepIndex + 1;
    if (!(await persistDraft(nextIndex, answers, feedbackShown))) return;
    setStepIndex(nextIndex);
  }

  async function finish() {
    if (reflection.trim()) {
      setReflectionSaving(true);
      try {
        const { saveNote } = await import('../engine/storage/repository');
        await saveNote({
          academyId,
          contentId: exercise.id,
          kind: 'reflection',
          text: reflection
        });
      } catch (cause) {
        setError(storageErrorMessage(cause));
        setReflectionSaving(false);
        return;
      }
      setReflectionSaving(false);
    }
    onContinue();
  }

  return (
    <>
      <div class="scenario-context">
        <span class="scenario-label">موقعیت</span>
        <p>{exercise.context}</p>
      </div>
      <div class="stepper-head">
        <span class="marker-number">
          گام {fa(stepIndex + 1)} از {fa(exercise.steps.length)}
        </span>
        <div class="stepper-dots" aria-hidden="true">
          {exercise.steps.map((_, index) => (
            <span
              class={`${index < stepIndex ? 'done' : ''}${index === stepIndex ? ' current' : ''}`.trim()}
            />
          ))}
        </div>
      </div>
      {!draftReady && <p class="review-note">در حال خواندن پیشرفت گام‌ها…</p>}
      <h2 class="exercise-prompt" tabIndex={-1}>
        {step.title}
      </h2>
      <p class="exercise-guidance">{step.prompt}</p>
      <fieldset
        class="exercise-options"
        disabled={!draftReady || stepChecked || completed || pending}
      >
        <legend class="sr-only">یک گزینه را انتخاب کن</legend>
        {step.options.map((option) => {
          const state = stepChecked
            ? option.id === step.correctOptionId
              ? 'correct'
              : answers[step.id] === option.id
                ? 'wrong'
                : undefined
            : undefined;
          return (
            <label class="choice" data-state={state}>
              <input
                type="radio"
                name={`${exercise.id}-${step.id}`}
                checked={answers[step.id] === option.id}
                onChange={() => setAnswers((current) => ({ ...current, [step.id]: option.id }))}
              />
              <span class="choice-mark">
                <Icon name="check" size={13} />
              </span>
              <span class="choice-body">
                <span class="choice-title">{option.text}</span>
              </span>
            </label>
          );
        })}
      </fieldset>
      {stepChecked && (
        <div class="step-feedback" aria-live="polite">
          <Feedback
            tone={answers[step.id] === step.correctOptionId ? 'correct' : 'revise'}
            heading={
              answers[step.id] === step.correctOptionId
                ? 'این گام درست بود.'
                : 'این گام نیاز به بازبینی دارد.'
            }
            explanation={step.feedback}
          ></Feedback>
        </div>
      )}
      {!completed ? (
        <div class="exercise-actions">
          {!stepChecked ? (
            <button
              type="button"
              class="btn btn-primary"
              disabled={!answers[step.id] || pending || !draftReady}
              onClick={checkStep}
            >
              {pending ? 'در حال ثبت…' : isLast ? 'ثبت پاسخ نهایی' : 'ثبت این گام'}
            </button>
          ) : (
            !isLast && (
              <button type="button" class="btn btn-primary" onClick={nextStep}>
                گام بعد
                <Icon name="arrow-left" size={16} />
              </button>
            )
          )}
          {error && (
            <span class="form-error" role="alert">
              {error}
            </span>
          )}
        </div>
      ) : (
        <div ref={feedbackRef} tabIndex={-1} class="multistep-summary" aria-live="polite">
          <h3>جمع‌بندی</h3>
          <p>{exercise.summary}</p>
          <div class="free-answer-block">
            <h3>بازنگری پایانی</h3>
            <p class="review-note">{exercise.reflectionPrompt}</p>
            <textarea
              class="textarea"
              value={reflection}
              maxLength={8000}
              placeholder="اختیاری: چه چیزی را دفعهٔ بعد متفاوت انجام می‌دهی؟"
              onInput={(event) => setReflection((event.target as HTMLTextAreaElement).value)}
            />
          </div>
          <div class="exercise-continue">
            <button
              type="button"
              class="btn btn-primary"
              disabled={reflectionSaving}
              onClick={finish}
            >
              {continueLabel}
              <Icon name="arrow-left" size={16} />
            </button>
            {error && (
              <p class="form-error" role="alert">
                {error}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function ReflectionView({
  exercise,
  onAttempt,
  onContinue,
  continueLabel
}: ViewProps<ReflectionExercise>) {
  const [text, setText] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const feedbackRef = useFeedbackFocus(submitted);

  async function submit() {
    if (text.trim().length < 5 || pending) return;
    setPending(true);
    setError('');
    const result = await onAttempt({ response: [text.trim()], correct: null });
    setPending(false);
    if (result.ok) setSubmitted(true);
    else setError(result.error ?? 'ثبت بازنگری انجام نشد.');
  }

  return (
    <>
      <ExercisePrompt>{exercise.prompt}</ExercisePrompt>
      <ul class="guide-questions">
        {exercise.guideQuestions.map((question) => (
          <li>{question}</li>
        ))}
      </ul>
      {!submitted ? (
        <div class="exercise-response">
          <label class="label" for={`reflection-${exercise.id}`}>
            بازنگری من
          </label>
          <textarea
            id={`reflection-${exercise.id}`}
            class="textarea"
            value={text}
            maxLength={12000}
            placeholder="چه کار کردم، چه نتیجه‌ای گرفتم، چه چیزی را تغییر می‌دهم؟"
            onInput={(event) => setText((event.target as HTMLTextAreaElement).value)}
          />
          <div class="exercise-actions">
            <button
              type="button"
              class="btn btn-primary"
              disabled={text.trim().length < 5 || pending}
              onClick={submit}
            >
              {submitButtonLabel(pending)}
            </button>
            {error && (
              <span class="form-error" role="alert">
                {error}
              </span>
            )}
          </div>
        </div>
      ) : (
        <div ref={feedbackRef} tabIndex={-1} class="free-answer" aria-live="polite">
          <div class="free-answer-block">
            <h3>بازنگری ثبت شد</h3>
            <p>{text}</p>
          </div>
          <div class="free-answer-block">
            <h3>سیاههٔ بازبینی</h3>
            <ul class="plain-list">
              {exercise.checklist.map((item) => (
                <li>{item}</li>
              ))}
            </ul>
          </div>
          <div class="exercise-continue">
            <button type="button" class="btn btn-primary" onClick={onContinue}>
              {continueLabel}
              <Icon name="arrow-left" size={16} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
