import { getLanguageMeta, LanguageCode, translate } from "@/i18n";

export function formatLocalizedNumber(value: number, lang: LanguageCode, maxFraction = 1): string {
  const meta = getLanguageMeta(lang);
  try {
    return new Intl.NumberFormat(meta.bcp47, {
      maximumFractionDigits: maxFraction,
    }).format(value);
  } catch {
    return new Intl.NumberFormat("en-IN", { maximumFractionDigits: maxFraction }).format(value);
  }
}

export function formatDistance(meters: number, lang: LanguageCode): string {
  if (meters < 1000) {
    const rounded = Math.max(10, Math.round(meters / 10) * 10);
    return `${formatLocalizedNumber(rounded, lang, 0)} ${translate(lang, "units.m")}`;
  }
  const km = meters / 1000;
  return `${formatLocalizedNumber(km, lang, km >= 10 ? 0 : 1)} ${translate(lang, "units.km")}`;
}

export function formatDuration(seconds: number, lang: LanguageCode): string {
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  if (totalMinutes < 60) {
    return `${formatLocalizedNumber(totalMinutes, lang, 0)} ${translate(lang, "units.min")}`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (mins === 0) {
    return `${formatLocalizedNumber(hours, lang, 0)} ${translate(lang, "units.hr")}`;
  }
  return `${formatLocalizedNumber(hours, lang, 0)} ${translate(lang, "units.hr")} ${formatLocalizedNumber(mins, lang, 0)} ${translate(lang, "units.min")}`;
}

export function formatLocalizedDate(isoDate: string, lang: LanguageCode): string {
  const meta = getLanguageMeta(lang);
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  try {
    return new Intl.DateTimeFormat(meta.bcp47, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  }
}

export function formatArrivalClock(durationSeconds: number, lang: LanguageCode): string {
  const meta = getLanguageMeta(lang);
  const arrival = new Date(Date.now() + durationSeconds * 1000);
  try {
    return new Intl.DateTimeFormat(meta.bcp47, {
      hour: "numeric",
      minute: "2-digit",
    }).format(arrival);
  } catch {
    return new Intl.DateTimeFormat("en-IN", {
      hour: "numeric",
      minute: "2-digit",
    }).format(arrival);
  }
}
