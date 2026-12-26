// Proverava pravu bazu u web/podaci. Pokreće se posle "npm run baza".
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { izracunaj, P, pripremi } from "../web/korpa.js";
import { nadjiProizvode, nadjiVrste, napraviIndeks } from "../web/pretraga.js";

const citaj = (f) => JSON.parse(readFileSync(new URL(`../web/podaci/${f}.json`, import.meta.url), "utf8"));
const ima = existsSync(new URL("../web/podaci/proizvodi.json", import.meta.url));

test("prava baza", { skip: !ima && "nema web/podaci" }, async (t) => {
	const [opis] = citaj("opis");
	const baza = pripremi(opis, citaj("proizvodi"));
	const indeks = napraviIndeks(baza);

	await t.test("svaka cena je pozitivna, a sniženje niže od redovne", () => {
		for (const p of baza.proizvodi) for (const c of p[P.cene]) assert.ok(c[1] > 0 && (c.length === 2 || (c[2] > 0 && c[2] < c[1])), p[P.naziv]);
		assert.equal(baza.poKljucu.size, baza.proizvodi.length);
	});

	await t.test("osnovne namirnice postoje skoro svuda", () => {
		// Radnji nekog dana može da nedostaje limun; to ne sme da zaustavi dnevne cene.
		const nedostaje = [];
		for (const id of ["mleko-sveze", "mleko-dugotrajno", "jogurt", "pavlaka", "maslac", "jaja", "hleb-beli", "brasno-500", "secer", "so", "ulje", "pirinac", "spagete", "pileci-file", "kafa", "krompir", "banane", "limun"]) {
			const v = opis.vrste[baza.vrstaPoId.get(id)];
			const r = izracunaj(baza, [{ id: 1, tip: "vrsta", v: id, kol: v.kol[0], n: 1 }], { danas: opis.dan });
			nedostaje.push(...r.radnje.filter((x) => x.nema.length).map((x) => `${id}: ${x.radnja.naziv}`));
		}
		assert.ok(nedostaje.length <= 8, nedostaje.join(", "));
	});

	await t.test("pretraga nalazi ono što kupac kuca", () => {
		const prva = (u) => opis.vrste[nadjiVrste(indeks, u)[0]]?.id;
		assert.match(prva("mleko"), /^mleko/);
		assert.equal(prva("jaje"), "jaja");
		assert.equal(prva("млеко свеже"), "mleko-sveze");
		assert.equal(prva("puter"), "maslac");
		assert.equal(prva("so"), "so");
		assert.ok(nadjiProizvode(indeks, "moja kravica mleko").length > 5);
		assert.match(nadjiProizvode(indeks, "coca cola")[0][P.naziv], /cola/i);
		assert.ok(nadjiProizvode(indeks, "toalet papir zewa").length > 3);
		assert.equal(nadjiProizvode(indeks, "xqzw").length, 0);
	});

	await t.test("pretraga i računanje su brzi", () => {
		const pocetak = performance.now();
		for (const u of ["mleko", "hleb", "sir gauda", "coca cola 2l", "deterdzent"]) nadjiProizvode(indeks, u);
		const stavke = Array.from({ length: 100 }, (_, i) => ({ id: i, tip: "vrsta", v: opis.vrste[i % opis.vrste.length].id, kol: opis.vrste[i % opis.vrste.length].kol[0], n: 1 }));
		izracunaj(baza, stavke, { danas: opis.dan });
		assert.ok(performance.now() - pocetak < 1500);
	});
});
