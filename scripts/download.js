// Downloads price lists into raw/. The old file stays if the new one is not valid.
import { createWriteStream } from "node:fs";
import { existsSync } from "node:fs";
import { mkdir, open, rename, rm, stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { SOURCES } from "../src/sources.js";

const DIR = new URL("../raw/", import.meta.url);
await mkdir(DIR, { recursive: true });

/** Some servers answer with a web page instead of the price list. */
async function isPriceList(path) {
	const file = await open(path);
	try {
		const { buffer, bytesRead } = await file.read(Buffer.alloc(200), 0, 200, 0);
		return /^\W*kategorija\s*;/i.test(buffer.toString("utf8", 0, bytesRead).replaceAll("\0", ""));
	} finally {
		await file.close();
	}
}

async function download({ id, url, optional }) {
	const destination = new URL(`${id}.csv`, DIR);
	const partial = new URL(`${id}.csv.part`, DIR);
	for (let attempt = 1; ; attempt++) {
		try {
			const response = await fetch(url, { signal: AbortSignal.timeout(240_000) });
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			await pipeline(Readable.fromWeb(response.body), createWriteStream(partial));
			const { size } = await stat(partial);
			if (size < 100_000) throw new Error(`file is too small (${size} B)`);
			if (!(await isPriceList(partial))) throw new Error("the file is not a price list");
			await rename(partial, destination);
			return `${id}: ${(size / 1e6).toFixed(1)} MB`;
		} catch (err) {
			await rm(partial, { force: true });
			if (attempt === 3) {
				if (optional) return `${existsSync(destination) ? "KEPT OLD" : "SKIPPED"} ${id}: ${err.message}`;
				throw new Error(`${id}: ${err.message}`);
			}
			await new Promise((r) => setTimeout(r, attempt * 3000));
		}
	}
}

const results = await Promise.allSettled(SOURCES.map(download));
for (const r of results) console.log(r.status === "fulfilled" ? r.value : `ERROR ${r.reason.message}`);
if (results.some((i) => i.status === "rejected")) process.exitCode = 1;
