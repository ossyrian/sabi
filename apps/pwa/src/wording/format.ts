import type { Block, RepRange, SetEntry } from "@sabi/core";
import * as copy from "../copy.generated.ts";

const DAY_MS = 86_400_000;

const dateFormat = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const relativeFormat = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

function padTwo(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatClock(seconds: number): string {
  const total = Math.abs(Math.trunc(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = padTwo(total % 60);
  const time = hours > 0 ? `${hours}:${padTwo(minutes)}:${rest}` : `${minutes}:${rest}`;
  return seconds < 0 ? `+${time}` : time;
}

export function secondsBetween(start: string, end: number): number {
  return Math.max(0, Math.floor((end - Date.parse(start)) / 1000));
}

export function formatDate(timestamp: string): string {
  return dateFormat.format(new Date(timestamp));
}

function startOfDay(time: number): number {
  return new Date(time).setHours(0, 0, 0, 0);
}

export function formatDaysAgo(timestamp: string, now: number): string {
  const days = Math.round((startOfDay(Date.parse(timestamp)) - startOfDay(now)) / DAY_MS);
  return relativeFormat.format(days, "day");
}

export function formatReps(reps: RepRange): string {
  return reps.min === reps.max ? String(reps.min) : `${reps.min}–${reps.max}`;
}

export function formatEntry(entry: SetEntry): string {
  const reps = entry.reps ?? 0;
  return entry.load === null
    ? copy.history_set_without_load({ reps })
    : copy.history_set({ load: entry.load, reps });
}

export function blockKind(block: Block): string | null {
  if (block.exercises.length === 1) return null;
  return block.exercises.length === 2 ? copy.shared_superset : copy.shared_circuit;
}
