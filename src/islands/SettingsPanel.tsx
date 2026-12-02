import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  applyRestore,
  backupBytes,
  exportBackup,
  MAX_BACKUP_BYTES,
  planRestore,
  previewBackup,
  resetLearningData,
  type PreviewResult
} from '../engine/storage/backup';
import {
  getMeta,
  getPreferences,
  getStorageStats,
  savePreferences,
  setMeta
} from '../engine/storage/repository';
import { storageErrorMessage } from '../engine/storage/db';
import { clearStudyMirrors, writeStudyMirror } from '../engine/storage/mirror';
import {
  deleteAcademyDownload,
  downloadAcademy,
  downloadStatus,
  fetchOfflineManifest,
  offlineSupported,
  storedDownloadState,
  type DownloadRecord,
  type DownloadStatus,
  type OfflineManifest
} from '../engine/offline/manifest';
import { Icon } from '../components/ui/Icon';
import { fa, formatDateTime } from '../lib/format';
import { withBase } from '../lib/url';

interface AcademyOption {
  id: string;
  slug: string;
  name: string;
}

interface Props {
  academyId: string;
  academySlug: string;
  academyName: string;
  defaultDailyMinutes: number;
  defaultNewCardsPerDay: number;
  academies: AcademyOption[];
}

type ThemeChoice = 'light' | 'dark' | 'system';
const THEME_KEY = 'athena:theme';
const MINUTE_OPTIONS = [10, 15, 18, 20, 25, 30, 40];
const CARD_OPTIONS = [3, 5, 8, 10, 15, 20];

function bytesLabel(bytes: number): string {
  const formatter = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 });
  if (bytes < 1024) return `${formatter.format(bytes)} بایت`;
  if (bytes < 1024 * 1024) return `${formatter.format(bytes / 1024)} کیلوبایت`;
  if (bytes < 1024 * 1024 * 1024) return `${formatter.format(bytes / (1024 * 1024))} مگابایت`;
  return `${formatter.format(bytes / (1024 * 1024 * 1024))} گیگابایت`;
}

function readTheme(): ThemeChoice {
  try {
    const value = window.localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

function resolvedTheme(choice: ThemeChoice): 'light' | 'dark' {
  if (choice === 'light' || choice === 'dark') return choice;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function SettingsPanel({
  academyId,
  academySlug,
  academyName,
  defaultDailyMinutes,
  defaultNewCardsPerDay,
  academies
}: Props) {
  const [theme, setTheme] = useState<ThemeChoice>('system');
  const [preferences, setPreferences] = useState({
    dailyMinutes: defaultDailyMinutes,
    newCardsPerDay: defaultNewCardsPerDay
  });
  const [prefsReady, setPrefsReady] = useState(false);
  const [prefsBusy, setPrefsBusy] = useState(false);
  const [prefsMessage, setPrefsMessage] = useState('');
  const [error, setError] = useState('');

  const [manifest, setManifest] = useState<OfflineManifest | null>(null);
  const [manifestError, setManifestError] = useState('');
  const [record, setRecord] = useState<DownloadRecord | undefined>(undefined);
  const [downloadState, setDownloadState] = useState<DownloadStatus>('absent');
  const [offlineProgress, setOfflineProgress] = useState<{
    done: number;
    total: number;
    bytes: number;
  } | null>(null);
  const [offlineBusy, setOfflineBusy] = useState(false);
  const [offlineMessage, setOfflineMessage] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const [lastBackup, setLastBackup] = useState<{ at: number; scope: string } | null>(null);
  const [backupBusy, setBackupBusy] = useState<'export' | 'import' | null>(null);
  const [backupMessage, setBackupMessage] = useState('');
  const [backupError, setBackupError] = useState('');
  const [importTarget, setImportTarget] = useState<'all' | 'current'>('current');
  const [importPreview, setImportPreview] = useState<PreviewResult | null>(null);
  const [importRaw, setImportRaw] = useState<unknown>(null);
  const [importFileName, setImportFileName] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [resetScope, setResetScope] = useState<'current' | 'all' | null>(null);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetMessage, setResetMessage] = useState('');

  const [storageEstimate, setStorageEstimate] = useState<{ usage: number; quota: number } | null>(
    null
  );
  const [persistent, setPersistent] = useState<boolean | null>(null);
  const [stats, setStats] = useState<{
    reviewStates: number;
    attempts: number;
    notes: number;
    bookmarks: number;
  } | null>(null);

  useEffect(() => {
    const chosen = readTheme();
    setTheme(chosen);
    getPreferences(academyId)
      .then((prefs) => {
        if (prefs) {
          setPreferences({
            dailyMinutes: prefs.dailyMinutes,
            newCardsPerDay: prefs.newCardsPerDay
          });
        }
        setPrefsReady(true);
      })
      .catch((cause) => {
        setError(storageErrorMessage(cause));
        setPrefsReady(true);
      });
    getMeta<{ at: number; scope: string }>('last-backup')
      .then((value) => setLastBackup(value ?? null))
      .catch(() => undefined);
    getStorageStats(academyId)
      .then(setStats)
      .catch(() => undefined);
    navigator.storage?.estimate?.().then((estimate) => {
      setStorageEstimate({ usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 });
    });
    navigator.storage
      ?.persisted?.()
      .then(setPersistent)
      .catch(() => undefined);

    fetchOfflineManifest(withBase(), academySlug)
      .then(setManifest)
      .catch((cause) =>
        setManifestError(cause instanceof Error ? cause.message : 'فهرست دانلود در دسترس نیست.')
      );
  }, [academyId, academySlug]);

  useEffect(() => {
    let cancelled = false;
    storedDownloadState(academySlug)
      .then((state) => {
        if (cancelled) return;
        setRecord(state.record);
        setDownloadState(state.status);
        if (state.status === 'evicted') {
          setOfflineMessage(
            'دانلود قبلی در حافظهٔ مرورگر پیدا نشد؛ برای مطالعهٔ آفلاین دوباره دانلود کن.'
          );
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [academySlug]);

  useEffect(() => {
    if (!manifest) return;
    let cancelled = false;
    downloadStatus(manifest)
      .then((state) => {
        if (cancelled) return;
        setRecord(state.record);
        setDownloadState(state.status);
        if (state.status === 'evicted') {
          setOfflineMessage(
            'دانلود قبلی در حافظهٔ مرورگر پیدا نشد؛ برای مطالعهٔ آفلاین دوباره دانلود کن.'
          );
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [manifest]);

  useEffect(() => {
    if (theme !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => applyThemeChoice('system', false);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, [theme]);

  // The header button and this panel control the same choice; keep the
  // segmented control in sync when the theme is changed outside the panel.
  useEffect(() => {
    const onExternalChange = (event: Event) => {
      const detail = (event as CustomEvent<{ theme?: 'light' | 'dark'; source?: string }>).detail;
      if (detail?.source === 'toggle' && detail.theme) setTheme(detail.theme);
    };
    window.addEventListener('athena:themechange', onExternalChange);
    return () => window.removeEventListener('athena:themechange', onExternalChange);
  }, []);

  function applyThemeChoice(choice: ThemeChoice, persist = true): void {
    setTheme(choice);
    const resolved = resolvedTheme(choice);
    document.documentElement.dataset.theme = resolved;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = resolved === 'dark' ? '#0f1013' : '#f7f6f2';
    window.dispatchEvent(
      new CustomEvent('athena:themechange', { detail: { theme: resolved, source: 'settings' } })
    );
    if (!persist) return;
    try {
      if (choice === 'system') window.localStorage.removeItem(THEME_KEY);
      else window.localStorage.setItem(THEME_KEY, choice);
    } catch {
      setError('تنظیم تم ذخیره نشد؛ فقط برای این صفحه اعمال شد.');
    }
  }

  async function saveLearningSettings() {
    if (!prefsReady || prefsBusy) return;
    setPrefsBusy(true);
    setPrefsMessage('');
    setError('');
    try {
      await savePreferences(academyId, preferences);
      setPrefsMessage('تنظیمات جلسه ذخیره شد.');
    } catch (cause) {
      setError(storageErrorMessage(cause));
    } finally {
      setPrefsBusy(false);
    }
  }

  async function startDownload() {
    if (!manifest || offlineBusy) return;
    setOfflineBusy(true);
    setOfflineMessage('');
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const next = await downloadAcademy(manifest, {
        signal: controller.signal,
        onProgress: (done, total, bytes) => setOfflineProgress({ done, total, bytes })
      });
      setRecord(next);
      setDownloadState('ready');
      setOfflineMessage('آکادمی کامل دانلود و بررسی شد. حالا بدون اتصال هم باز می‌شود.');
      setOfflineProgress(null);
    } catch (cause) {
      setOfflineMessage(cause instanceof Error ? cause.message : 'دانلود کامل نشد.');
      setOfflineProgress(null);
    } finally {
      setOfflineBusy(false);
      abortRef.current = null;
    }
  }

  async function removeDownload() {
    setOfflineBusy(true);
    setOfflineMessage('');
    try {
      await deleteAcademyDownload(academySlug);
      setRecord(undefined);
      setDownloadState('absent');
      setConfirmDelete(false);
      setOfflineMessage('دانلود آفلاین حذف شد. پیشرفت و یادداشت‌های تو حذف نشدند.');
    } catch {
      setOfflineMessage('حذف دانلود کامل نشد.');
    } finally {
      setOfflineBusy(false);
    }
  }

  async function downloadBackup(scope: 'all' | 'academy', announce = true): Promise<boolean> {
    try {
      const ids = scope === 'all' ? academies.map((item) => item.id) : [academyId];
      const backup = await exportBackup({ academyIds: ids, scope });
      // Compact JSON so the downloaded byte size is exactly backupBytes(backup)
      // — the same measure preview and import enforce.
      const bytes = backupBytes(backup);
      const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      const date = new Date().toISOString().slice(0, 10);
      anchor.href = url;
      anchor.download = `athena-${scope === 'all' ? 'all' : academySlug}-${date}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      const at = Date.now();
      await setMeta('last-backup', { at, scope });
      setLastBackup({ at, scope });
      if (announce) {
        setBackupMessage(
          bytes > MAX_BACKUP_BYTES
            ? `پشتیبان ${bytesLabel(bytes)} دانلود شد، اما از حد مجاز بازیابی (${bytesLabel(MAX_BACKUP_BYTES)}) بزرگ‌تر است و در این نسخه قابل بازیابی نیست.`
            : `پشتیبان ${bytesLabel(bytes)} آماده شد. فایل را جای امن نگه دار.`
        );
      }
      return true;
    } catch (cause) {
      setBackupError(storageErrorMessage(cause));
      return false;
    }
  }

  async function runExport(scope: 'all' | 'academy') {
    if (backupBusy) return;
    setBackupBusy('export');
    setBackupMessage('');
    setBackupError('');
    await downloadBackup(scope);
    setBackupBusy(null);
  }

  async function onImportFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    setImportPreview(null);
    setImportRaw(null);
    setImportFileName('');
    setBackupMessage('');
    setBackupError('');
    if (!file) return;
    setImportFileName(file.name);
    try {
      if (file.size > MAX_BACKUP_BYTES) {
        setBackupError(`حجم فایل بیش از ${bytesLabel(MAX_BACKUP_BYTES)} است.`);
        input.value = '';
        return;
      }
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const preview = previewBackup(
        parsed,
        academies.map((item) => item.id)
      );
      setImportPreview(preview);
      if (preview.ok) setImportRaw(parsed);
    } catch {
      setBackupError('فایل یک JSON معتبر نیست. هیچ داده‌ای تغییر نکرد.');
    } finally {
      input.value = '';
    }
  }

  async function runImport() {
    if (!restorePlan?.ok || backupBusy) return;
    setBackupBusy('import');
    setBackupError('');
    setBackupMessage('');
    try {
      const backedUp = await downloadBackup(importTarget === 'all' ? 'all' : 'academy');
      if (!backedUp) return;
      await applyRestore(restorePlan.plan);
      clearStudyMirrors(importTarget === 'all' ? undefined : academyId);
      for (const academy of restorePlan.plan.backup.academies) {
        for (const bookmark of academy.bookmarks) {
          writeStudyMirror(academy.academyId, bookmark.contentId, { bookmarked: true });
        }
        for (const note of academy.notes) {
          if (note.contentId) {
            writeStudyMirror(academy.academyId, note.contentId, { hasNote: true });
          }
        }
      }
      setBackupMessage(
        'بازیابی کامل شد. برای دیدن داده‌های بازیابی‌شده، صفحه را دوباره بارگذاری کن.'
      );
      setImportPreview(null);
      setImportRaw(null);
      setImportFileName('');
    } catch (cause) {
      setBackupError(cause instanceof Error ? cause.message : storageErrorMessage(cause));
    } finally {
      setBackupBusy(null);
    }
  }

  async function confirmReset() {
    if (!resetScope || resetBusy) return;
    setResetBusy(true);
    setResetMessage('');
    setError('');
    try {
      const ids = resetScope === 'all' ? academies.map((item) => item.id) : [academyId];
      await resetLearningData({ academyIds: ids });
      for (const id of ids) clearStudyMirrors(id);
      setResetMessage('داده‌های یادگیری پاک شدند. تنظیمات و دانلودهای آفلاین باقی ماندند.');
      setResetScope(null);
      const nextStats = await getStorageStats(academyId);
      setStats(nextStats);
    } catch (cause) {
      setError(storageErrorMessage(cause));
    } finally {
      setResetBusy(false);
    }
  }

  async function requestPersistent() {
    try {
      if (!navigator.storage?.persist) {
        setPersistent(false);
        return;
      }
      const granted = await navigator.storage.persist();
      setPersistent(granted);
    } catch {
      setPersistent(false);
    }
  }

  const allowedAcademyIds = useMemo(() => academies.map((item) => item.id), [academies]);
  const restorePlan = useMemo(() => {
    if (!importRaw) return null;
    return planRestore(importRaw, {
      target: importTarget === 'all' ? { kind: 'all' } : { kind: 'academy', academyId },
      allowedAcademyIds
    });
  }, [importRaw, importTarget, academyId, allowedAcademyIds]);
  const compatibility = restorePlan?.ok
    ? {
        ok: true,
        message:
          importTarget === 'all'
            ? 'داده‌های همهٔ آکادمی‌های این نسخه با فایل جایگزین می‌شوند.'
            : `فقط داده‌های ${academyName} با فایل جایگزین می‌شوند.`
      }
    : { ok: false, message: restorePlan?.error ?? '' };
  const stale = downloadState === 'stale';
  const offlineStatus =
    downloadState === 'ready'
      ? 'آمادهٔ آفلاین'
      : downloadState === 'stale'
        ? 'نسخهٔ تازه‌تر موجود است'
        : 'دانلود نشده';
  const effectiveTheme = theme;

  return (
    <div class="settings-panel">
      {error && (
        <div class="callout callout-danger" role="alert">
          <Icon name="alert" size={17} />
          <span>{error}</span>
        </div>
      )}

      <section class="settings-section" aria-labelledby="settings-theme">
        <div class="settings-head">
          <h2 id="settings-theme">ظاهر</h2>
          <p>تم روی همهٔ آکادمی‌ها اعمال می‌شود و پیش از نمایش صفحه بازیابی می‌شود.</p>
        </div>
        <div class="segmented" role="group" aria-label="تم">
          {(
            [
              ['light', 'روشن', 'sun'],
              ['dark', 'تاریک', 'moon'],
              ['system', 'سیستم', 'monitor']
            ] as Array<[ThemeChoice, string, 'sun' | 'moon' | 'monitor']>
          ).map(([value, label, icon]) => (
            <button
              type="button"
              aria-pressed={effectiveTheme === value}
              onClick={() => applyThemeChoice(value)}
            >
              <Icon name={icon} size={15} />
              {label}
            </button>
          ))}
        </div>
      </section>

      <section class="settings-section" aria-labelledby="settings-learning">
        <div class="settings-head">
          <h2 id="settings-learning">جلسهٔ روزانه</h2>
          <p>این اعداد فقط برنامهٔ پیشنهادی را تنظیم می‌کنند؛ هیچ محدودیت اجباری نمی‌سازند.</p>
        </div>
        <div class="settings-grid">
          <div class="field">
            <label for="setting-minutes">زمان تقریبی روزانه</label>
            <select
              id="setting-minutes"
              class="select"
              value={String(preferences.dailyMinutes)}
              disabled={!prefsReady}
              onChange={(event) =>
                setPreferences((current) => ({
                  ...current,
                  dailyMinutes: Number((event.target as HTMLSelectElement).value)
                }))
              }
            >
              {MINUTE_OPTIONS.map((minutes) => (
                <option value={minutes}>{fa(minutes)} دقیقه</option>
              ))}
            </select>
          </div>
          <div class="field">
            <label for="setting-new-cards">سقف کارت تازه در روز</label>
            <select
              id="setting-new-cards"
              class="select"
              value={String(preferences.newCardsPerDay)}
              disabled={!prefsReady}
              onChange={(event) =>
                setPreferences((current) => ({
                  ...current,
                  newCardsPerDay: Number((event.target as HTMLSelectElement).value)
                }))
              }
            >
              {CARD_OPTIONS.map((count) => (
                <option value={count}>{fa(count)} کارت</option>
              ))}
            </select>
          </div>
        </div>
        <div class="settings-actions">
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            disabled={!prefsReady || prefsBusy}
            onClick={saveLearningSettings}
          >
            {prefsBusy ? 'در حال ذخیره…' : 'ذخیرهٔ تنظیمات جلسه'}
          </button>
          {prefsMessage && (
            <span class="settings-status" role="status">
              {prefsMessage}
            </span>
          )}
        </div>
      </section>

      <section class="settings-section" aria-labelledby="settings-offline">
        <div class="settings-head">
          <h2 id="settings-offline">آفلاین</h2>
          <p>
            فقط محتوای همین آکادمی دانلود می‌شود. دانلود ناقص یا خطا هرگز «آماده» علامت نمی‌خورد و
            نسخهٔ کامل قبلی تا موفقیت نسخهٔ تازه حفظ می‌شود.
          </p>
        </div>
        {!offlineSupported() ? (
          <p class="settings-muted">این مرورگر از حافظهٔ آفلاین پشتیبانی نمی‌کند.</p>
        ) : (
          <div class="offline-box">
            <div class="offline-status-row">
              <span class={`badge${record ? ' badge-success' : ''}`}>{offlineStatus}</span>
              <span class="settings-muted">
                {record
                  ? `${bytesLabel(record.totalBytes)} · ${formatDateTime(record.downloadedAt)}`
                  : manifest
                    ? `حدود ${bytesLabel(manifest.totalBytes)} · ${fa(manifest.files.length)} فایل`
                    : 'فهرست دانلود در دسترس نیست'}
              </span>
            </div>
            {manifestError && <p class="settings-muted">{manifestError}</p>}
            {offlineProgress && (
              <div class="offline-progress">
                <div
                  class="progress-track"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={offlineProgress.total}
                  aria-valuenow={offlineProgress.done}
                >
                  <div
                    class="progress-fill"
                    style={{
                      inlineSize: `${Math.round((offlineProgress.done / offlineProgress.total) * 100)}%`
                    }}
                  />
                </div>
                <span>
                  {fa(offlineProgress.done)} از {fa(offlineProgress.total)} فایل ·{' '}
                  {bytesLabel(offlineProgress.bytes)}
                </span>
              </div>
            )}
            <div class="settings-actions">
              {record && !stale ? (
                <span class="settings-status">این آکادمی برای مطالعهٔ بدون اتصال آماده است.</span>
              ) : (
                <button
                  type="button"
                  class="btn btn-secondary btn-sm"
                  disabled={!manifest || offlineBusy}
                  onClick={startDownload}
                >
                  {offlineBusy ? 'در حال دانلود…' : record ? 'دانلود نسخهٔ تازه' : 'دانلود آکادمی'}
                </button>
              )}
              {offlineBusy && abortRef.current && (
                <button
                  type="button"
                  class="btn btn-ghost btn-sm"
                  onClick={() => abortRef.current?.abort()}
                >
                  لغو
                </button>
              )}
              {record && !confirmDelete && (
                <button
                  type="button"
                  class="btn btn-ghost btn-sm"
                  onClick={() => setConfirmDelete(true)}
                >
                  حذف دانلود
                </button>
              )}
              {confirmDelete && (
                <span class="inline-confirm">
                  دانلود حذف شود؟ پیشرفت و یادداشت‌ها باقی می‌مانند.
                  <button
                    type="button"
                    class="btn btn-danger btn-sm"
                    disabled={offlineBusy}
                    onClick={removeDownload}
                  >
                    بله، حذف کن
                  </button>
                  <button
                    type="button"
                    class="btn btn-ghost btn-sm"
                    onClick={() => setConfirmDelete(false)}
                  >
                    انصراف
                  </button>
                </span>
              )}
            </div>
            {offlineMessage && (
              <p class="settings-status" role="status">
                {offlineMessage}
              </p>
            )}
          </div>
        )}
      </section>

      <section class="settings-section" aria-labelledby="settings-backup">
        <div class="settings-head">
          <h2 id="settings-backup">پشتیبان و بازیابی</h2>
          <p>
            پشتیبان شامل پیشرفت، یادداشت‌ها، نشانک‌ها و تنظیمات است. بازیابی به‌صورت جایگزینی انجام
            می‌شود و پیش از هر تغییر، یک پشتیبان فعلی دانلود می‌کند. فایل پشتیبان می‌تواند یادداشت
            شخصی داشته باشد؛ آن را خصوصی نگه دار.
          </p>
          {lastBackup && (
            <p class="settings-muted">آخرین پشتیبان: {formatDateTime(lastBackup.at)}</p>
          )}
        </div>
        <div class="settings-actions">
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            disabled={backupBusy !== null}
            onClick={() => runExport('academy')}
          >
            <Icon name="download" size={15} />
            پشتیبان این آکادمی
          </button>
          {academies.length > 1 && (
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              disabled={backupBusy !== null}
              onClick={() => runExport('all')}
            >
              <Icon name="download" size={15} />
              پشتیبان همهٔ آکادمی‌ها
            </button>
          )}
        </div>

        <div class="import-box">
          <h3>بازیابی از فایل</h3>
          {academies.length > 1 && (
            <div class="field">
              <label for="import-target">محدودهٔ بازیابی</label>
              <select
                id="import-target"
                class="select"
                value={importTarget}
                onChange={(event) => {
                  setImportTarget((event.target as HTMLSelectElement).value as 'all' | 'current');
                  setImportPreview(null);
                  setImportRaw(null);
                }}
              >
                <option value="current">فقط {academyName}</option>
                <option value="all">همهٔ آکادمی‌ها</option>
              </select>
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            class="sr-only"
            onChange={onImportFile}
            aria-label="انتخاب فایل پشتیبان"
          />
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={backupBusy !== null}
          >
            <Icon name="upload" size={15} />
            انتخاب فایل پشتیبان
          </button>
          {importFileName && <span class="settings-muted">{importFileName}</span>}

          {importPreview && !importPreview.ok && (
            <p class="form-error" role="alert">
              {importPreview.error}
            </p>
          )}
          {importPreview?.ok && (
            <div class="backup-preview">
              <p>
                {fa(importPreview.summary.academies)} آکادمی ·{' '}
                {fa(importPreview.summary.reviewStates)} وضعیت مرور ·{' '}
                {fa(importPreview.summary.attempts)} تلاش · {fa(importPreview.summary.notes)}{' '}
                یادداشت · {bytesLabel(importPreview.summary.bytes)}
              </p>
              <p>تاریخ فایل: {formatDateTime(importPreview.summary.exportedAt)}</p>
              <p class={`settings-muted${!compatibility.ok ? ' form-error' : ''}`}>
                {compatibility.message}
              </p>
              <button
                type="button"
                class="btn btn-danger btn-sm"
                disabled={!compatibility.ok || backupBusy !== null}
                onClick={runImport}
              >
                {backupBusy === 'import' ? 'در حال بازیابی…' : 'بازیابی و جایگزینی'}
              </button>
            </div>
          )}
        </div>
        {backupMessage && (
          <p class="settings-status" role="status">
            {backupMessage}
          </p>
        )}
        {backupError && (
          <p class="form-error" role="alert">
            {backupError}
          </p>
        )}
      </section>

      <section class="settings-section" aria-labelledby="settings-storage">
        <div class="settings-head">
          <h2 id="settings-storage">فضای ذخیره‌سازی</h2>
          <p>
            داده در IndexedDB همین مرورگر است. مرورگر می‌تواند آن را تحت فشار فضا پاک کند؛ پشتیبان
            تنها راه نگهداری مطمئن است.
          </p>
        </div>
        <div class="storage-summary">
          <span>
            {storageEstimate
              ? `${bytesLabel(storageEstimate.usage)} از ${bytesLabel(storageEstimate.quota)}`
              : 'در حال خواندن وضعیت فضا…'}
          </span>
          <span class="settings-muted">
            {stats
              ? `${fa(stats.reviewStates)} کارت مرورشده · ${fa(stats.attempts)} تلاش · ${fa(stats.notes)} یادداشت`
              : ''}
          </span>
        </div>
        <div class="settings-actions">
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            onClick={requestPersistent}
            disabled={persistent === true}
          >
            {persistent === true
              ? 'ذخیره‌سازی پایدار فعال است'
              : persistent === false
                ? 'درخواست ذخیره‌سازی پایدار دوباره'
                : 'درخواست ذخیره‌سازی پایدار'}
          </button>
          {persistent === false && (
            <span class="settings-muted">مرورگر درخواست را نپذیرفت؛ پشتیبان‌گیری را جدی بگیر.</span>
          )}
        </div>
      </section>

      <section class="settings-section danger-zone" aria-labelledby="settings-reset">
        <div class="settings-head">
          <h2 id="settings-reset">پاک کردن داده‌های یادگیری</h2>
          <p>
            این کار مرور، تلاش، نشانک، یادداشت و وضعیت چالش‌ها را پاک می‌کند. تنظیمات و دانلودهای
            آفلاین حذف نمی‌شوند. پیش از پاک کردن، پشتیبان بگیر.
          </p>
        </div>
        {!resetScope ? (
          <div class="settings-actions">
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              onClick={() => setResetScope('current')}
            >
              پاک کردن داده‌های {academyName}
            </button>
            {academies.length > 1 && (
              <button
                type="button"
                class="btn btn-ghost btn-sm"
                onClick={() => setResetScope('all')}
              >
                پاک کردن داده‌های همهٔ آکادمی‌ها
              </button>
            )}
          </div>
        ) : (
          <div class="inline-confirm danger">
            <p>
              {resetScope === 'all'
                ? 'داده‌های یادگیری همهٔ آکادمی‌ها پاک شود؟'
                : `داده‌های یادگیری ${academyName} پاک شود؟`}
            </p>
            <button
              type="button"
              class="btn btn-danger btn-sm"
              disabled={resetBusy}
              onClick={confirmReset}
            >
              {resetBusy ? 'در حال پاک کردن…' : 'بله، پاک کن'}
            </button>
            <button type="button" class="btn btn-ghost btn-sm" onClick={() => setResetScope(null)}>
              انصراف
            </button>
          </div>
        )}
        {resetMessage && (
          <p class="settings-status" role="status">
            {resetMessage}
          </p>
        )}
      </section>
    </div>
  );
}
