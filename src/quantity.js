import { simplify } from "../web/text.js";

const UNITS = { kg: ["kg", 1], g: ["kg", 0.001], gr: ["kg", 0.001], l: ["l", 1], lit: ["l", 1], dl: ["l", 0.1], cl: ["l", 0.01], ml: ["l", 0.001] };
const toNumber = (t) => Number(t.replace(",", "."));
const roundQty = (x) => Math.round(x * 10000) / 10000;

/** Lidl appends pack codes (MK12, SK3) to names; they mean nothing to shoppers. */
export const stripPackCodes = (name) => name.replace(/[\s/]*\b[MS]K\s?\d+(?:[.,]\d+)?(?=\s|$|[A-Z])/g, " ").replace(/\s+/g, " ").trim();

/** Reads the quantity from a name: "6x1,5l" is { qty: 9, unit: "l" }. Returns null if there is none. */
export function quantityFromName(name) {
	// "4+2 gratis" is not a weight in grams.
	const t = simplify(stripPackCodes(name)).replace(/\d\s?\+\s?\d\s?gr[a-z]*(?=\s|$)/g, " ");
	const m = "(kg|gr|g|lit|ml|cl|dl|l)(?![a-z])";
	const n = "(\\d+(?:[.,]\\d+)?)";

	// "10x160 listića" means 10 rolls.
	let r = t.match(/(?<!\d)(\d+)\s?x\s?\d+(?=.*list)/);
	if (r) return { qty: Number(r[1]), unit: "kom" };

	r = t.match(new RegExp(`(?<!\\d)(?<!\\d[.,])(\\d+)\\s?[x*]\\s?${n}\\s?${m}`));
	if (r) return { qty: roundQty(Number(r[1]) * toNumber(r[2]) * UNITS[r[3]][1]), unit: UNITS[r[3]][0] };

	r = t.match(new RegExp(`(?<!\\d)(?<!\\d[.,])${n}\\s?${m}\\s?\\+\\s?${n}\\s?${m}`));
	if (r && UNITS[r[2]][0] === UNITS[r[4]][0]) return { qty: roundQty(toNumber(r[1]) * UNITS[r[2]][1] + toNumber(r[3]) * UNITS[r[4]][1]), unit: UNITS[r[2]][0] };

	const matches = [...t.matchAll(new RegExp(`(?<!\\d)(?<!\\d[.,])${n}\\s?${m}`, "g"))].filter((x) => toNumber(x[1]) > 0);
	if (matches.length) {
		const z = matches.at(-1);
		return { qty: roundQty(toNumber(z[1]) * UNITS[z[2]][1]), unit: UNITS[z[2]][0] };
	}

	r = t.match(/(?<!\d)(?<!\d[.,])(\d+)\s?(?:kom|rolni|rolne|rol|caps|kaps|tableta|tabl|tab|pranja|wl)(?![a-z])/) ?? t.match(/(?<![\d.,/])(\d+)\/1(?![\d/])/);
	if (r && Number(r[1]) > 0) return { qty: Number(r[1]), unit: "kom" };
	return null;
}

/**
 * Quantity of one price list row. "weighed" means the price is per 1 kg and the goods are weighed.
 * "unitPrice" is the official price per kg/l, or null if it cannot be trusted for that chain.
 */
export function parseQuantity({ name, rawUnit, category, price, unitPrice, multipacks = false }) {
	const j = simplify(rawUnit).replace(/^kgr$/, "kg");
	const approximate = /(?<![a-z])cca?(?![a-z])|(?<![a-z])ca\.?\s?\d/.test(simplify(name));
	let k = quantityFromName(name);
	// For bags and diapers "120L" and "7-14KG" describe the use, not the quantity.
	if (k && k.unit !== "kom" && [19, 20, 23].includes(category) && /\b(kes[ae]|vrec|pelen)/.test(simplify(name))) k = null;

	// "JAJA M 10/1 53-63GR": the weight is that of one egg.
	const eggs = category === 1 && k?.unit === "kg" && /\bjaj[ae]\b.*?(?<![\d.,/])(\d+)\/1(?![\d/])/.exec(simplify(name));
	if (eggs) k = { qty: Number(eggs[1]), unit: "kom" };

	if (unitPrice) {
		const samePrice = Math.abs(unitPrice - price) < 0.02;
		if (samePrice && (approximate || j === "kg") && (!k || k.unit === "kg") && k?.qty !== 1) return { qty: 1, unit: "kg", weighed: true };
		const computed = price / unitPrice;
		if (k) {
			// "PIVO 0,5L 5+1 GRATIS": the name says 0.5 l, but the price per litre reveals a 3 l pack.
			if (multipacks && !samePrice && k.unit !== "kom" && computed > k.qty * 1.15 && computed < k.qty * 40) return { qty: roundQty(computed), unit: k.unit };
			return k;
		}
		if (!samePrice && (j === "kg" || j === "l") && computed > 0.004 && computed < 50) return { qty: roundQty(computed), unit: j };
		return null;
	}
	const perPiece = category === 3 && /\bkom(ad)?\b/.test(simplify(name));
	if (j === "kg" && !perPiece && [1, 3, 8, 9].includes(category) && (approximate || !k)) return { qty: 1, unit: "kg", weighed: true };
	return k;
}
