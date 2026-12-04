// Self-host the image-compression worker script instead of loading it from a CDN
// (supply-chain hardening; also lets the CSP stay 'self'-only for scripts).
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules/browser-image-compression/dist/browser-image-compression.js");
const destDir = join(root, "public/vendor");
mkdirSync(destDir, { recursive: true });
copyFileSync(src, join(destDir, "browser-image-compression.js"));
console.log("copied browser-image-compression.js to public/vendor/");
