import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const candidates = [
  join(root, "node_modules/pdfjs-dist/build/pdf.worker.min.mjs"),
  join(root, "node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs"),
];
const src = candidates.find((path) => existsSync(path));
if (!src) {
  console.warn("pdf.js worker not found; PDF plans will be unavailable until pdfjs-dist is installed.");
  process.exit(0);
}
const dest = join(root, "public/pdf.worker.min.mjs");
mkdirSync(dirname(dest), { recursive: true });
copyFileSync(src, dest);
console.log("Copied pdf.js worker to public/pdf.worker.min.mjs");
