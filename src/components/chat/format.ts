const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MO = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const DAY = 86_400_000;

export type Bucket = "Pinned" | "Today" | "Previous 7 days" | "Older";
export const BUCKETS: Bucket[] = ["Pinned", "Today", "Previous 7 days", "Older"];

export function bucketOf(iso: string, pinned: boolean, now = new Date()): Bucket {
  if (pinned) return "Pinned";
  const age = startOfDay(now) - startOfDay(new Date(iso));
  if (age <= 0) return "Today";
  if (age < 7 * DAY) return "Previous 7 days";
  return "Older";
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Compact mono date for list rows: 14:05 today, Mon 02 this week, 2 Dec otherwise. */
export function rowDate(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const age = startOfDay(now) - startOfDay(d);
  if (age <= 0) return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (age < 7 * DAY) return `${WD[d.getDay()]} ${d.getDate()}`;
  return `${d.getDate()} ${MO[d.getMonth()]}`;
}

/** "Mon 2 Dec" */
export function renewDate(iso: string): string {
  const d = new Date(iso);
  return `${WD[d.getDay()]} ${d.getDate()} ${MO[d.getMonth()]}`;
}

export const fmtInt = (n: number) => n.toLocaleString("en-US");

export function fmtDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)}s`;
  return `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`;
}

/** Estimated tokens for a draft: chars / 3, as the server does. */
export const estimateTokens = (text: string) => Math.ceil(text.length / 3);
