// Distances to shops. It never touches the page, so it can be tested on its own.

export const RADII_KM = [1, 2, 5, 10];
export const DEFAULT_RADIUS_KM = 5;

const EARTH_RADIUS_KM = 6371;
const toRadians = (degrees) => (degrees * Math.PI) / 180;

/** Straight-line distance; roads are always longer. */
export function distanceKm(a, b) {
	const h = Math.sin(toRadians(b.lat - a.lat) / 2) ** 2 + Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(toRadians(b.lon - a.lon) / 2) ** 2;
	return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

export const shopId = (shop) => `${shop.store}|${shop.address}`;

/** All shops with their distance from "origin", nearest first. */
export const byDistance = (shops, origin) => shops.map((shop) => ({ shop, km: distanceKm(origin, shop) })).sort((a, b) => a.km - b.km);

/**
 * The nearest shop of every chain within the radius, as a Map from store id to { shop, km }.
 * The chosen shop always represents its own chain, even when another one is nearer.
 */
export function nearbyStores(shops, origin, radiusKm, chosen = null) {
	const nearby = new Map();
	if (chosen) nearby.set(chosen.store, { shop: chosen, km: distanceKm(origin, chosen) });
	for (const x of byDistance(shops, origin)) if (x.km <= radiusKm && !nearby.has(x.shop.store)) nearby.set(x.shop.store, x);
	return nearby;
}

/** About 100 m of precision is enough to rank shops, so the exact position is never kept. */
export const roundPosition = ({ latitude, longitude }) => ({ lat: Math.round(latitude * 1000) / 1000, lon: Math.round(longitude * 1000) / 1000 });

/** Opens the shop in Google Maps. These links are free and need no key; nothing is sent before the tap. */
export const mapLink = (shop, name) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name}, ${shop.address}, Niš`)}`;

/** The center of Niš, used only to order the shops before the location is known. */
export const CITY_CENTER = { lat: 43.3209, lon: 21.8958 };

/** Stored data can be old or corrupted, so everything is validated. */
export function readPlace(raw, shops) {
	const isCoordinate = (x, limit) => typeof x === "number" && Math.abs(x) <= limit;
	const origin = isCoordinate(raw?.origin?.lat, 90) && isCoordinate(raw?.origin?.lon, 180) ? { lat: raw.origin.lat, lon: raw.origin.lon } : null;
	return {
		origin,
		radius: RADII_KM.includes(raw?.radius) ? raw.radius : DEFAULT_RADIUS_KM,
		// The shopper asked us to forget the location, so we do not ask for it again on our own.
		declined: raw?.declined === true,
		shop: shops.find((s) => shopId(s) === raw?.shop) ?? null,
	};
}
