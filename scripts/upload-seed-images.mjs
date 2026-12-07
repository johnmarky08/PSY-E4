// Uploads the pictures of the PSY E4 default modules (supabase/seed/images) to the
// public `module-images` Storage bucket, at the exact paths seed.sql refers to.
//
//   node scripts/upload-seed-images.mjs
//
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (read from .env.local
// or .env, the same files the app uses). Safe to re-run: existing files are replaced.
// Run it once per Supabase project; files survive `reset.sql` and `wipe-content.sql`.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
for (const f of [".env.local", ".env"]) if (existsSync(join(root, f))) process.loadEnvFile(join(root, f));

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local (see .env.example).");
  process.exit(1);
}

const imgDir = join(root, "supabase/seed/images");
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(webp|jpe?g|png)$/.test(name)) files.push(p);
  }
};
walk(imgDir);

const types = { webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png" };
const supabase = createClient(url, key, { auth: { persistSession: false } });
let failed = 0;
for (const file of files) {
  const path = relative(imgDir, file).split(sep).join("/");
  const ext = path.split(".").pop();
  const { error } = await supabase.storage
    .from("module-images")
    .upload(path, readFileSync(file), { contentType: types[ext], upsert: true, cacheControl: "31536000" });
  if (error) {
    failed++;
    console.error(`FAILED ${path}: ${error.message}`);
  }
}
console.log(`Uploaded ${files.length - failed} of ${files.length} pictures to module-images.`);
if (failed) {
  console.error('If the error is "Bucket not found", run supabase/.bundle/setup.sql first (npm run db:bundle).');
  process.exit(1);
}

// The files were replaced at the same paths, and they are cached for a year, so
// change the ?v= on every image URL. Commit url.ts and deploy to reach devices.
const urlFile = join(root, "src/lib/images/url.ts");
const version = String(Math.floor(Date.now() / 1000));
const source = readFileSync(urlFile, "utf8");
const pattern = /export const MODULE_IMAGE_VERSION = "[^"]*";/;
if (!pattern.test(source)) {
  console.error(`Could not find MODULE_IMAGE_VERSION in ${relative(root, urlFile)}; bump it by hand.`);
  process.exit(1);
}
writeFileSync(urlFile, source.replace(pattern, `export const MODULE_IMAGE_VERSION = "${version}";`));
console.log(`Set MODULE_IMAGE_VERSION to ${version}. Commit src/lib/images/url.ts and deploy so devices load the new pictures.`);
