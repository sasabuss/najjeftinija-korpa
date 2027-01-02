// Rebuilds src/pictures.json, the list of which photo belongs to which barcode. Run by hand, every few months:
//   curl -s https://openfoodfacts-ds.s3.eu-west-3.amazonaws.com/openfoodfacts-products.jsonl.gz | gunzip | npm run find:pictures
// The download is about 14 GB. It is read as a stream and never saved to the disk. Needs web/data/ from "npm run build:data".
import { readFile, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { HIDDEN, pickFront } from "../src/pictures.js";

const products = JSON.parse(await readFile(new URL("../web/data/products.json", import.meta.url), "utf8"));
// Keys with a colon belong to one chain only, so they are not real barcodes.
const wanted = new Set(products.map((p) => p[0]).filter((k) => /^\d+$/.test(k) && !HIDDEN.has(k)));

const found = new Map();
for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
	// Parsing every line would take hours, so the barcode is checked first.
	if (![...line.matchAll(/"code": ?"(\d+)"/g)].some((m) => wanted.has(m[1].replace(/^0+/, "")))) continue;
	const { code, images } = JSON.parse(line);
	const key = String(code).replace(/^0+/, "");
	const front = wanted.has(key) && pickFront(images);
	if (front) found.set(key, front);
}
if (found.size < 5000) throw new Error(`Only ${found.size} pictures found, so the old list stays.`);

const lines = [...found].sort(([a], [b]) => a.length - b.length || (a < b ? -1 : 1)).map(([k, v]) => `"${k}":${JSON.stringify(v)}`);
await writeFile(new URL("../src/pictures.json", import.meta.url), `{\n${lines.join(",\n")}\n}\n`);
console.log(`${found.size} of ${wanted.size} barcodes have a picture.`);
