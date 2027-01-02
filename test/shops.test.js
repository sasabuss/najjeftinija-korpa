import assert from "node:assert/strict";
import { test } from "node:test";
import SHOPS from "../src/shops.json" with { type: "json" };
import { STORES } from "../src/sources.js";
import { byDistance, DEFAULT_RADIUS_KM, distanceKm, mapLink, nearbyStores, readPlace, roundPosition, shopId } from "../web/shops.js";

const center = { lat: 43.32, lon: 21.9 };
// 0.01 degrees of latitude is about 1.11 km.
const shop = (store, address, north) => ({ store, address, lat: center.lat + north, lon: center.lon });
const shops = [shop("a", "far", 0.03), shop("a", "near", 0.01), shop("b", "street", 0.02), shop("c", "village", 0.2)];

test("distance between two known points", () => {
	assert.ok(Math.abs(distanceKm({ lat: 44.8125, lon: 20.4612 }, { lat: 43.3209, lon: 21.8958 }) - 202) < 3);
	assert.equal(distanceKm(center, center), 0);
});

test("shops are ordered by distance", () => {
	assert.deepEqual(byDistance(shops, center).map((x) => x.shop.address), ["near", "street", "far", "village"]);
});

test("every chain within the radius is represented by its nearest shop", () => {
	const nearby = nearbyStores(shops, center, 5);
	assert.deepEqual([...nearby].map(([id, x]) => [id, x.shop.address]), [["a", "near"], ["b", "street"]]);
	assert.equal(nearbyStores(shops, center, 1).size, 0);
});

test("the chosen shop is always compared, even outside the radius", () => {
	const nearby = nearbyStores(shops, center, 2, shops[0]);
	assert.equal(nearby.get("a").shop.address, "far");
	assert.deepEqual([...nearbyStores(shops, center, 1, shops[3]).keys()], ["c"]);
});

test("the stored position is rounded and validated", () => {
	assert.deepEqual(roundPosition({ latitude: 43.320912, longitude: 21.895771 }), { lat: 43.321, lon: 21.896 });
	assert.deepEqual(readPlace({ origin: center, radius: 2, shop: "b|street" }, shops), { origin: center, radius: 2, declined: false, shop: shops[2] });
	const empty = { origin: null, radius: DEFAULT_RADIUS_KM, declined: false, shop: null };
	assert.equal(readPlace({ declined: true }, shops).declined, true);
	for (const raw of [null, {}, "x", { origin: { lat: "43", lon: 21 }, radius: 999, shop: "gone" }, { origin: { lat: 400, lon: 0 } }]) assert.deepEqual(readPlace(raw, shops), empty);
});

test("a map link names the shop and escapes its address", () => {
	assert.equal(mapLink({ address: "9. brigade 2 & 4" }, "Čutura"), "https://www.google.com/maps/search/?api=1&query=%C4%8Cutura%2C%209.%20brigade%202%20%26%204%2C%20Ni%C5%A1");
});

test("the real shops are in Niš, unique and belong to known chains", () => {
	const nis = { lat: 43.3209, lon: 21.8958 };
	for (const s of SHOPS) {
		assert.ok(STORES.some((x) => x.id === s.store), s.store);
		assert.ok(distanceKm(nis, s) < 12, shopId(s));
	}
	assert.equal(new Set(SHOPS.map(shopId)).size, SHOPS.length);
	// Mercator has no shop in Niš; every other chain must have at least one.
	assert.deepEqual(STORES.filter((x) => !SHOPS.some((s) => s.store === x.id)).map((x) => x.id), ["mercator"]);
});
