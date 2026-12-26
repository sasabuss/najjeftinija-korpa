// Checks the real catalog in web/data. Run after "npm run build:data".
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { calculateBasket, FIELD, prepareCatalog } from "../web/basket.js";
import { searchProducts, searchTypes, buildIndex } from "../web/search.js";

const readData = (f) => JSON.parse(readFileSync(new URL(`../web/data/${f}.json`, import.meta.url), "utf8"));
const hasData = existsSync(new URL("../web/data/products.json", import.meta.url));

test("real catalog", { skip: !hasData && "web/data is missing" }, async (t) => {
	const [info] = readData("info");
	const catalog = prepareCatalog(info, readData("products"));
	const index = buildIndex(catalog);

	await t.test("every price is positive and every sale is below the regular price", () => {
		for (const p of catalog.products) for (const c of p[FIELD.prices]) assert.ok(c[1] > 0 && (c.length === 2 || (c[2] > 0 && c[2] < c[1])), p[FIELD.name]);
		assert.equal(catalog.byKey.size, catalog.products.length);
	});

	await t.test("staples are available almost everywhere", () => {
		// A store may lack lemons one day; that must not block the daily prices.
		const missingItems = [];
		for (const id of ["milk-fresh", "milk-uht", "yogurt", "sour-cream", "butter", "eggs", "bread-white", "flour-500", "sugar", "salt", "sunflower-oil", "rice", "spaghetti", "chicken-breast", "coffee", "potatoes", "bananas", "lemons"]) {
			const v = info.types[catalog.typeIndexById.get(id)];
			const r = calculateBasket(catalog, [{ id: 1, kind: "type", v: id, qty: v.qty[0], n: 1 }], { today: info.date });
			missingItems.push(...r.stores.filter((x) => x.missing.length).map((x) => `${id}: ${x.store.name}`));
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

	await t.test("search and calculation are fast", () => {
		const startedAt = performance.now();
		for (const u of ["mleko", "hleb", "sir gauda", "coca cola 2l", "deterdzent"]) searchProducts(index, u);
		const items = Array.from({ length: 100 }, (_, i) => ({ id: i, kind: "type", v: info.types[i % info.types.length].id, qty: info.types[i % info.types.length].qty[0], n: 1 }));
		calculateBasket(catalog, items, { today: info.date });
		assert.ok(performance.now() - startedAt < 1500);
	});
});
