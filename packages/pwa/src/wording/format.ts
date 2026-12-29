import type { Block, RepRange } from "@sabi/core/models/program";
import type { SetEntry } from "@sabi/core/models/workout-set";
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

function formatDuration(total: number): string {
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = padTwo(total % 60);
  return hours > 0 ? `${hours}:${padTwo(minutes)}:${rest}` : `${minutes}:${rest}`;
}

export function formatClock(seconds: number): string {
  const duration = formatDuration(Math.abs(Math.trunc(seconds)));
  return seconds < 0 ? `+${duration}` : duration;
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

function formatResult(load: number | null, reps: number): string {
  return load === null ? copy.history_set_without_load({ reps }) : copy.history_set({ load, reps });
}

export function formatEntry({ load, reps }: SetEntry): string {
  return formatResult(load, reps ?? 0);
}

function multiKind(count: number): string {
  return count === 2 ? copy.shared_superset : copy.shared_circuit;
}

export function blockKind({ exercises }: Block): string | null {
  return exercises.length === 1 ? null : multiKind(exercises.length);
}
