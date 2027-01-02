// Checks the real catalog in web/data. Run after "npm run build:data".
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { calculateBasket, FIELD, prepareCatalog } from "../web/basket.js";
import { buildIndex, isSoldIn, searchProducts, searchTypes, suggest } from "../web/search.js";
import { simplify } from "../web/text.js";

const readData = (f) => JSON.parse(readFileSync(new URL(`../web/data/${f}.json`, import.meta.url), "utf8"));
// The large chains must always be there; smaller ones may be left out for a day.
const MAIN_STORES = ["lidl", "idea", "roda", "mercator", "maxi", "megamaxi"];
const hasData = existsSync(new URL("../web/data/products.json", import.meta.url));

test("real catalog", { skip: !hasData && "web/data is missing" }, async (t) => {
	const [info] = readData("info");
	const catalog = prepareCatalog(info, readData("products"));
	const index = buildIndex(catalog);

	await t.test("every price is positive and every sale is below the regular price", () => {
		for (const p of catalog.products) for (const c of p[FIELD.prices]) assert.ok(c[1] > 0 && (c.length === 2 || (c[2] > 0 && c[2] < c[1])), p[FIELD.name]);
		assert.equal(catalog.byKey.size, catalog.products.length);
	});

	await t.test("the main stores are present and every store sells many products", () => {
		const ids = info.stores.map((s) => s.id);
		for (const id of MAIN_STORES) assert.ok(ids.includes(id), id);
		info.stores.forEach(({ name }, i) => assert.ok(catalog.products.filter((p) => p[FIELD.prices].some((c) => c[0] === i)).length > 300, name));
	});

	await t.test("staples are available almost everywhere", () => {
		// A store may lack lemons one day; that must not block the daily prices.
		const missingItems = [];
		for (const id of ["milk-fresh", "milk-uht", "yogurt", "sour-cream", "butter", "eggs", "bread-white", "flour-500", "sugar", "salt", "sunflower-oil", "rice", "spaghetti", "chicken-breast", "coffee", "potatoes", "bananas", "lemons"]) {
			const v = info.types[catalog.typeIndexById.get(id)];
			const r = calculateBasket(catalog, [{ id: 1, kind: "type", v: id, qty: v.qty[0], n: 1 }], { today: info.date });
			missingItems.push(...r.stores.filter((x) => x.missing.length && MAIN_STORES.includes(x.store.id)).map((x) => `${id}: ${x.store.name}`));
		}
		assert.ok(missingItems.length <= 8, missingItems.join(", "));
	});

	await t.test("search finds what shoppers type", () => {
		const first = (u) => info.types[searchTypes(index, u)[0]]?.id;
		assert.match(first("mleko"), /^milk/);
		assert.equal(first("jaje"), "eggs");
		assert.equal(first("млеко свеже"), "milk-fresh");
		assert.equal(first("puter"), "butter");
		assert.equal(first("so"), "salt");
		assert.ok(searchProducts(index, "moja kravica mleko").length > 5);
		assert.match(searchProducts(index, "coca cola")[0][FIELD.name], /cola/i);
		assert.ok(searchProducts(index, "toalet papir zewa").length > 3);
		assert.equal(searchProducts(index, "xqzw").length, 0);
	});

	await t.test("the first result is what the shopper meant", () => {
		const expected = { mleko: /mleko/, jogurt: /jogurt/, feta: /\bfeta/, kifla: /kifl/, vino: /vino/, kobasica: /kobasic/, piletina: /pile/, "pileca prsa": /pile/, junetina: /june/, riba: /oslic|losos|pastrmk|skus|saran|sardin/, "koka kola": /coca/, kornfleks: /corn/, "kocka za supu": /kock.*sup/, "prasak za ves": /deterdz|det\b|prasak/, folija: /folij/, brokoli: /brokol/, "zelena salata": /salat/, banane: /banan/, paradajz: /^paradajz/, hljeb: /hleb/, mlijeko: /mleko/ };
		for (const [query, name] of Object.entries(expected)) assert.match(simplify(searchProducts(index, query)[0]?.[FIELD.name] ?? ""), name, query);
	});

	await t.test("a brand search does not return other brands of the same distributor", () => {
		for (const query of ["coca cola", "koka kola"]) {
			const found = searchProducts(index, query);
			assert.ok(found.length > 20, query);
			for (const p of found.slice(0, 20)) assert.match(p[FIELD.brand], /^coca cola/i, p[FIELD.name]);
			assert.ok(!found.some((p) => /^(next|fanta|sprite|schweppes|coccolino)$/i.test(p[FIELD.brand])), query);
		}
	});

	await t.test("suggestions offer types first, then products", () => {
		const milk = suggest(index, "mle");
		assert.equal(milk.types[0], catalog.typeIndexById.get("milk-fresh"));
		assert.equal(milk.types.length + milk.products.length, 7);
		assert.match(suggest(index, "coca co").products[0][FIELD.brand], /^coca cola/i);
		assert.deepEqual(suggest(index, "xqzw"), { types: [], products: [] });
	});

	await t.test("a search limited to one store returns only what it sells", () => {
		const store = info.stores.findIndex((s) => s.id === "lidl");
		const found = searchProducts(index, "mleko", store);
		assert.ok(found.length > 5 && found.length < searchProducts(index, "mleko").length);
		const { types, products } = suggest(index, "mle", store);
		for (const p of [...found, ...products]) assert.ok(isSoldIn(p, store), p[FIELD.name]);
		for (const i of types) assert.ok(catalog.byType[i].some((p) => isSoldIn(p, store)));
	});

	await t.test("one typo still finds the product", () => {
		for (const query of ["mlkeo", "jogrut", "cokolda", "krompri"]) assert.ok(searchProducts(index, query).length > 20, query);
		assert.equal(searchTypes(index, "jogrut")[0], catalog.typeIndexById.get("yogurt"));
	});

	await t.test("every store sells loose produce separately", () => {
		for (const id of ["bananas", "potatoes", "onions", "apples", "carrots", "oranges"]) {
			const { stores } = calculateBasket(catalog, [{ id: 1, kind: "type", v: id, qty: 1, n: 1 }], { today: info.date });
			assert.ok(stores.filter((x) => x.missing.length && MAIN_STORES.includes(x.store.id)).length <= 2, id);
		}
	});

	await t.test("search and calculation are fast", () => {
		const startedAt = performance.now();
		for (const u of ["mleko", "hleb", "sir gauda", "coca cola 2l", "deterdzent"]) searchProducts(index, u);
		const items = Array.from({ length: 100 }, (_, i) => ({ id: i, kind: "type", v: info.types[i % info.types.length].id, qty: info.types[i % info.types.length].qty[0], n: 1 }));
		calculateBasket(catalog, items, { today: info.date });
		assert.ok(performance.now() - startedAt < 1500);
	});
});
