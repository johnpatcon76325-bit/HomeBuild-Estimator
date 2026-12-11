/**
 * `next build` for the server, or a static `out/` export when GITHUB_PAGES=true.
 * Route handlers cannot be part of `output: 'export'`, so the Pages build
 * moves app/api aside and puts it back when the build finishes.
 */
import { spawnSync } from "node:child_process";
import { existsSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pages = process.env.GITHUB_PAGES === "true";
const apiDir = join(root, "app/api");
const stashDir = join(root, ".pages-api-stash");
let moved = false;

try {
  if (pages && existsSync(apiDir)) {
    renameSync(apiDir, stashDir);
    moved = true;
  }
  const nextBin = join(root, "node_modules/next/dist/bin/next");
  const result = spawnSync(process.execPath, [nextBin, "build"], {
    cwd: root,
    stdio: "inherit",
    env: process.env,
  });
  process.exitCode = result.status === null ? 1 : result.status;
} finally {
  if (moved && existsSync(stashDir)) {
    renameSync(stashDir, apiDir);
  }
}
