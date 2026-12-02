const faNumber = new Intl.NumberFormat('fa-IR');
const faDateLong = new Intl.DateTimeFormat('fa-IR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long'
});
const faDateFull = new Intl.DateTimeFormat('fa-IR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric'
});
const faDateShort = new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'short' });
const faDateTime = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'medium',
  timeStyle: 'short'
});

/** Formats a number with Persian digits. IDs, DOIs and URLs must not use this. */
export function fa(n: number): string {
  return faNumber.format(n);
}

/** Years are labels, not quantities: no thousands separator. */
export function yearFa(year: number): string {
  return new Intl.NumberFormat('fa-IR', { useGrouping: false }).format(year);
}

export function faPercent(value: number, fractionDigits = 0): string {
  return new Intl.NumberFormat('fa-IR', {
    style: 'percent',
    maximumFractionDigits: fractionDigits
  }).format(value);
}

export function formatDateLong(value: string | number | Date): string {
  return faDateLong.format(toDate(value));
}

export function formatDateFull(value: string | number | Date): string {
  return faDateFull.format(toDate(value));
}

export function formatDateShort(value: string | number | Date): string {
  return faDateShort.format(toDate(value));
}

export function formatDateTime(value: string | number | Date): string {
  return faDateTime.format(toDate(value));
}

/** A calendar date bundled without a time is interpreted as a stable local date. */
function toDate(value: string | number | Date): Date {
  if (value instanceof Date) return value;
  if (typeof value === 'number') return new Date(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
  }
  return new Date(value);
}

export function minutesFa(minutes: number): string {
  return `${fa(minutes)} دقیقه`;
}

/** Human-readable interval for rating previews, using Persian digits. */
export function formatIntervalMs(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return `${fa(minutes)} دقیقه`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${fa(hours)} ساعت`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${fa(days)} روز`;
  if (days < 365) return `${fa(Math.round(days / 30))} ماه`;
  return `${fa(Math.round(days / 365))} سال`;
}
