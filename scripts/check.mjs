import { access, readFile } from "node:fs/promises";
import { constants } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export async function checkProject() {
  const htmlPath = resolve(root, "index.html");
  const appPath = resolve(root, "app.js");
  const html = await readFile(htmlPath, "utf8");
  const app = await readFile(appPath, "utf8");
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  const idSet = new Set(ids);
  const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);
  const selectorIds = [...app.matchAll(/document\.querySelector(?:All)?\(["']#([\w-]+)["']\)/g)]
    .map((match) => match[1]);
  const missingIds = [...new Set(selectorIds)].filter((id) => !idSet.has(id));

  if (duplicateIds.length) throw new Error(`Duplicate HTML IDs: ${[...new Set(duplicateIds)].join(", ")}`);
  if (missingIds.length) throw new Error(`App selectors missing from HTML: ${missingIds.join(", ")}`);

  const references = [
    ...html.matchAll(/<link\b[^>]*\bhref="([^"]+)"/g),
    ...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)
  ].map((match) => match[1]).filter((reference) => !/^(?:[a-z]+:|#|\/\/)/i.test(reference));

  for (const reference of references) {
    const assetPath = resolve(root, decodeURIComponent(reference.split(/[?#]/, 1)[0]));
    if (assetPath !== root && !assetPath.startsWith(`${root}${sep}`)) {
      throw new Error(`HTML asset points outside the project: ${reference}`);
    }
    await access(assetPath, constants.R_OK).catch(() => {
      throw new Error(`HTML asset does not exist: ${reference}`);
    });
  }

  const imports = [...app.matchAll(/\bfrom\s+["'](\.[^"']+)["']/g)].map((match) => match[1]);
  for (const reference of imports) {
    const importPath = resolve(root, reference);
    if (!importPath.startsWith(`${root}${sep}`)) throw new Error(`App import points outside the project: ${reference}`);
    await access(importPath, constants.R_OK).catch(() => {
      throw new Error(`App import does not exist: ${reference}`);
    });
  }

  if (!/<script\b[^>]*\btype="module"[^>]*\bsrc="\.\/app\.js"/.test(html)) {
    throw new Error("index.html must load app.js as a browser module.");
  }

  console.log(`Project check passed (${ids.length} unique element IDs, ${references.length} HTML assets).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await checkProject();
}
