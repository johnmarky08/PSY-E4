// Self-host the image-compression worker script instead of loading it from a CDN
// (supply-chain hardening; also lets the CSP stay 'self'-only for scripts).
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const destDir = join(root, "public/vendor");
mkdirSync(destDir, { recursive: true });

const files = [
  [
    join(root, "node_modules/browser-image-compression/dist/browser-image-compression.js"),
    join(destDir, "browser-image-compression.js"),
  ],
  [
    join(root, "node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs"),
    join(destDir, "pdf.worker.min.mjs"),
  ],
];

for (const [source, destination] of files) {
  copyFileSync(source, destination);
  console.log(`copied ${source.split("/").at(-1)} to public/vendor/`);
}
