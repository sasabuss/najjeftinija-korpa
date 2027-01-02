import { stem, words, simplify } from "../web/text.js";
import { productKey } from "./barcode.js";
import { ageInDays, MAX_AGE_DAYS } from "./checks.js";
import { parseRow, currentRows } from "./price-list.js";
import { stripPackCodes, parseQuantity } from "./quantity.js";
import { STORES } from "./sources.js";
import SHOPS from "./shops.json" with { type: "json" };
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

/**
 * Chains sometimes use one barcode for different things: a price per kg and per piece,
 * or a can and a box of 24 cans. Such prices must not be compared.
 */
const isSamePack = (a, b) => !a || !b || (Boolean(a.weighed) === Boolean(b.weighed) && (a.unit !== b.unit || Math.max(a.qty / b.qty, b.qty / a.qty) < 1.5));

// Catches the boxes whose name does not say how many pieces are inside.
const isSimilarPrice = (prices, price) => Object.values(prices).every((c) => Math.max(c.regular / price, price / c.regular) < 8);

/** Reads one price list. Throws when it is incomplete, so bad data never reaches shoppers. */
async function readSource(source, path, today) {
	const rows = [];
	let invalid = 0;
	let date = "";
	for await (const line of currentRows(path)) {
		const r = parseRow(line);
		if (!r) { invalid++; continue; }
		if (!source.formats[r.format]) continue;
		rows.push(r);
		if (r.date > date) date = r.date;
	}
	if (rows.length < source.minRows) throw new Error(`${source.id}: only ${rows.length} current prices, expected at least ${source.minRows}`);
	if (invalid > rows.length * 0.02) throw new Error(`${source.id}: ${invalid} invalid rows`);
	if (source.optional && ageInDays(date, today) > MAX_AGE_DAYS) throw new Error(`${source.id}: price list is dated ${date}`);
	return { rows, invalid, date };
}

/** Builds the catalog. A problem with an optional price list only leaves that chain out. */
export async function buildCatalog(sources, filePath, today) {
	const products = new Map();
	const categories = new Map();
	const report = [];
	const skipped = [];
	const activeStores = new Map(); // store id -> date of its price list
	let date = "";

	for (const source of sources) {
		let input;
		try {
			input = await readSource(source, filePath(source), today);
		} catch (err) {
			if (!source.optional) throw err;
			skipped.push(err.message);
			continue;
		}
		for (const r of input.rows) {
			const store = source.formats[r.format];
			activeStores.set(store, input.date);
			const name = tidyName(r.name);
			const qty = parseQuantity({ ...r, unitPrice: source.unitPriceUnreliable ? null : r.unitPrice, multipacks: source.multipacks });
			if (!categories.has(r.category)) categories.set(r.category, r.categoryName);

			let key = productKey(r.barcode, source.id, name);
			let p = products.get(key);
			if (p && !(isSamePack(p.qty, qty) && isSimilarPrice(p.prices, r.price))) {
				key = `${source.id}:${key}`;
				p = products.get(key);
			}
			if (!p) products.set(key, (p = { key, name, brand: tidyBrand(r.brand), cat: r.category, qty, names: new Set(), prices: {} }));
			p.names.add(`${name} ${r.brand}`);
			p.brand ||= tidyBrand(r.brand);
			p.qty ??= qty;
			const old = p.prices[store];
			const next = { regular: r.price, sale: r.sale, saleEnd: r.saleEnd };
			// Lidl sometimes lists the same barcode twice; the lower price applies.
			if (!old || (next.sale ?? next.regular) < (old.sale ?? old.regular)) p.prices[store] = next;
		}
		report.push({ source: source.id, rowCount: input.rows.length, invalid: input.invalid, date: input.date });
		if (input.date > date) date = input.date;
	}

	const list = [...products.values()].sort((a, b) => a.cat - b.cat || a.name.localeCompare(b.name, "sr"));
	for (const p of list) {
		p.type = findType([...p.names].map(simplify), p.cat, p.qty);
		if (p.brand) p.name = withBrandCase(p.name, p.brand);
	}
	return { date, report, skipped, stores: STORES.filter((s) => activeStores.has(s.id)).map((s) => ({ ...s, date: activeStores.get(s.id) })), categories, list };
}

/**
 * Compact shape for the browser. Each product is an array:
 * [key, name, brand, category, quantity, unit, weighed, type, extra words, [[store, regular, sale, sale end], ...], 1 if it has a picture]
 */
export function forBrowser({ date, report, stores, categories, list }, hasPicture = () => false) {
	const rows = list.map((p) => {
		const nameWords = new Set(words(`${p.name} ${p.brand}`).map(stem));
		const extraWords = [...new Set([...p.names].flatMap(words).flatMap((r) => (FULL_WORDS[r] ? [r, ...FULL_WORDS[r].split(" ")] : [r])))].filter((r) => r.length > 1 && !nameWords.has(stem(r)));
		const prices = stores.flatMap(({ id }, i) => {
			const c = p.prices[id];
			return c ? [c.sale ? [i, c.regular, c.sale, c.saleEnd ?? ""] : [i, c.regular]] : [];
		});
		return [p.key, p.name, p.brand, p.cat, p.qty?.qty ?? 0, p.qty?.unit ?? "", p.qty?.weighed ? 1 : 0, p.type, extraWords.join(" "), prices, ...(hasPicture(p.key) ? [1] : [])];
	});
	const info = {
		version: 1,
		date,
		sources: report.map(({ source, date: d }) => ({ source, date: d })),
		stores,
		shops: SHOPS.filter((s) => stores.some((x) => x.id === s.store)),
		categories: Object.fromEntries([...categories].sort((a, b) => a[0] - b[0])),
		types: TYPES.map(({ id, name, cat, unit, qty, tol, byWeight }) => ({ id, name, cat: cat[0], unit, qty, tol, ...(byWeight && { byWeight }) })),
	};
	return { info, rows };
}
