import assert from "node:assert/strict";
import { test } from "node:test";
import { izracunaj, pripremi } from "../web/korpa.js";

const opis = {
	radnje: [{ id: "a", naziv: "A" }, { id: "b", naziv: "B" }, { id: "c", naziv: "C" }],
	vrste: [
		{ id: "mleko", naziv: "Mleko", jed: "l", kol: [1], tol: 0.1 },
		{ id: "meso", naziv: "Meso", jed: "kg", kol: [1], tol: 0.1, naMeru: true },
	],
};
const p = (k, kol, vrsta, cene, { jed = "l", meri = 0 } = {}) => [k, k, "", 1, kol, jed, meri, vrsta, "", cene];
const baza = pripremi(opis, [
	p("mleko1", 1, 0, [[0, 100], [1, 120, 90, "2026-12-26"]]),
	p("mleko2", 1, 0, [[2, 110]]),
	p("mleko-malo", 0.2, 0, [[0, 10]]),
	p("meso-merenje", 1, 1, [[0, 800]], { jed: "kg", meri: 1 }),
	p("meso-500", 0.5, 1, [[1, 350]], { jed: "kg" }),
	p("meso-5kg", 5, 1, [[2, 1000]], { jed: "kg" }),
	p("retko", 1, -1, [[1, 500]]),
]);
const danas = "2026-12-26";
const u = (r, id) => r.radnje.find((x) => x.radnja.id === id);
let id = 0;
const proizvod = (k, n = 1) => ({ id: ++id, tip: "proizvod", k, n });
const vrsta = (v, n = 1, kol = 1) => ({ id: ++id, tip: "vrsta", v, kol, n });

test("bilo koje mleko: svaka radnja nudi svoje najpovoljnije iste veličine", () => {
	const r = izracunaj(baza, [vrsta("mleko", 2)], { danas });
	assert.deepEqual(r.radnje.map((x) => [x.radnja.id, x.ukupno]), [["b", 180], ["a", 200], ["c", 220]]);
	assert.equal(r.usteda, 40);
	assert.equal(r.prosecnaUsteda, 20);
	assert.equal(r.najskuplja.radnja.id, "c");
});

test("sniženje prestaje da važi posle roka", () => {
	assert.equal(u(izracunaj(baza, [proizvod("mleko1")], { danas: "2026-12-26" }), "b").ukupno, 90);
	assert.equal(u(izracunaj(baza, [proizvod("mleko1")], { danas: "2026-12-27" }), "b").ukupno, 120);
});

test("zamena se koristi samo kad je dozvoljena i uvek je označena", () => {
	const sa = u(izracunaj(baza, [proizvod("mleko1")], { danas }), "c");
	assert.equal(sa.ukupno, 110);
	assert.equal(sa.zamena, 1);
	const bez = u(izracunaj(baza, [proizvod("mleko1")], { danas, zamene: false }), "c");
	assert.equal(bez.nema.length, 1);
	assert.equal(bez.ukupno, 0);
});

test("meso: merenje, dva pakovanja od 500 g, a džak od 5 kg se ne računa kao 1 kg", () => {
	const r = izracunaj(baza, [vrsta("meso")], { danas });
	assert.equal(u(r, "a").ukupno, 800);
	assert.equal(u(r, "b").ukupno, 700);
	assert.equal(u(r, "c").nema.length, 1);
});

test("nepotpun spisak ne pobeđuje i ne ulazi u uštedu", () => {
	const r = izracunaj(baza, [vrsta("mleko"), proizvod("retko")], { danas });
	assert.equal(r.najbolja.radnja.id, "b");
	assert.equal(r.najbolja.ukupno, 590);
	assert.equal(u(r, "a").ukupno, 100);
	assert.equal(r.uporedivo, 1);
	assert.equal(r.usteda, 0);
});

test("prazan spisak, nepoznat proizvod i stavke koje čekaju izbor", () => {
	assert.equal(izracunaj(baza, [], { danas }).najbolja, null);
	assert.equal(izracunaj(baza, [proizvod("ne-postoji")], { danas }).najbolja, null);
	assert.equal(izracunaj(baza, [{ id: 99, tip: "tekst", t: "sir", n: 1 }], { danas }).najbolja, null);
});

test("zbir nema greške u parama", () => {
	const b = pripremi(opis, [p("x", 1, -1, [[0, 0.1]]), p("y", 1, -1, [[0, 0.2]])]);
	assert.equal(u(izracunaj(b, [proizvod("x"), proizvod("y")], { danas }), "a").ukupno, 0.3);
});
