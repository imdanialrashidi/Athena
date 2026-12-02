export function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

export class StorageError extends Error {
  code: 'unavailable' | 'quota' | 'blocked' | 'unknown';

  constructor(code: StorageError['code'], message: string) {
    super(message);
    this.name = 'StorageError';
    this.code = code;
  }
}

export function describeStorageError(error: unknown): StorageError {
  if (error instanceof StorageError) return error;
  const name = error instanceof Error ? error.name : '';
  if (name === 'QuotaExceededError') {
    return new StorageError('quota', 'فضای ذخیره‌سازی مرورگر پر شده است.');
  }
  if (name === 'VersionError' || name === 'InvalidStateError') {
    return new StorageError(
      'blocked',
      'نسخهٔ داده‌های ذخیره‌شده با این نسخهٔ آتنا سازگار نیست. یک تب دیگر ممکن است باز باشد.'
    );
  }
  if (!isIndexedDbAvailable()) {
    return new StorageError('unavailable', 'ذخیره‌سازی مرورگر در دسترس نیست.');
  }
  return new StorageError('unknown', 'ذخیرهٔ داده انجام نشد. فضای مرورگر و حالت خصوصی را بررسی کن.');
}

export function storageErrorMessage(error: unknown): string {
  const storageError = describeStorageError(error);
  switch (storageError.code) {
    case 'quota':
      return 'فضای ذخیره‌سازی مرورگر پر شده است. یک پشتیبان بگیر و داده‌های قدیمی یا دانلودهای آفلاین را پاک کن.';
    case 'unavailable':
      return 'این مرورگر ذخیره‌سازی محلی را در اختیار برنامه قرار نمی‌دهد. حالت عادی (نه خصوصی) را امتحان کن.';
    case 'blocked':
      return 'نسخهٔ داده‌های محلی سازگار نیست یا تب دیگری در حال استفاده است. مرورگر را دوباره باز کن؛ داده‌ها حذف نشده‌اند.';
    default:
      return storageError.message;
  }
}
