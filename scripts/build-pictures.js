// Makes small product pictures in web/pictures/ from Open Food Facts photos. Pictures that already exist are kept.
// "--limit 50" makes only the first 50, for a quick check.
import { existsSync } from "node:fs";
import { mkdir, readFile, rename } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { HIDDEN, photoUrl } from "../src/pictures.js";

const SIZE = 144; // Shown at up to 64 px, so it stays sharp on phone screens.
const WORKERS = 24;
const MAX_FAILED = 0.05;

const dir = fileURLToPath(new URL("../web/pictures/", import.meta.url));
await mkdir(dir, { recursive: true });
const all = JSON.parse(await readFile(new URL("../src/pictures.json", import.meta.url), "utf8"));
const limitAt = process.argv.indexOf("--limit");
const limit = limitAt < 0 ? Infinity : Number(process.argv[limitAt + 1]);
const queue = Object.entries(all).filter(([k]) => !HIDDEN.has(k)).slice(0, limit).filter(([k]) => !existsSync(`${dir}${k}.webp`));
const total = queue.length;

async function makePicture([barcode, [photo, angle = 0, left = 0, top = 0, right = 1000, bottom = 1000]]) {
	const response = await fetch(photoUrl(barcode, photo), { signal: AbortSignal.timeout(20_000) });
	if (!response.ok) throw new Error(`HTTP ${response.status}`);
	// The crop was measured on the rotated photo, so rotation is finished first.
	const { data, info } = await sharp(Buffer.from(await response.arrayBuffer())).rotate(angle).toBuffer({ resolveWithObject: true });
	const x = Math.floor((left / 1000) * info.width);
	const y = Math.floor((top / 1000) * info.height);
	const width = Math.max(1, Math.round(((right - left) / 1000) * info.width));
	const height = Math.max(1, Math.round(((bottom - top) / 1000) * info.height));
	const file = `${dir}${barcode}.webp`;
	await sharp(data)
		.extract({ left: x, top: y, width: Math.min(width, info.width - x), height: Math.min(height, info.height - y) })
		.resize(SIZE, SIZE, { fit: "inside", withoutEnlargement: true })
		.webp({ quality: 70 })
		.toFile(`${file}.tmp`);
	await rename(`${file}.tmp`, file);
}

const failed = [];
await Promise.all(Array.from({ length: WORKERS }, async () => {
	for (let job; (job = queue.pop()); ) {
		try {
			await makePicture(job).catch(() => makePicture(job));
		} catch (err) {
			failed.push(`${job[0]}: ${err.message}`);
		}
	}
}));
console.log(`New pictures: ${total - failed.length}, failed: ${failed.length}`);
for (const f of failed.slice(0, 10)) console.warn(f);
if (failed.length > Math.max(5, Object.keys(all).length * MAX_FAILED)) process.exitCode = 1;
