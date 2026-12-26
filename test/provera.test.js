import assert from "node:assert/strict";
import { test } from "node:test";
import { nadjiProbleme } from "../src/provera.js";

const baza = (n, cena, dan = "2026-12-26") => ({
	opis: { izvori: [{ izvor: "a", dan }], radnje: [{ id: "a", naziv: "A" }] },
	proizvodi: Array.from({ length: n }, (_, i) => [String(i), "x", "", 1, 1, "l", 0, -1, "", [[0, cena]]]),
});
const danas = "2026-12-27";

test("uobičajena dnevna promena prolazi", () => {
	assert.deepEqual(nadjiProbleme(baza(95, 104), baza(100, 100), danas), []);
	assert.deepEqual(nadjiProbleme(baza(100, 100), null, danas), []);
});

test("star, prepolovljen ili pogrešan cenovnik zaustavlja objavu", () => {
	assert.match(nadjiProbleme(baza(100, 100, "2026-12-01"), null, danas)[0], /cenovnik je od/);
	assert.match(nadjiProbleme(baza(50, 100), baza(100, 100), danas)[0], /umesto 100/);
	assert.match(nadjiProbleme(baza(100, 1), baza(100, 100), danas)[0], /odjednom/);
	assert.equal(nadjiProbleme(baza(100, 100, ""), null, danas).length, 1);
});
