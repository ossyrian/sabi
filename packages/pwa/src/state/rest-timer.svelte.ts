import Type, { type Static } from "typebox";
import { Value } from "typebox/value";

import { clock } from "./clock.ts";

const STORAGE_KEY = "sabi.rest";
const VIBRATION_PATTERN = [200, 100, 200];

const RestSchema = Type.Object({ endsAt: Type.Number(), seconds: Type.Number() });

type Rest = Static<typeof RestSchema>;

function readRest(): Rest | null {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === null ? null : Value.Parse(RestSchema, JSON.parse(stored));
}

class RestTimer {
  #rest = $state.raw(readRest());
  #alarm: ReturnType<typeof setTimeout> | null = null;

  get remainingSeconds(): number | null {
    return this.#rest ? Math.ceil((this.#rest.endsAt - clock.now) / 1000) : null;
  }

  get totalSeconds(): number {
    return this.#rest ? this.#rest.seconds : 0;
  }

  start(seconds: number): void {
    this.#set({ endsAt: Date.now() + seconds * 1000, seconds });
  }

  extend(seconds: number): void {
    if (!this.#rest) {
      return;
    }
    const { endsAt, seconds: total } = this.#rest;
    this.#set({ endsAt: endsAt + seconds * 1000, seconds: total + seconds });
  }

  stop(): void {
    this.#clearAlarm();
    this.#rest = null;
    localStorage.removeItem(STORAGE_KEY);
  }

  #set(rest: Rest): void {
    this.#clearAlarm();
    this.#rest = rest;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rest));
    this.#alarm = setTimeout(() => {
      navigator.vibrate?.(VIBRATION_PATTERN);
    }, rest.endsAt - Date.now());
  }

  #clearAlarm(): void {
    if (this.#alarm !== null) {
      clearTimeout(this.#alarm);
    }
  }
}

export const restTimer = new RestTimer();
