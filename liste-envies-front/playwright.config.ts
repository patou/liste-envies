import { defineConfig, devices } from "@playwright/test";

// Tests e2e : la pile locale (Datastore + Auth émulés, backend, front construit) est démarrée
// par `yarn e2e:stack` avant `yarn e2e`. Voir e2e/README.md.
export default defineConfig({
  testDir: "./e2e/tests",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: {
    timeout: 10_000,
    // Bases visuelles : générées sur Linux CI uniquement (le rendu des polices change selon l'OS).
    toHaveScreenshot: { maxDiffPixelRatio: 0.02, animations: "disabled", caret: "hide" }
  },
  updateSnapshots: process.env.E2E_BASELINES_UPDATE ? "all" : "missing",
  snapshotPathTemplate: "e2e/baselines/{arg}-{projectName}-{platform}{ext}",
  reporter: process.env.CI
    ? [["github"], ["list"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:8090",
    locale: "fr-FR",
    trace: "on",
    screenshot: "on"
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }]
});
