// Ecrit src/environments/build-info.ts avant le build (CI).
// Variables : BUILD_LABEL (ex. "v8.1.1" ou "ma-branche @ a1b2c3d"), BUILD_COMMIT (sha complet).
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const clean = (value) => String(value ?? "").replace(/[^\w@ ./:+-]/g, "").slice(0, 120);
const label = clean(process.env.BUILD_LABEL) || "dev";
const commit = clean(process.env.BUILD_COMMIT).slice(0, 40);

const content = `// Fichier genere par scripts/write-build-info.mjs, ne pas modifier a la main.
export const buildInfo = {
  label: ${JSON.stringify(label)},
  commit: ${JSON.stringify(commit)}
};
`;
writeFileSync(fileURLToPath(new URL("../src/environments/build-info.ts", import.meta.url)), content);
console.log(`build-info: ${label} ${commit}`);
