// Ensures all runtime & dev dependencies declared in package.json exist in
// node_modules before starting Next.js (`predev` / `prebuild`), so pulling new
// commits that add packages (e.g. `lucide-react`) never fails with
// "Module not found: Can't resolve '...'" when `npm run dev` or `npm run build` runs.
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));

const allDeps = [
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.devDependencies ?? {}),
];

const missing = allDeps.filter(
  (name) => !existsSync(join(root, "node_modules", ...name.split("/"), "package.json")),
);

if (missing.length > 0) {
  console.log(
    `[ensure-deps] Installing missing packages (${missing.join(", ")})...`,
  );
  execSync("npm install --no-audit --no-fund", {
    cwd: root,
    stdio: "inherit",
  });
}
