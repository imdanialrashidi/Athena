import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../components/ui/Icon';
import { storageErrorMessage } from '../engine/storage/errors';
import { readStudyMirror, writeStudyMirror } from '../engine/storage/mirror';

type StorageModule = typeof import('../engine/storage/repository');

async function storage(): Promise<StorageModule> {
  return import('../engine/storage/repository');
}

interface Props {
  academyId: string;
  contentId: string;
  title: string;
  url: string;
  journalEnabled: boolean;
}

export default function StudyTools({ academyId, contentId, title, url, journalEnabled }: Props) {
  const [ready, setReady] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [hasNote, setHasNote] = useState(false);
  const [noteId, setNoteId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const mirror = readStudyMirror(academyId, contentId);
    setBookmarked(mirror.bookmarked ?? false);
    setHasNote(mirror.hasNote ?? false);
    setReady(true);
  }, [academyId, contentId]);

  useEffect(() => {
    if (open) textareaRef.current?.focus();
  }, [open]);

  async function onBookmark() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const store = await storage();
      const actual = await store.isBookmarked(academyId, contentId);
      if (actual !== bookmarked) {
        setBookmarked(actual);
        writeStudyMirror(academyId, contentId, { bookmarked: actual });
        setStatus(actual ? 'نشانک از دادهٔ محلی همگام شد.' : 'این مورد در دادهٔ محلی نشانک نیست.');
        return;
      }
      const next = await store.toggleBookmark({
        academyId,
        contentId,
        type: 'concept',
        title,
        url
      });
      setBookmarked(next);
      writeStudyMirror(academyId, contentId, { bookmarked: next });
      setStatus(next ? 'در نشانک‌ها ذخیره شد.' : 'از نشانک‌ها حذف شد.');
    } catch (cause) {
      setError(storageErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function loadNote() {
    const store = await storage();
    const note = await store.getNoteForContent(academyId, contentId);
    if (note) {
      setNoteId(note.noteId);
      setDraft(note.text);
      setHasNote(true);
      writeStudyMirror(academyId, contentId, { hasNote: true });
    } else {
      setHasNote(false);
      writeStudyMirror(academyId, contentId, { hasNote: false });
    }
    return Boolean(note);
  }

  async function openNotes() {
    if (open) {
      setOpen(false);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await loadNote();
      setOpen(true);
    } catch (cause) {
      setError(storageErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function onSave() {
    if (busy) return;
    if (!draft.trim()) {
      setError('یادداشت خالی را نمی‌شود ذخیره کرد.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const store = await storage();
      const note = await store.saveNote({
        noteId: noteId ?? undefined,
        academyId,
        contentId,
        kind: 'note',
        text: draft
      });
      setNoteId(note.noteId);
      setHasNote(true);
      writeStudyMirror(academyId, contentId, { hasNote: true });
      setStatus('یادداشت روی همین دستگاه ذخیره شد.');
      setTimeout(() => setStatus(''), 3200);
    } catch (cause) {
      setError(storageErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function onDelete() {
    if (!noteId || busy) return;
    setBusy(true);
    setError('');
    try {
      const store = await storage();
      await store.deleteNote(noteId);
      setNoteId(null);
      setDraft('');
      setHasNote(false);
      writeStudyMirror(academyId, contentId, { hasNote: false });
      setOpen(false);
      setStatus('یادداشت حذف شد.');
    } catch (cause) {
      setError(storageErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div class="study-tools" aria-label="ابزارهای مطالعه">
      <div class="study-tools-row">
        <button
          type="button"
          class="study-tool"
          aria-pressed={bookmarked}
          disabled={!ready || busy}
          onClick={onBookmark}
        >
          <Icon name={bookmarked ? 'bookmark-check' : 'bookmark'} size={17} />
          <span>{bookmarked ? 'ذخیره شده' : 'نشانک'}</span>
        </button>
        {journalEnabled && (
          <button
            type="button"
            class="study-tool"
            aria-expanded={open}
            aria-controls="study-note-panel"
            disabled={!ready || busy}
            onClick={openNotes}
          >
            <Icon name="pen" size={17} />
            <span>{hasNote ? 'ویرایش یادداشت' : 'یادداشت'}</span>
          </button>
        )}
        <span class="study-tools-hint">فقط روی این دستگاه</span>
      </div>

      {open && journalEnabled && (
        <div class="study-note" id="study-note-panel">
          <label class="label" for="study-note-text">
            یادداشت من دربارهٔ «{title}»
          </label>
          <textarea
            id="study-note-text"
            ref={textareaRef}
            class="textarea"
            value={draft}
            maxLength={12000}
            placeholder="چه چیزی برایت تازه بود؟ کجا می‌توانی این ایده را در عمل امتحان کنی؟"
            onInput={(event) => setDraft((event.target as HTMLTextAreaElement).value)}
          />
          <div class="study-note-actions">
            <button type="button" class="btn btn-primary btn-sm" disabled={busy} onClick={onSave}>
              {busy ? <span class="spinner" aria-hidden="true" /> : null}
              ذخیره
            </button>
            <button type="button" class="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
              بستن
            </button>
            {noteId && (
              <button
                type="button"
                class="btn btn-ghost btn-sm study-note-delete"
                disabled={busy}
                onClick={onDelete}
              >
                <Icon name="trash" size={15} />
                حذف
              </button>
            )}
          </div>
        </div>
      )}

      {(status || error) && (
        <p class={`study-tools-status${error ? ' error' : ''}`} role="status" aria-live="polite">
          {error || status}
        </p>
      )}
    </div>
  );
}
