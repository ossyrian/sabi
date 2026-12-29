import { openPowerSync } from "@sabi/core/powersync";

export const engine = openPowerSync();
export const { database, sync: powerSync } = engine;
