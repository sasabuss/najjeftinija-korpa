import assert from "node:assert/strict";
import { test } from "node:test";
import { isValidEan, productKey } from "../src/barcode.js";
import { tidyName } from "../src/catalog.js";
import { parseRow } from "../src/price-list.js";
import { parseQuantity, quantityFromName } from "../src/quantity.js";
import { findType, TYPES } from "../src/types.js";
import { lastItem, splitList, withoutLastItem } from "../web/search.js";
import { stem, simplify } from "../web/text.js";

test("text: diacritics, Cyrillic and case endings are normalised", () => {
	assert.equal(simplify("Шећер"), "secer");
	assert.equal(simplify("ŠEĆER  Đak"), "secer djak");
	assert.equal(stem("jaje"), stem("jaja"));
	assert.equal(stem("so"), "so");
});

test("quantity from a name", () => {
	const expected = {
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
	for (const [name, [qty, unit]] of Object.entries(expected)) assert.deepEqual(quantityFromName(name), { qty, unit }, name);
	assert.equal(quantityFromName("ŠARGAREPA"), null);
});

test("quantity: weighed goods and packs with a free item", () => {
	const row = (o) => parseQuantity({ category: 8, rawUnit: "KOM", ...o });
	assert.deepEqual(row({ name: "ŠARGAREPA", category: 3, rawUnit: "KG", price: 89.99, unitPrice: 89.99 }), { qty: 1, unit: "kg", weighed: true });
	assert.deepEqual(row({ name: "Svinjski file MK8 ca. 400g", rawUnit: "kom.", price: 799, unitPrice: 799 }), { qty: 1, unit: "kg", weighed: true });
	assert.deepEqual(row({ name: "PIVO HEINEKEN 0.5L CAN 5+1GRATIS", category: 24, price: 600, unitPrice: 200, multipacks: true }), { qty: 3, unit: "l" });
	assert.equal(row({ name: "KESE SMEĆE ELASTIC 35L", category: 19, price: 100, unitPrice: 100 }), null);
	assert.equal(row({ name: "Krastavac dugi komad", category: 3, rawUnit: "kg", price: 99.99, unitPrice: null }), null);
});

test("quantity: eggs are counted, not weighed", () => {
	assert.deepEqual(parseQuantity({ name: "JAJA M 10/1 53-63GR", rawUnit: "kom", category: 1, price: 199, unitPrice: 343.1 }), { qty: 10, unit: "kom" });
	assert.deepEqual(parseQuantity({ name: "Kruška", rawUnit: "kgr", category: 3, price: 150, unitPrice: 150 }), { qty: 1, unit: "kg", weighed: true });
});

test("barcode: check digit and in-store codes", () => {
	assert.ok(isValidEan("5449000000286"));
	assert.ok(!isValidEan("5449000000287"));
	assert.equal(productKey("0000059099710", "idea"), "59099710");
	assert.equal(productKey("5449000000286", "lidl"), productKey("5449000000286", "maxi"));
	assert.notEqual(productKey("2702949000000", "lidl"), productKey("2702949000000", "idea"));
});

test("barcode: loose produce sharing one code of zeros stays separate", () => {
	const zeros = "0000000000000";
	assert.notEqual(productKey(zeros, "lidl", "Banane, rinfuz 1kg"), productKey(zeros, "lidl", "Limun, rinfuz 1kg"));
	assert.equal(productKey(zeros, "lidl", "Banane, rinfuz 1kg"), productKey(zeros, "lidl", "BANANE, rinfuz 1kg"));
});

const row = (overrides = {}) => {
	const k = ["1", "Mleko", "Mleko 1l", "Marka", "5449000000286", "l", "IDEA", "26-12-2026", "100", "100", "", "", "", "10", "VAZECI_CENOVNIK"];
	for (const [i, v] of Object.entries(overrides)) k[i] = v;
	return parseRow(k.join(";"));
};

test("price list row: a sale must be lower and current", () => {
	assert.equal(row({ 10: "80", 11: "20-12-2026", 12: "31-12-2026" }).sale, 80);
	assert.equal(row({ 10: "80", 11: "20-12-2026", 12: "25-12-2026" }).sale, null);
	assert.equal(row({ 10: "80", 11: "27-12-2026", 12: "31-12-2026" }).sale, null);
	assert.equal(row({ 10: "120" }).sale, null);
});

test("price list row: invalid rows are rejected", () => {
	assert.equal(row({ 8: "" }), null);
	assert.equal(row({ 8: "0" }), null);
	assert.equal(row({ 8: "1.00" }), null);
	assert.equal(row({ 7: "juče" }), null);
	assert.equal(parseRow("a;b;c"), null);
	assert.equal(row({ 2: 'Sok "Fresh 1l' }).name, 'Sok "Fresh 1l');
});

test("names are tidied for reading", () => {
	assert.equal(tidyName("Brokoli, 500g 500g"), "Brokoli, 500g");
	assert.equal(tidyName("MLEKO UHT 2,8%MM 1L"), "Mleko UHT 2,8%mm 1l");
	assert.equal(tidyName("Dugotrajno mleko 2,8%,bez čepa MK12 1l"), "Dugotrajno mleko 2,8%,bez čepa 1l");
});

test("types tell similar products apart", () => {
	const typeOf = (name, cat, qty) => TYPES[findType([simplify(name)], cat, qty)]?.id;
	const l = { qty: 1, unit: "l" };
	const kg = { qty: 1, unit: "kg" };
	assert.equal(typeOf("MLEKO UHT 2,8%MM 1L", 1, l), "milk-uht");
	assert.equal(typeOf("Sveže mleko 2,8% 1l", 1, l), "milk-fresh");
	assert.equal(typeOf("MLEKO SUN KIDS SPF50 200ML", 21, l), undefined);
	assert.equal(typeOf("MLEKO UHT BEZ LAKTOZA 1L", 1, l), undefined);
	assert.equal(typeOf("Kristal šećer 1kg", 12, kg), "sugar");
	assert.equal(typeOf("ŠEĆER SMEÐI 1KG DEMERO", 12, kg), undefined);
	assert.equal(typeOf("KUKURUZ ŠEĆERAC 400G", 7, kg), undefined);
	assert.equal(typeOf("Pileći file ca. 1kg", 8, kg), "chicken-breast");
	assert.equal(typeOf("Paradajz, rinfuz 1kg", 3, kg), "tomatoes");
	assert.equal(typeOf("Paradajz cherry", 3, kg), undefined);
	assert.equal(typeOf("Paradajz plavi", 3, kg), undefined);
	assert.equal(typeOf("Paprika crvena džak cca 6 kg", 3, kg), undefined);
	assert.equal(typeOf("Pileci file cca 3kg vakuum", 8, kg), undefined);
	assert.equal(typeOf("Luk banana shallots 500g", 3, kg), undefined);
	assert.equal(typeOf("Krompir kuvani pikanat 450g", 3, kg), undefined);
	assert.equal(typeOf("Mlečna čokolada napolitanke 100g", 11, kg), undefined);
	assert.equal(new Set(TYPES.map((v) => v.id)).size, TYPES.length);
});

test("a pasted list is split into items", () => {
	assert.deepEqual(splitList("mleko, hleb\n- jaja\n2. ulje 1,5 l;;"), ["mleko", "hleb", "jaja", "ulje 1,5 l"]);
	assert.equal(splitList("a,".repeat(500)).length, 60);
});

test("suggestions follow the item being typed", () => {
	for (const [text, last, rest] of [["mle", "mle", ""], ["mleko, hle", "hle", "mleko, "], ["mleko\nja", "ja", "mleko\n"], ["ulje 1,5 l", "ulje 1,5 l", ""], ["mleko, ", "", "mleko, "], ["", "", ""]]) {
		assert.equal(lastItem(text), last, text);
		assert.equal(withoutLastItem(text), rest, text);
	}
});
