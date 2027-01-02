import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { HIDDEN, photoUrl, pickFront } from "../src/pictures.js";

const sizes = (w, h, full = [w * 10, h * 10]) => ({ sizes: { 400: { w, h }, full: { w: full[0], h: full[1] } } });

test("photo addresses follow the folders of the bucket", () => {
	assert.match(photoUrl("8600498179413", 3), /\/data\/860\/049\/817\/9413\/3\.400\.jpg$/);
	assert.match(photoUrl("30056640", 1), /\/data\/000\/003\/005\/6640\/1\.400\.jpg$/);
});

test("a front in a regional language wins, in both data layouts", () => {
	assert.deepEqual(pickFront({ front_fr: { imgid: "1" }, front_sr: { imgid: 7 }, ingredients_sr: { imgid: 9 } }), [7]);
	assert.deepEqual(pickFront({ selected: { front: { fr: { imgid: "2", generation: {} } }, nutrition: { sr: { imgid: "5" } } }, uploaded: {} }), [2]);
	assert.equal(pickFront({ ingredients_sr: { imgid: 9 } }), null);
	assert.equal(pickFront(undefined), null);
	assert.equal(pickFront({ front_sr: { imgid: "../x" } }), null);
});

test("the crop is measured on the right size", () => {
	const crop = { x1: 30, y1: 40, x2: 150, y2: 200 };
	assert.deepEqual(pickFront({ 1: sizes(300, 400), front_sr: { imgid: 1, ...crop } }), [1, 0, 100, 100, 500, 500]);
	assert.deepEqual(pickFront({ uploaded: { 1: sizes(300, 400) }, selected: { front: { sr: { imgid: "1", generation: { x1: "300", y1: "400", x2: "1500", y2: "2000", coordinates_image_size: "full" } } } } }), [1, 0, 100, 100, 500, 500]);
	assert.deepEqual(pickFront({ 1: sizes(400, 300), front_sr: { imgid: 1, angle: "90", ...crop } }), [1, 90, 100, 100, 500, 500]);
	assert.deepEqual(pickFront({ front_sr: { imgid: 1, x1: "-1", y1: "-1", x2: "-1", y2: "-1" } }), [1]);
});

test("a photo with an unclear crop is skipped, because uncropped photos show hands and floors", () => {
	assert.equal(pickFront({ front_sr: { imgid: 1, x1: 1, y1: 1, x2: 90, y2: 90 } }), null);
	assert.equal(pickFront({ 1: sizes(300, 400), front_sr: { imgid: 1, x1: 0, y1: 0, x2: 2000, y2: 3000 } }), null);
	assert.equal(pickFront({ 1: sizes(300, 400), front_sr: { imgid: 1, angle: "12" } }), null);
	assert.equal(pickFront({ 1: sizes(300, 400), front_sr: { imgid: 1, x1: 0, y1: 10, x2: 200, y2: 15 } }), null);
});

test("the picture list is complete and safe to use in file names", () => {
	const list = Object.entries(JSON.parse(readFileSync(new URL("../src/pictures.json", import.meta.url), "utf8")));
	assert.ok(list.length > 5000);
	for (const [key, value] of list) {
		assert.match(key, /^[1-9]\d{5,13}$/);
		assert.ok(!HIDDEN.has(key), key);
		assert.ok([1, 6].includes(value.length) && value.every(Number.isInteger) && value[0] > 0, key);
		if (value.length === 6) assert.ok(value[1] % 90 === 0 && value[2] < value[4] && value[3] < value[5] && value[4] <= 1000 && value[5] <= 1000, key);
	}
});
