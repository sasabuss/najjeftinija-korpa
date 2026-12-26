// Builds web/data/ from the price lists in raw/.
import { mkdir, rename, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { buildCatalog, forBrowser } from "../src/catalog.js";
import { SOURCES } from "../src/sources.js";

const destination = new URL("../web/data/", import.meta.url);
const catalog = await buildCatalog(SOURCES, (i) => fileURLToPath(new URL(`../raw/${i.id}.csv`, import.meta.url)), new Date().toISOString().slice(0, 10));
const { info, rows } = forBrowser(catalog);

await mkdir(destination, { recursive: true });
async function writeJson(file, text) {
	await writeFile(new URL(`${file}.tmp`, destination), text);
	await rename(new URL(`${file}.tmp`, destination), new URL(file, destination));
	console.log(`${file}: ${(text.length / 1e6).toFixed(2)} MB, compressed ${(gzipSync(text).length / 1e6).toFixed(2)} MB`);
}
await writeJson("products.json", `[\n${rows.map((r) => JSON.stringify(r)).join(",\n")}\n]\n`);
await writeJson("info.json", JSON.stringify([info]));
console.table(catalog.report);
for (const s of catalog.skipped) console.warn(`SKIPPED ${s}`);
console.log(`Products: ${rows.length}, with a type: ${rows.filter((r) => r[7] >= 0).length}`);
