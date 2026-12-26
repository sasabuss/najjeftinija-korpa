// Zaustavlja objavu ako nova baza izgleda pogrešno. SAJT je adresa postojećeg sajta.
import { readFile } from "node:fs/promises";
import { nadjiProbleme } from "../src/provera.js";

const lokalno = async (f) => JSON.parse(await readFile(new URL(`../web/podaci/${f}.json`, import.meta.url), "utf8"));
const nova = { opis: (await lokalno("opis"))[0], proizvodi: await lokalno("proizvodi") };

let stara = null;
if (process.env.SAJT) {
	const adresa = (f) => `${process.env.SAJT.replace(/\/$/, "")}/podaci/${f}.json`;
	const [o, p] = await Promise.all(["opis", "proizvodi"].map((f) => fetch(adresa(f), { signal: AbortSignal.timeout(60_000) })));
	if (o.ok && p.ok) stara = { opis: (await o.json())[0], proizvodi: await p.json() };
	// Pre prve objave sajt ne postoji; svaka druga greška zaustavlja objavu.
	else if (o.status !== 404 && p.status !== 404) throw new Error(`Postojeći sajt ne odgovara: ${o.status}, ${p.status}`);
}

const problemi = nadjiProbleme(nova, stara, new Date().toISOString().slice(0, 10));
for (const p of problemi) console.error(`PROBLEM ${p}`);
if (problemi.length) process.exitCode = 1;
else console.log(stara ? "Baza je u redu u odnosu na postojeći sajt." : "Baza je u redu. Nema starog sajta za poređenje.");
