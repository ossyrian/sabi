import type { Plugin } from "vite";

import type { Copy } from "./copy-module.ts";
import { COPY_FILE, generateCopy } from "./generate-copy.ts";

export function copyPlugin(copy: Copy): Plugin {
  return {
    name: "sabi-copy",
    configureServer(server) {
      server.watcher.add(COPY_FILE);
      server.watcher.on("change", (file) => {
        if (file !== COPY_FILE) return;
        try {
          generateCopy();
        } catch (error) {
          server.config.logger.error(`copy.yaml was not used: ${String(error)}`);
        }
      });
    },
    transformIndexHtml(html) {
      return html.replaceAll(
        /%(\w+)%/g,
        (placeholder, key: string) => copy.get(key) ?? placeholder,
      );
    },
  };
}
