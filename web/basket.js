// Basket maths. It never touches the page, so it can be tested on its own.

// Field positions of one product in data/products.json.
export const FIELD = { key: 0, name: 1, brand: 2, cat: 3, qty: 4, unit: 5, weighed: 6, type: 7, words: 8, prices: 9, picture: 10 };

const roundMoney = (x) => Math.round(x * 100) / 100;

/** The price valid on the day "today"; expired sales do not count. */
export function currentPrice(c, today) {
	return c.length > 2 && (!c[3] || today <= c[3]) ? { cost: c[2], onSale: true, regular: c[1] } : { cost: c[1], onSale: false, regular: c[1] };
}

export function prepareCatalog(info, products) {
	const byKey = new Map(products.map((p) => [p[FIELD.key], p]));
	const byType = info.types.map(() => []);
	for (const p of products) if (p[FIELD.type] >= 0) byType[p[FIELD.type]].push(p);
	const typeIndexById = new Map(info.types.map((v, i) => [v.id, i]));
	return { info, products, byKey, byType, typeIndexById };
}

/**
 * How many packs give the wanted quantity. Returns 0 if it does not fit.
 * Weighed goods give the exact amount (1.5 kg); for 1 kg you need two 500 g packs.
 */
export function packsNeeded(p, type, qty, tol = type.tol) {
	const packSize = p[FIELD.qty];
	if (!packSize) return 0;
	if (!type.byWeight) return Math.abs(packSize / qty - 1) <= tol + 1e-9 ? 1 : 0;
	if (p[FIELD.weighed]) return qty;
	const n = Math.round(qty / packSize);
	return n >= 1 && Math.abs((n * packSize) / qty - 1) <= tol + 1e-9 ? n : 0;
}

/** The best buy of one type in a store, chosen by price per kilogram, litre or piece. */
export function cheapestOfType(catalog, typeIndex, qty, store, today, tol) {
	const type = catalog.info.types[typeIndex];
	let bestMatch = null;
	for (const p of catalog.byType[typeIndex]) {
		const c = p[FIELD.prices].find((x) => x[0] === store);
		if (!c) continue;
		const n = packsNeeded(p, type, qty, tol);
		if (!n) continue;
		const price = currentPrice(c, today);
		const perUnit = price.cost / p[FIELD.qty];
		if (!bestMatch || perUnit < bestMatch.perUnit) bestMatch = { p, n, price, perUnit };
	}
	return bestMatch;
}

/** What one item costs in a store. "price" is for one pack (or 1 kg of weighed goods) and "count" is how many are needed. */
function resolveItem(catalog, item, store, today, allowSubstitutes) {
	if (item.kind === "type") {
		const v = catalog.typeIndexById.get(item.v);
		if (v === undefined) return null;
		const x = cheapestOfType(catalog, v, item.qty, store, today);
		return x && { product: x.p, price: x.price.cost, count: x.n * item.n, cost: roundMoney(x.price.cost * x.n * item.n), onSale: x.price.onSale, substituted: false };
	}
	const p = catalog.byKey.get(item.k);
	if (!p) return null;
	const c = p[FIELD.prices].find((x) => x[0] === store);
	if (c) {
		const price = currentPrice(c, today);
		return { product: p, price: price.cost, count: item.n, cost: roundMoney(price.cost * item.n), onSale: price.onSale, substituted: false };
	}
	if (!allowSubstitutes || p[FIELD.type] < 0 || !p[FIELD.qty]) return null;
	const x = cheapestOfType(catalog, p[FIELD.type], p[FIELD.qty], store, today, Math.max(catalog.info.types[p[FIELD.type]].tol, 0.1));
	return x && { product: x.p, price: x.price.cost, count: x.n * item.n, cost: roundMoney(x.price.cost * x.n * item.n), onSale: x.price.onSale, substituted: true };
}

/**
 * Prices the whole list in every store and ranks the stores.
 * A store with missing items never ranks above one that has more of the list,
 * and savings are measured only against stores missing the same items.
 * "only" limits the comparison to the given store ids, for example those nearby.
 */
export function calculateBasket(catalog, items, { today, allowSubstitutes = true, only = null } = {}) {
	const chosen = items.filter((s) => s.kind !== "text");
	const stores = catalog.info.stores.map((r, i) => {
		const resolved = chosen.map((s) => ({ item: s, ...resolveItem(catalog, s, i, today, allowSubstitutes) }));
		return {
			store: r,
			items: resolved,
			missing: resolved.filter((x) => !x.product).map((x) => x.item.id),
			substituted: resolved.filter((x) => x.substituted).length,
			total: roundMoney(resolved.reduce((z, x) => z + (x.cost ?? 0), 0)),
		};
	}).filter((r) => !only || only.has(r.store.id));
	stores.sort((a, b) => a.missing.length - b.missing.length || a.total - b.total || a.substituted - b.substituted);

	const first = stores[0];
	if (!first || !chosen.length || first.missing.length === chosen.length) return { stores, best: null, savings: 0, averageSavings: 0, comparableCount: 0 };
	const missingKey = String(first.missing);
	const comparable = stores.filter((r) => String(r.missing) === missingKey);
	const mostExpensive = Math.max(...comparable.map((r) => r.total));
	const average = comparable.reduce((z, r) => z + r.total, 0) / comparable.length;
	return {
		stores,
		best: first,
		mostExpensive: comparable.find((r) => r.total === mostExpensive),
		savings: roundMoney(mostExpensive - first.total),
		averageSavings: roundMoney(average - first.total),
		comparableCount: comparable.length,
	};
}
