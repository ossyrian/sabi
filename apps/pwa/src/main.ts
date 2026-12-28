import { mount } from "svelte";

import "./app.css";
import App from "./App.svelte";
import { resumeSync } from "./sync/connection.svelte.ts";

const target = document.querySelector("#app");
if (!target) {
  throw new Error("index.html has no #app element");
}

mount(App, { target });

await navigator.storage?.persist();
await resumeSync();
