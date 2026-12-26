import { FIELD } from "../web/basket.js";

export const MAX_AGE_DAYS = 5;
export const ageInDays = (date, today) => (Date.parse(today) - Date.parse(date)) / 864e5;
const MAX_DROP = 0.4;
const MAX_PRICE_SHIFT = 1.35;

/**
 * Compares the new catalog with the one on the live site and returns a list of problems.
 * Catches price lists that are stale, cut in half or priced in the wrong unit.
 */
export function findProblems({ info, products }, old, today) {
	const problems = [];
	for (const { source, date } of info.sources) {
		if (!(ageInDays(date, today) <= MAX_AGE_DAYS)) problems.push(`${source}: price list is dated ${date}`);
	}
	if (!old) return problems;

	const oldPrices = new Map();
	const oldCounts = {};
	for (const p of old.products) for (const c of p[FIELD.prices]) {
		const id = old.info.stores[c[0]].id;
		oldPrices.set(`${id}|${p[FIELD.key]}`, c[1]);
		oldCounts[id] = (oldCounts[id] ?? 0) + 1;
	}
	info.stores.forEach(({ id, name }, i) => {
		const previous = oldCounts[id];
		if (!previous) return;
		const prices = products.flatMap((p) => p[FIELD.prices].filter((c) => c[0] === i).map((c) => [p[FIELD.key], c[1]]));
		if (prices.length < previous * (1 - MAX_DROP)) problems.push(`${name}: ${prices.length} products instead of ${previous}`);
		const ratios = prices.map(([k, c]) => c / oldPrices.get(`${id}|${k}`)).filter(Number.isFinite).sort((a, b) => a - b);
		const median = ratios[Math.floor(ratios.length / 2)];
		if (median > MAX_PRICE_SHIFT || median < 1 / MAX_PRICE_SHIFT) problems.push(`${name}: prices suddenly changed by a factor of ${median.toFixed(2)}`);
	});
	return problems;
}
