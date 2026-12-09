import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ScenarioContent } from '../schemas/content';
import {
  commitAttempt,
  deleteDraft,
  draftId,
  getAttempt,
  getDraft,
  saveDraft
} from '../engine/storage/repository';
import { storageErrorMessage } from '../engine/storage/db';
import { Icon } from '../components/ui/Icon';
import { gradeScenario } from '../engine/exercises/grade';
import { fa } from '../lib/format';
import { academyUrl } from '../lib/url';
import { draftRevision, mergeFeedback, saveBeforeReveal } from '../engine/practice/draft';

interface Props {
  scenario: ScenarioContent;
  academyId: string;
  academySlug: string;
  journalEnabled: boolean;
}

function createRunId(scenarioId: string): string {
  const storageKey = `athena:scenario-run:${scenarioId}`;
  try {
    const existing = window.sessionStorage.getItem(storageKey);
    if (existing) return existing;
  } catch {
    /* sessionStorage may be unavailable; fall through to a fresh id. */
  }
  const fresh =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  try {
    window.sessionStorage.setItem(storageKey, fresh);
  } catch {
    /* ignore */
  }
  return fresh;
}

export default function ScenarioRunner({
  scenario,
  academyId,
  academySlug,
  journalEnabled
}: Props) {
  const [runId] = useState(() => createRunId(scenario.id));
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [feedbackShown, setFeedbackShown] = useState<string[]>([]);
  const [completed, setCompleted] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [reflection, setReflection] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);
  const feedbackRef = useRef<HTMLDivElement | null>(null);
  const promptRef = useRef<HTMLHeadingElement | null>(null);
  const revision = useMemo(() => draftRevision(scenario), [scenario]);
  const draftKey = draftId('scenario', runId, scenario.id);
  const attemptId = `practice:${runId}:${scenario.id}`;
  const step = scenario.steps[stepIndex]!;
  const isLast = stepIndex === scenario.steps.length - 1;
  const checked = feedbackShown.includes(step.id);
  const allCorrect = gradeScenario(scenario, answers);
  const selected = answers[step.id];

  useEffect(() => {
    let cancelled = false;
    setDraftReady(false);
    Promise.all([getDraft(draftKey), getAttempt(attemptId)])
      .then(([draft, attempt]) => {
        if (cancelled) return;
        if (attempt) {
          const restored: Record<string, string> = {};
          scenario.steps.forEach((item, index) => {
            const value = attempt.response[index];
            if (value) restored[item.id] = value;
          });
          setAnswers(restored);
          setFeedbackShown(scenario.steps.map((item) => item.id));
          setStepIndex(scenario.steps.length - 1);
          setCompleted(true);
          setDraftReady(true);
          return;
        }
        if (draft && draft.revision === revision) {
          setStepIndex(Math.min(Math.max(draft.stepIndex, 0), scenario.steps.length - 1));
          setAnswers(draft.answers);
          setFeedbackShown(draft.feedbackShown);
        }
        setDraftReady(true);
      })
      .catch(() => {
        if (!cancelled) setDraftReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [attemptId, draftKey, revision, scenario.steps]);

  useEffect(() => {
    if (stepIndex > 0) promptRef.current?.focus();
  }, [stepIndex]);

  useEffect(() => {
    if (checked || completed) {
      window.setTimeout(() => feedbackRef.current?.focus(), 20);
    }
  }, [checked, completed]);

  async function persistDraft(
    nextIndex: number,
    nextAnswers: Record<string, string>,
    shown: string[]
  ): Promise<boolean> {
    const outcome = await saveBeforeReveal(() =>
      saveDraft({
        draftId: draftKey,
        academyId,
        scope: 'scenario',
        sessionId: null,
        exerciseId: scenario.id,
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
    if (!selected || pending || !draftReady) return;
    if (!isLast) {
      const shown = mergeFeedback(feedbackShown, step.id);
      // Durability precedes feedback exposure.
      if (!(await persistDraft(stepIndex, answers, shown))) return;
      setFeedbackShown(shown);
      return;
    }
    setPending(true);
    setError('');
    try {
      const result = await commitAttempt({
        attemptId,
        academyId,
        exerciseId: scenario.id,
        mode: 'practice',
        response: scenario.steps.map((item) => answers[item.id] ?? ''),
        correct: allCorrect
      });
      if (result.status === 'conflict' || result.status === 'missing-session') {
        setError('ثبت پاسخ انجام نشد. صفحه را دوباره بارگذاری کن.');
        return;
      }
      setFeedbackShown(mergeFeedback(feedbackShown, step.id));
      setCompleted(true);
      await deleteDraft(draftKey).catch(() => undefined);
    } catch (cause) {
      setError(storageErrorMessage(cause));
    } finally {
      setPending(false);
    }
  }

  async function nextStep() {
    if (isLast) return;
    const nextIndex = stepIndex + 1;
    if (!(await persistDraft(nextIndex, answers, feedbackShown))) return;
    setStepIndex(nextIndex);
  }

  async function saveReflection() {
    if (!journalEnabled || !reflection.trim() || savingNote) return;
    setSavingNote(true);
    setError('');
    try {
      const { saveNote } = await import('../engine/storage/repository');
      await saveNote({
        academyId,
        contentId: scenario.id,
        kind: 'reflection',
        text: reflection
      });
      setNoteSaved(true);
    } catch (cause) {
      setError(storageErrorMessage(cause));
    } finally {
      setSavingNote(false);
    }
  }

  return (
    <section class="scenario-runner" aria-label="سناریوی تعاملی">
      <div class="stepper-head">
        <span class="marker-number">
          گام {fa(stepIndex + 1)} از {fa(scenario.steps.length)}
        </span>
        <div class="stepper-dots" aria-hidden="true">
          {scenario.steps.map((_, index) => (
            <span
              class={`${index < stepIndex ? 'done' : ''}${index === stepIndex ? ' current' : ''}`.trim()}
            />
          ))}
        </div>
      </div>

      <h2 class="exercise-prompt" ref={promptRef} tabIndex={-1}>
        {step.title}
      </h2>
      <p class="exercise-guidance">{step.prompt}</p>
      <fieldset class="exercise-options" disabled={!draftReady || checked || completed || pending}>
        <legend class="sr-only">یک گزینه را انتخاب کن</legend>
        {step.options.map((option) => {
          const state = checked
            ? option.id === step.correctOptionId
              ? 'correct'
              : selected === option.id
                ? 'wrong'
                : undefined
            : undefined;
          return (
            <label class="choice" data-state={state}>
              <input
                type="radio"
                name={`scenario-${step.id}`}
                checked={selected === option.id}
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

      {checked && (
        <div
          ref={feedbackRef}
          tabIndex={-1}
          class={`exercise-feedback ${selected === step.correctOptionId ? 'correct' : 'revise'}`}
          aria-live="polite"
        >
          <div class="feedback-head">
            <span class="feedback-icon">
              <Icon name={selected === step.correctOptionId ? 'check-circle' : 'alert'} size={18} />
            </span>
            <strong>
              {selected === step.correctOptionId
                ? 'این انتخاب با موقعیت هم‌خوان است.'
                : 'گزینهٔ دیگری را ببین.'}
            </strong>
          </div>
          <p class="feedback-explanation">{step.feedback}</p>
          {step.alternativeAngle && <p class="feedback-detail">{step.alternativeAngle}</p>}
        </div>
      )}

      {!completed && (
        <div class="exercise-actions">
          {!checked ? (
            <button
              type="button"
              class="btn btn-primary"
              disabled={!selected || pending || !draftReady}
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
      )}

      {completed && (
        <div class="scenario-summary" aria-live="polite">
          <div class="scenario-result">
            <span class="badge badge-accent">پایان سناریو</span>
            <h3>
              {allCorrect
                ? 'تصمیم‌هایت با منطق موقعیت هم‌خوان بود.'
                : 'برخی تصمیم‌ها جای بازبینی دارند.'}
            </h3>
            <p>{scenario.summaryNote}</p>
          </div>
          {journalEnabled && (
            <div class="free-answer-block">
              <h3>بازنگری پایانی</h3>
              <p class="review-note">{scenario.finalReflection.prompt}</p>
              <ul class="rubric-list">
                {scenario.finalReflection.checklist.map((item) => (
                  <li>{item}</li>
                ))}
              </ul>
              <textarea
                class="textarea"
                value={reflection}
                maxLength={8000}
                placeholder="اختیاری: یک جمله دربارهٔ تصمیمی که دفعهٔ بعد متفاوت می‌گیری…"
                onInput={(event) => setReflection((event.target as HTMLTextAreaElement).value)}
              />
              <div class="scenario-actions">
                {!noteSaved ? (
                  <button
                    type="button"
                    class="btn btn-secondary"
                    disabled={!reflection.trim() || savingNote}
                    onClick={saveReflection}
                  >
                    {savingNote ? 'در حال ذخیره…' : 'ذخیرهٔ بازنگری'}
                  </button>
                ) : (
                  <span class="study-tools-status" role="status">
                    بازنگری روی همین دستگاه ذخیره شد.
                  </span>
                )}
              </div>
            </div>
          )}
          <div class="scenario-actions">
            <a class="btn btn-primary" href={academyUrl(academySlug, 'practice')}>
              بازگشت به تمرین‌ها
            </a>
            <a class="btn btn-ghost" href={academyUrl(academySlug, 'progress')}>
              دیدن پیشرفت
            </a>
          </div>
          {!journalEnabled && (
            <p class="review-note">
              ثبت بازنگری در این آکادمی غیرفعال است؛ خلاصهٔ سناریو و بازخورد گام‌ها همچنان در دسترس
              است.
            </p>
          )}
          {error && (
            <p class="form-error" role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
