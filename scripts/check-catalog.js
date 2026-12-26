// Stops publishing when the new catalog looks wrong. SITE_URL is the address of the live site.
import { readFile } from "node:fs/promises";
import { findProblems } from "../src/checks.js";

const readLocal = async (f) => JSON.parse(await readFile(new URL(`../web/data/${f}.json`, import.meta.url), "utf8"));
const next = { info: (await readLocal("info"))[0], products: await readLocal("products") };

let old = null;
if (process.env.SITE_URL) {
	const siteUrl = (f) => `${process.env.SITE_URL.replace(/\/$/, "")}/data/${f}.json`;
	const [o, p] = await Promise.all(["info", "products"].map((f) => fetch(siteUrl(f), { signal: AbortSignal.timeout(60_000) })));
	if (o.ok && p.ok) old = { info: (await o.json())[0], products: await p.json() };
	// Before the first publish there is no site; any other error stops publishing.
	else if (o.status !== 404 && p.status !== 404) throw new Error(`The live site does not respond: ${o.status}, ${p.status}`);
}

const problems = findProblems(next, old, new Date().toISOString().slice(0, 10));
for (const p of problems) console.error(`PROBLEM ${p}`);
if (problems.length) process.exitCode = 1;
else console.log(old ? "The catalog is consistent with the live site." : "The catalog is fine. There is no live site to compare with.");
