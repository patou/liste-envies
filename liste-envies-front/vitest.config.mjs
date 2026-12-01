import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    server: {
      deps: {
        // Akita publie des imports ESM sans extension : Vitest doit les traiter lui-même.
        inline: [/@datorama\/akita/, /akita-filters-plugin/]
      }
    }
  }
});
