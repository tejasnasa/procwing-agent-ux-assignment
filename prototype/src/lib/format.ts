/**
 * Formatting helpers for ProcWing. Everything is deterministic: dates are read
 * from the ISO string in IST (the seed's offset) and the clock is fixed at
 * NOW_ISO (Tue 22 Dec 2026, 09:30 IST). The real system clock is never read.
 */

export const NOW_DATE = "2026-12-22";
export const NOW_ISO = "2026-12-22T09:30:00+05:30";
export const YESTERDAY_DATE = "2026-12-21";
export const MONTH_END = "2026-12-31";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Indian digit grouping with the rupee sign: 167610 -> ₹1,67,610. */
export function inr(n: number): string {
  const rounded = Math.round(n);
  const neg = rounded < 0;
  const digits = Math.abs(rounded).toString();
  let grouped: string;
  if (digits.length <= 3) {
    grouped = digits;
  } else {
    const last3 = digits.slice(-3);
    const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
    grouped = `${rest},${last3}`;
  }
  return `${neg ? "−" : ""}₹${grouped}`;
}

/** Lakh / crore shorthand used in headlines: 1937160 -> ₹19.4L. */
export function inrCompact(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(1)}Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(1)}L`;
  return inr(n);
}

interface Ymd {
  y: number;
  m: number;
  d: number;
}

function ymd(iso: string): Ymd {
  return { y: Number(iso.slice(0, 4)), m: Number(iso.slice(5, 7)), d: Number(iso.slice(8, 10)) };
}

function utcMs(iso: string): number {
  const { y, m, d } = ymd(iso);
  return Date.UTC(y, m - 1, d);
}

function weekdayIndex(iso: string): number {
  return new Date(utcMs(iso)).getUTCDay();
}

/** "Tue 22 Dec" */
export function dateShort(iso: string): string {
  const { m, d } = ymd(iso);
  return `${WEEKDAYS[weekdayIndex(iso)]} ${d} ${MONTHS[m - 1]}`;
}

/** "12 Dec" */
export function dateDayMonth(iso: string): string {
  const { m, d } = ymd(iso);
  return `${d} ${MONTHS[m - 1]}`;
}

/** "31 Jan 2027" */
export function dateFull(iso: string): string {
  const { y, m, d } = ymd(iso);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "Tuesday, 22 December" */
export function dateLong(iso: string): string {
  const { m, d } = ymd(iso);
  return `${WEEKDAYS_LONG[weekdayIndex(iso)]}, ${d} ${MONTHS_LONG[m - 1]}`;
}

/** "9:30 am" read straight from the ISO string's IST wall clock. */
export function timeIst(iso: string): string {
  const hh = Number(iso.slice(11, 13));
  const mm = iso.slice(14, 16);
  const suffix = hh >= 12 ? "pm" : "am";
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${mm} ${suffix}`;
}

/** Whole days from `fromIso` to `toIso` (both YYYY-MM-DD…). */
export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((utcMs(toIso) - utcMs(fromIso)) / 86400000);
}

/** Add whole days to a YYYY-MM-DD date and return YYYY-MM-DD. */
export function addDaysIso(iso: string, n: number): string {
  const d = new Date(utcMs(iso) + n * 86400000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Whole days between an ISO timestamp's date and the fixed "today". */
export function daysAgo(iso: string): number {
  return daysBetween(iso, NOW_DATE);
}

export function daysUntil(iso: string): number {
  return daysBetween(NOW_DATE, iso);
}

/** "day" / "days" */
export function plural(n: number, one: string, many?: string): string {
  return n === 1 ? one : many ?? `${one}s`;
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
