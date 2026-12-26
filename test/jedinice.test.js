import assert from "node:assert/strict";
import { test } from "node:test";
import { ispravanEan, kljucProizvoda } from "../src/barkod.js";
import { lepNaziv } from "../src/baza.js";
import { procitajRed } from "../src/citac.js";
import { kolicina, kolicinaIzNaziva } from "../src/kolicina.js";
import { nadjiVrstu, VRSTE } from "../src/vrste.js";
import { podeliSpisak } from "../web/pretraga.js";
import { koren, uprosti } from "../web/tekst.js";

test("tekst: kvačice, ćirilica i padeži se izjednačavaju", () => {
	assert.equal(uprosti("Шећер"), "secer");
	assert.equal(uprosti("ŠEĆER  Đak"), "secer djak");
	assert.equal(koren("jaje"), koren("jaja"));
	assert.equal(koren("so"), "so");
});

test("količina iz naziva", () => {
	const ocekivano = {
		"Dugotrajno mleko 2,8% MK12 1l": [1, "l"],
		"Mleko ster.2.8%mm Moja krav1L": [1, "l"],
		"Voda 6x1,5l": [9, "l"],
		"KOKICE 3X100G": [0.3, "kg"],
		"JOGURT 2.8% 1.5KG+500G GRAT DR MILK": [2, "kg"],
		"Vino Vrsac.Vinog.1l": [1, "l"],
		"Napolitanka,180g": [0.18, "kg"],
		"JAJA KONZUMNA L GRUPA 10/1 VF": [10, "kom"],
		"PIVO TUBORG 0,5L CAN 4+2GR": [0.5, "l"],
		"Toal.papir,dvoslojni 10x120MK8 1200listić": [10, "kom"],
	};
	for (const [naziv, [kol, jed]] of Object.entries(ocekivano)) assert.deepEqual(kolicinaIzNaziva(naziv), { kol, jed }, naziv);
	assert.equal(kolicinaIzNaziva("ŠARGAREPA"), null);
});

test("količina: roba na merenje i pakovanja sa poklonom", () => {
	const red = (o) => kolicina({ kategorija: 8, jedinica: "KOM", ...o });
	assert.deepEqual(red({ naziv: "ŠARGAREPA", kategorija: 3, jedinica: "KG", cena: 89.99, jedinicna: 89.99 }), { kol: 1, jed: "kg", meri: true });
	assert.deepEqual(red({ naziv: "Svinjski file MK8 ca. 400g", jedinica: "kom.", cena: 799, jedinicna: 799 }), { kol: 1, jed: "kg", meri: true });
	assert.deepEqual(red({ naziv: "PIVO HEINEKEN 0.5L CAN 5+1GRATIS", kategorija: 24, cena: 600, jedinicna: 200, paketi: true }), { kol: 3, jed: "l" });
	assert.equal(red({ naziv: "KESE SMEĆE ELASTIC 35L", kategorija: 19, cena: 100, jedinicna: 100 }), null);
	assert.equal(red({ naziv: "Krastavac dugi komad", kategorija: 3, jedinica: "kg", cena: 99.99, jedinicna: null }), null);
});

test("barkod: kontrolna cifra i interne šifre", () => {
	assert.ok(ispravanEan("5449000000286"));
	assert.ok(!ispravanEan("5449000000287"));
	assert.equal(kljucProizvoda("0000059099710", "idea"), "59099710");
	assert.equal(kljucProizvoda("5449000000286", "lidl"), kljucProizvoda("5449000000286", "maxi"));
	assert.notEqual(kljucProizvoda("2702949000000", "lidl"), kljucProizvoda("2702949000000", "idea"));
});

const red = (izmene = {}) => {
	const k = ["1", "Mleko", "Mleko 1l", "Marka", "5449000000286", "l", "IDEA", "26-12-2026", "100", "100", "", "", "", "10", "VAZECI_CENOVNIK"];
	for (const [i, v] of Object.entries(izmene)) k[i] = v;
	return procitajRed(k.join(";"));
};

test("red cenovnika: sniženje mora biti niže i u roku", () => {
	assert.equal(red({ 10: "80", 11: "20-12-2026", 12: "31-12-2026" }).snizena, 80);
	assert.equal(red({ 10: "80", 11: "20-12-2026", 12: "25-12-2026" }).snizena, null);
	assert.equal(red({ 10: "80", 11: "27-12-2026", 12: "31-12-2026" }).snizena, null);
	assert.equal(red({ 10: "120" }).snizena, null);
});

test("red cenovnika: neispravni redovi se odbacuju", () => {
	assert.equal(red({ 8: "" }), null);
	assert.equal(red({ 8: "0" }), null);
	assert.equal(red({ 7: "juče" }), null);
	assert.equal(procitajRed("a;b;c"), null);
	assert.equal(red({ 2: 'Sok "Fresh 1l' }).naziv, 'Sok "Fresh 1l');
});

test("nazivi se sređuju za čitanje", () => {
	assert.equal(lepNaziv("Brokoli, 500g 500g"), "Brokoli, 500g");
	assert.equal(lepNaziv("MLEKO UHT 2,8%MM 1L"), "Mleko UHT 2,8%mm 1l");
	assert.equal(lepNaziv("Dugotrajno mleko 2,8%,bez čepa MK12 1l"), "Dugotrajno mleko 2,8%,bez čepa 1l");
});

test("vrste razlikuju slične proizvode", () => {
	const vrsta = (naziv, kat, kol) => VRSTE[nadjiVrstu([uprosti(naziv)], kat, kol)]?.id;
	const l = { kol: 1, jed: "l" };
	const kg = { kol: 1, jed: "kg" };
	assert.equal(vrsta("MLEKO UHT 2,8%MM 1L", 1, l), "mleko-dugotrajno");
	assert.equal(vrsta("Sveže mleko 2,8% 1l", 1, l), "mleko-sveze");
	assert.equal(vrsta("MLEKO SUN KIDS SPF50 200ML", 21, l), undefined);
	assert.equal(vrsta("MLEKO UHT BEZ LAKTOZA 1L", 1, l), undefined);
	assert.equal(vrsta("Kristal šećer 1kg", 12, kg), "secer");
	assert.equal(vrsta("ŠEĆER SMEÐI 1KG DEMERO", 12, kg), undefined);
	assert.equal(vrsta("KUKURUZ ŠEĆERAC 400G", 7, kg), undefined);
	assert.equal(vrsta("Pileći file ca. 1kg", 8, kg), "pileci-file");
	assert.equal(new Set(VRSTE.map((v) => v.id)).size, VRSTE.length);
});

test("nalepljen spisak se deli na stavke", () => {
	assert.deepEqual(podeliSpisak("mleko, hleb\n- jaja\n2. ulje 1,5 l;;"), ["mleko", "hleb", "jaja", "ulje 1,5 l"]);
	assert.equal(podeliSpisak("a,".repeat(500)).length, 60);
});
