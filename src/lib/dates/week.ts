import { TZDate } from "@date-fns/tz";
import { format, startOfWeek } from "date-fns";

const APP_TIMEZONE = process.env.APP_TIMEZONE ?? "Asia/Manila";

/**
 * Monday (yyyy-MM-dd) of the week containing `date` in the app timezone
 * (Asia/Manila). Matches SQL `date_trunc('week', now() at time zone 'Asia/Manila')::date`.
 */
export function weekStart(date: Date = new Date(), tz: string = APP_TIMEZONE): string {
  const zoned = new TZDate(date.getTime(), tz);
  return format(startOfWeek(zoned, { weekStartsOn: 1 }), "yyyy-MM-dd");
}

/** Human-readable duration, e.g. 83500 → "1:23". */
export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return "–";
  const total = Math.round(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}
