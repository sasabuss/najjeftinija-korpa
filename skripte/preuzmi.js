// Preuzima cenovnike u folder izvor/. Stari fajl ostaje ako novi nije ispravan.
import { createWriteStream } from "node:fs";
import { mkdir, rename, rm, stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { IZVORI } from "../src/izvori.js";

const DIR = new URL("../izvor/", import.meta.url);
await mkdir(DIR, { recursive: true });

async function preuzmi({ id, url }) {
	const cilj = new URL(`${id}.csv`, DIR);
	const privremeno = new URL(`${id}.csv.deo`, DIR);
	for (let pokusaj = 1; ; pokusaj++) {
		try {
			const odgovor = await fetch(url, { signal: AbortSignal.timeout(240_000) });
			if (!odgovor.ok) throw new Error(`HTTP ${odgovor.status}`);
			await pipeline(Readable.fromWeb(odgovor.body), createWriteStream(privremeno));
			const { size } = await stat(privremeno);
			if (size < 200_000) throw new Error(`fajl je premali (${size} B)`);
			await rename(privremeno, cilj);
			return `${id}: ${(size / 1e6).toFixed(1)} MB`;
		} catch (greska) {
			await rm(privremeno, { force: true });
			if (pokusaj === 3) throw new Error(`${id}: ${greska.message}`);
			await new Promise((r) => setTimeout(r, pokusaj * 3000));
		}
	}
}

const ishodi = await Promise.allSettled(IZVORI.map(preuzmi));
for (const i of ishodi) console.log(i.status === "fulfilled" ? i.value : `GREŠKA ${i.reason.message}`);
if (ishodi.some((i) => i.status === "rejected")) process.exitCode = 1;
