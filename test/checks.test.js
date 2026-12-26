import assert from "node:assert/strict";
import { test } from "node:test";
import { findProblems } from "../src/checks.js";

const makeCatalog = (n, price, date = "2026-12-26") => ({
	info: { sources: [{ source: "a", date }], stores: [{ id: "a", name: "A" }] },
	products: Array.from({ length: n }, (_, i) => [String(i), "x", "", 1, 1, "l", 0, -1, "", [[0, price]]]),
});
const today = "2026-12-27";

test("a normal daily change passes", () => {
	assert.deepEqual(findProblems(makeCatalog(95, 104), makeCatalog(100, 100), today), []);
	assert.deepEqual(findProblems(makeCatalog(100, 100), null, today), []);
});

test("a stale, halved or wrong price list stops publishing", () => {
	assert.match(findProblems(makeCatalog(100, 100, "2026-12-01"), null, today)[0], /price list is dated/);
	assert.match(findProblems(makeCatalog(50, 100), makeCatalog(100, 100), today)[0], /instead of 100/);
	assert.match(findProblems(makeCatalog(100, 1), makeCatalog(100, 100), today)[0], /suddenly/);
	assert.equal(findProblems(makeCatalog(100, 100, ""), null, today).length, 1);
});
