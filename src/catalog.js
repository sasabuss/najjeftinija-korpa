import { stem, words, simplify } from "../web/text.js";
import { productKey } from "./barcode.js";
import { parseRow, currentRows } from "./price-list.js";
import { stripPackCodes, parseQuantity } from "./quantity.js";
import { STORES } from "./sources.js";
import { findType, TYPES } from "./types.js";

const ACRONYMS = new Set(["ND", "UHT", "EV", "UMK", "XXL", "XL", "TM", "TB", "PET", "WC", "SPF", "BBQ", "DR", "IPA"]);

/** Turns "MLEKO UHT 2,8%MM 1L" into "Mleko UHT 2,8%mm 1l"; names that are not all caps stay as they are. */
export function tidyName(name) {
	const t = stripPackCodes(name).replace(/\b(\d+(?:[.,]\d+)?\s?(?:kg|g|l|ml)) \1(?=\s|$)/gi, "$1");
	if (t !== t.toUpperCase()) return t.charAt(0).toUpperCase() + t.slice(1);
	const lower = t.split(" ").map((r) => (ACRONYMS.has(r) ? r : r.toLowerCase())).join(" ");
	return lower.charAt(0).toUpperCase() + lower.slice(1);
}

const tidyBrand = (m) => {
	const t = m.trim();
	if (!t || /nije definisana|^brend$|^ostalo|^razno|^n\/?a$|^povr|^voce$|^-+$/.test(simplify(t))) return "";
	return t === t.toUpperCase() && t.length > 3 ? t.toLowerCase().replace(/(^|[\s&'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : t;
};

/** Restores brand casing: "Mleko 1l k plus" becomes "Mleko 1l K Plus". */
const withBrandCase = (name, brand) => {
	const i = name.toLowerCase().indexOf(brand.toLowerCase());
	return i < 0 ? name : name.slice(0, i) + brand + name.slice(i + brand.length);
};

// Price list abbreviations that no shopper would ever type.
const FULL_WORDS = { tp: "toalet papir", zp: "pasta za zube", det: "deterdzent", deter: "deterdzent", tec: "tecni", cok: "cokolada", coko: "cokolada", kob: "kobasica", sam: "sampon", omek: "omeksivac", bkb: "batak karabatak", kaps: "kapsule", kps: "kapsule", testen: "testenina", marg: "margarin", hr: "hrana", posudje: "sudovi", sud: "sudovi", hrenovka: "virsla", mozzarella: "mocarela", ketchup: "kecap", penne: "makarone", fusilli: "makarone" };

/** Builds the catalog. Throws when a price list is incomplete, so bad data never reaches shoppers. */
export async function buildCatalog(sources, filePath) {
	const products = new Map();
	const categories = new Map();
	const report = [];
	let date = "";

	for (const source of sources) {
		let rowCount = 0;
		let invalid = 0;
		let sourceDate = "";
		for await (const line of currentRows(filePath(source))) {
			const r = parseRow(line);
			if (!r) { invalid++; continue; }
			const store = source.formats[r.format];
			if (!store) continue;
			rowCount++;
			if (r.date > sourceDate) sourceDate = r.date;
			const name = tidyName(r.name);
			const qty = parseQuantity({ ...r, unitPrice: source.unitPriceUnreliable ? null : r.unitPrice, multipacks: source.multipacks });
			if (!categories.has(r.category)) categories.set(r.category, r.categoryName);

			const key = productKey(r.barcode, source.id, name);
			let p = products.get(key);
			if (!p) products.set(key, (p = { key, name, brand: tidyBrand(r.brand), cat: r.category, qty, names: new Set(), prices: {} }));
			p.names.add(`${name} ${r.brand}`);
			p.brand ||= tidyBrand(r.brand);
			p.qty ??= qty;
			const old = p.prices[store];
			const next = { regular: r.price, sale: r.sale, saleEnd: r.saleEnd };
			// Lidl sometimes lists the same barcode twice; the lower price applies.
			if (!old || (next.sale ?? next.regular) < (old.sale ?? old.regular)) p.prices[store] = next;
		}
		if (rowCount < source.minRows) throw new Error(`${source.id}: only ${rowCount} current prices, expected at least ${source.minRows}`);
		if (invalid > rowCount * 0.02) throw new Error(`${source.id}: ${invalid} invalid rows`);
		report.push({ source: source.id, rowCount, invalid, date: sourceDate });
		if (sourceDate > date) date = sourceDate;
	}

	const list = [...products.values()].sort((a, b) => a.cat - b.cat || a.name.localeCompare(b.name, "sr"));
	for (const p of list) {
		p.type = findType([...p.names].map(simplify), p.cat, p.qty);
		if (p.brand) p.name = withBrandCase(p.name, p.brand);
	}
	return { date, report, categories, list };
}

/**
 * Compact shape for the browser. Each product is an array:
 * [key, name, brand, category, quantity, unit, weighed, type, extra words, [[store, regular, sale, sale end], ...]]
 */
export function forBrowser({ date, report, categories, list }) {
	const rows = list.map((p) => {
		const nameWords = new Set(words(`${p.name} ${p.brand}`).map(stem));
		const extraWords = [...new Set([...p.names].flatMap(words).flatMap((r) => (FULL_WORDS[r] ? [r, ...FULL_WORDS[r].split(" ")] : [r])))].filter((r) => r.length > 1 && !nameWords.has(stem(r)));
		const prices = STORES.flatMap(({ id }, i) => {
			const c = p.prices[id];
			return c ? [c.sale ? [i, c.regular, c.sale, c.saleEnd ?? ""] : [i, c.regular]] : [];
		});
		return [p.key, p.name, p.brand, p.cat, p.qty?.qty ?? 0, p.qty?.unit ?? "", p.qty?.weighed ? 1 : 0, p.type, extraWords.join(" "), prices];
	});
	const info = {
		version: 1,
		date,
		sources: report.map(({ source, date: d }) => ({ source, date: d })),
		stores: STORES,
		categories: Object.fromEntries([...categories].sort((a, b) => a[0] - b[0])),
		types: TYPES.map(({ id, name, cat, unit, qty, tol, byWeight }) => ({ id, name, cat: cat[0], unit, qty, tol, ...(byWeight && { byWeight }) })),
	};
	return { info, rows };
}
