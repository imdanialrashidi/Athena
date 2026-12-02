import { useEffect, useState } from 'preact/hooks';
import { getChallenges, setChallengeState } from '../engine/storage/repository';
import { storageErrorMessage } from '../engine/storage/db';
import { Icon } from '../components/ui/Icon';

type ChallengeStatus = 'started' | 'done' | 'skipped';

interface Props {
  academyId: string;
  challengeId: string;
  reflectionPrompts: string[];
}

const STATUS_LABELS: Record<ChallengeStatus, string> = {
  started: 'شروع کردم',
  done: 'انجام شد',
  skipped: 'این بار رد کردم'
};

export default function ChallengeTracker({ academyId, challengeId, reflectionPrompts }: Props) {
  const [status, setStatus] = useState<ChallengeStatus | null>(null);
  const [reflection, setReflection] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    getChallenges(academyId)
      .then((records) => {
        if (cancelled) return;
        const record = records.find((item) => item.challengeId === challengeId);
        if (record) {
          setStatus(record.status);
          setReflection(record.reflection);
        }
        setReady(true);
      })
      .catch((cause) => {
        if (cancelled) return;
        setError(storageErrorMessage(cause));
        setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [academyId, challengeId]);

  async function setStatusAndPersist(next: ChallengeStatus) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const record = await setChallengeState({
        academyId,
        challengeId,
        status: next,
        reflection
      });
      setStatus(record.status);
      setMessage('وضعیت روی همین دستگاه ذخیره شد.');
      window.setTimeout(() => setMessage(''), 3000);
    } catch (cause) {
      setError(storageErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function saveReflection() {
    if (busy || !status) return;
    setBusy(true);
    setError('');
    try {
      const record = await setChallengeState({
        academyId,
        challengeId,
        status,
        reflection
      });
      setStatus(record.status);
      setReflection(record.reflection);
      setMessage('بازنگری ذخیره شد.');
      window.setTimeout(() => setMessage(''), 3000);
    } catch (cause) {
      setError(storageErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div class="challenge-tracker" aria-label="وضعیت چالش">
      <div class="challenge-status-row" role="group" aria-label="وضعیت من">
        {(['started', 'done', 'skipped'] as ChallengeStatus[]).map((value) => (
          <button
            type="button"
            class={`challenge-status ${value}`}
            aria-pressed={status === value}
            disabled={!ready || busy}
            onClick={() => setStatusAndPersist(value)}
          >
            <Icon
              name={value === 'done' ? 'check-circle' : value === 'skipped' ? 'x' : 'play'}
              size={15}
            />
            {STATUS_LABELS[value]}
          </button>
        ))}
      </div>

      <div class="challenge-reflection">
        <label for={`challenge-note-${challengeId}`}>بازنگری من</label>
        <p class="challenge-prompts">{reflectionPrompts.join(' / ')}</p>
        <textarea
          id={`challenge-note-${challengeId}`}
          class="textarea"
          value={reflection}
          maxLength={8000}
          disabled={!ready || busy}
          placeholder="چه کار کردم، چه نتیجه‌ای گرفتم، چه چیزی را تغییر می‌دهم؟"
          onInput={(event) => setReflection((event.target as HTMLTextAreaElement).value)}
        />
        <div class="challenge-actions">
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            disabled={!ready || busy || !status}
            onClick={saveReflection}
          >
            {busy ? 'در حال ذخیره…' : 'ذخیرهٔ بازنگری'}
          </button>
          {!status && <span class="challenge-hint">برای ذخیره، اول وضعیت را انتخاب کن.</span>}
        </div>
      </div>
      {(message || error) && (
        <p class={`challenge-message${error ? ' error' : ''}`} role="status" aria-live="polite">
          {error || message}
        </p>
      )}
    </div>
  );
}
