import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateBasket, prepareCatalog } from "../web/basket.js";

const info = {
	stores: [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }],
	types: [
		{ id: "milk", name: "Milk", unit: "l", qty: [1], tol: 0.1 },
		{ id: "meat", name: "Meat", unit: "kg", qty: [1], tol: 0.1, byWeight: true },
	],
};
const p = (k, qty, type, prices, { unit = "l", weighed = 0 } = {}) => [k, k, "", 1, qty, unit, weighed, type, "", prices];
const catalog = prepareCatalog(info, [
	p("milk1", 1, 0, [[0, 100], [1, 120, 90, "2026-12-26"]]),
	p("milk2", 1, 0, [[2, 110]]),
	p("milk-small", 0.2, 0, [[0, 10]]),
	p("meat-weighed", 1, 1, [[0, 800]], { unit: "kg", weighed: 1 }),
	p("meat-500", 0.5, 1, [[1, 350]], { unit: "kg" }),
	p("meat-5kg", 5, 1, [[2, 1000]], { unit: "kg" }),
	p("rare", 1, -1, [[1, 500]]),
]);
const today = "2026-12-26";
const inStore = (r, id) => r.stores.find((x) => x.store.id === id);
let id = 0;
const product = (k, n = 1) => ({ id: ++id, kind: "product", k, n });
const type = (v, n = 1, qty = 1) => ({ id: ++id, kind: "type", v, qty, n });

test("any milk: every store offers its own best buy of the same size", () => {
	const r = calculateBasket(catalog, [type("milk", 2)], { today });
	assert.deepEqual(r.stores.map((x) => [x.store.id, x.total]), [["b", 180], ["a", 200], ["c", 220]]);
	assert.equal(r.savings, 40);
	assert.equal(r.averageSavings, 20);
	assert.equal(r.mostExpensive.store.id, "c");
});

test("a sale stops counting after it ends", () => {
	assert.equal(inStore(calculateBasket(catalog, [product("milk1")], { today: "2026-12-26" }), "b").total, 90);
	assert.equal(inStore(calculateBasket(catalog, [product("milk1")], { today: "2026-12-27" }), "b").total, 120);
});

test("a substitute is used only when allowed and is always marked", () => {
	const allowed = inStore(calculateBasket(catalog, [product("milk1")], { today }), "c");
	assert.equal(allowed.total, 110);
	assert.equal(allowed.substituted, 1);
	const forbidden = inStore(calculateBasket(catalog, [product("milk1")], { today, allowSubstitutes: false }), "c");
	assert.equal(forbidden.missing.length, 1);
	assert.equal(forbidden.total, 0);
});

test("meat: weighed goods, two 500 g packs, and a 5 kg sack does not count as 1 kg", () => {
	const r = calculateBasket(catalog, [type("meat")], { today });
	assert.equal(inStore(r, "a").total, 800);
	assert.equal(inStore(r, "b").total, 700);
	assert.equal(inStore(r, "c").missing.length, 1);
});

test("price times count gives the cost of every article", () => {
	const items = [product("milk1", 3), type("milk", 2), type("meat", 2), product("meat-weighed", 1.5)];
	for (const { items: articles } of calculateBasket(catalog, items, { today }).stores) {
		for (const x of articles.filter((a) => a.product)) assert.ok(Math.abs(x.price * x.count - x.cost) < 0.01);
	}
	const [meat] = inStore(calculateBasket(catalog, [type("meat", 2)], { today }), "b").items;
	assert.deepEqual([meat.price, meat.count, meat.cost], [350, 4, 1400]);
});

test("an incomplete basket never wins and never counts towards savings", () => {
	const r = calculateBasket(catalog, [type("milk"), product("rare")], { today });
	assert.equal(r.best.store.id, "b");
	assert.equal(r.best.total, 590);
	assert.equal(inStore(r, "a").total, 100);
	assert.equal(r.comparableCount, 1);
	assert.equal(r.savings, 0);
});

test("empty list, unknown product and items waiting for a choice", () => {
	assert.equal(calculateBasket(catalog, [], { today }).best, null);
	assert.equal(calculateBasket(catalog, [product("unknown")], { today }).best, null);
	assert.equal(calculateBasket(catalog, [{ id: 99, kind: "text", t: "cheese", n: 1 }], { today }).best, null);
});

test("totals have no rounding errors", () => {
	const b = prepareCatalog(info, [p("x", 1, -1, [[0, 0.1]]), p("y", 1, -1, [[0, 0.2]])]);
	assert.equal(inStore(calculateBasket(b, [product("x"), product("y")], { today }), "a").total, 0.3);
});

test("only the given stores are compared", () => {
	const r = calculateBasket(catalog, [type("milk", 2)], { today, only: new Set(["a", "c"]) });
	assert.deepEqual(r.stores.map((x) => x.store.id), ["a", "c"]);
	assert.equal(r.savings, 20);
	assert.equal(calculateBasket(catalog, [type("milk")], { today, only: new Set() }).best, null);
});
