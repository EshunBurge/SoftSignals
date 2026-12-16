import { copyFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkProject } from "./check.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = resolve(root, "dist");
const files = [
  "index.html",
  "styles.css",
  "app.js",
  "src/generator.js"
];

await checkProject();
await mkdir(resolve(output, "src"), { recursive: true });
for (const file of files) {
  await copyFile(resolve(root, file), resolve(output, file));
}
console.log(`Built ${files.length} files into ${output}`);
