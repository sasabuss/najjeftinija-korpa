// Pravi web/podaci/ iz cenovnika u folderu izvor/.
import { mkdir, rename, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { napraviBazu, zaPregledac } from "../src/baza.js";
import { IZVORI } from "../src/izvori.js";

const cilj = new URL("../web/podaci/", import.meta.url);
const baza = await napraviBazu(IZVORI, (i) => fileURLToPath(new URL(`../izvor/${i.id}.csv`, import.meta.url)));
const { opis, redovi } = zaPregledac(baza);

await mkdir(cilj, { recursive: true });
async function upisi(ime, tekst) {
	await writeFile(new URL(`${ime}.novo`, cilj), tekst);
	await rename(new URL(`${ime}.novo`, cilj), new URL(ime, cilj));
	console.log(`${ime}: ${(tekst.length / 1e6).toFixed(2)} MB, kompresovano ${(gzipSync(tekst).length / 1e6).toFixed(2)} MB`);
}
await upisi("proizvodi.json", `[\n${redovi.map((r) => JSON.stringify(r)).join(",\n")}\n]\n`);
await upisi("opis.json", JSON.stringify([opis]));
console.table(baza.izvestaj);
console.log(`Proizvoda: ${redovi.length}, sa vrstom: ${redovi.filter((r) => r[7] >= 0).length}`);
