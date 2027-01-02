import { FIELD } from "./basket.js";
import { stem, words } from "./text.js";

// What else people type for a type whose name does not contain it.
const TYPE_SYNONYMS = { "milk-uht": "trajno", "sour-cream": "mileram", butter: "puter", gouda: "sir kackavalj", trappist: "sir kackavalj", mozzarella: "sir mozzarella", "bread-dark": "crni razani", salt: "kuhinjska", "sunflower-oil": "zejtin", spaghetti: "testenina makarone", pasta: "makaroni pasta", "chicken-breast": "piletina belo meso pileca prsa", "chicken-legs": "piletina", "chicken-whole": "piletina", "minced-meat": "faš", "pork-neck": "svinjetina meso", "pork-leg": "svinjetina meso", sausages: "hrenovke", tuna: "tuna", coffee: "turska", "water-sparkling": "mineralna gazirana", "water-still": "obicna", "fries-frozen": "krompirici", "toilet-paper": "wc", "dish-soap": "sredstvo posudje", oats: "kasa zobene", oranges: "narandze", "orange-juice": "narandza djus", tomatoes: "cervene", mayonnaise: "majoneza" };

export function buildIndex(catalog) {
	const { info, products } = catalog;
	const typeTerms = info.types.map((v) => words(`${v.name} ${TYPE_SYNONYMS[v.id] ?? ""}`).map(stem));
	const typeText = typeTerms.map((r) => ` ${r.join(" ")}`);
	const text = products.map((p) => {
		const type = p[FIELD.type] >= 0 ? typeText[p[FIELD.type]] : "";
		return ` ${words(`${p[FIELD.name]} ${p[FIELD.brand]} ${p[FIELD.words]}`).map(stem).join(" ")}${type}`;
	});
	const names = products.map((p) => words(p[FIELD.name]).map(stem));
	const brands = products.map((p) => words(p[FIELD.brand]).map(stem));
	const vocabulary = new Map();
	for (const t of text) for (const w of t.split(" ")) if (w.length > 3) vocabulary.set(w, (vocabulary.get(w) ?? 0) + 1);
	return { catalog, text, typeTerms, typeText, vocabulary, names, brands };
}

const STOP_WORDS = new Set(["za", "od", "sa", "na", "u", "i"]);

// Everyday words (as stems) that price lists write differently.
const ALIASES = { kok: ["coc"], kol: ["col"], piletin: ["pilec"], svinjetin: ["svinj"], junetin: ["junec"], govedin: ["govedj"], curetin: ["curec"], kornfleks: ["corn"], prasak: ["prah", "prask", "deterdzent"], hljeb: ["hleb"], mlijek: ["mlek"], paradajz: ["parad"], rib: ["oslic", "pastrmk", "skus", "losos", "saran", "sardin"] };

/** Splits a query into terms. Each term lists the word starts that satisfy it, best first. */
function terms(query) {
	const all = words(query).filter((w) => w.length > 1 || /\d/.test(w));
	const useful = all.filter((w) => !STOP_WORDS.has(w));
	return (useful.length ? useful : all).map((word) => {
		const s = stem(word);
		return { word: s, starts: [s.length > 3 ? s : word, ...(ALIASES[s] ?? [])] };
	});
}

// "feta" must not find "fettuccine", so a short stem counts only as a whole word.
const isWhole = (text, { word, starts }) => [word, ...starts].some((s) => `${text} `.includes(` ${s} `));
const matches = (text, term) => isWhole(text, term) || term.starts.some((s) => text.includes(` ${s}`));

/** True if a and b differ by one added, missing, changed or swapped letter. */
function isOneTypoAway(a, b) {
	if (Math.abs(a.length - b.length) > 1) return false;
	let i = 0;
	while (i < a.length && a[i] === b[i]) i++;
	if (a.length > b.length) return a.slice(i + 1) === b.slice(i);
	if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
	return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

/** Replaces a word that almost no product contains with the most common word one typo away. */
function fixTypos(index, wanted) {
	return wanted.map((term) => {
		if (term.word.length < 4 || /\d/.test(term.word)) return term;
		// Price lists have typos too, so one or two hits do not prove that the word is right.
		let hits = 0;
		for (const t of index.text) if (matches(t, term) && ++hits > 2) return term;
		let best = hits ? { word: term.word, count: hits * 20 } : null;
		for (const [word, count] of index.vocabulary) if (count > (best?.count ?? 0) && isOneTypoAway(term.word, word)) best = { word, count };
		return best && best.word !== term.word ? { word: best.word, starts: [best.word] } : term;
	});
}

function rankTypes(index, wanted) {
	const named = wanted.filter((r) => !/\d/.test(r.word));
	if (!named.length) return [];
	return index.typeText
		.map((t, i) => {
			// Two letters are too few to guess from: "so" (salt) must not offer "sok" (juice).
			if (!named.every((r) => (r.word.length > 2 ? matches(t, r) : isWhole(t, r)))) return null;
			const wholeWords = named.filter((r) => isWhole(t, r)).length;
			return { i, points: wholeWords * 10 - (index.typeTerms[i][0] === named[0].word ? 0 : 1) };
		})
		.filter(Boolean)
		.sort((a, b) => b.points - a.points || a.i - b.i)
		.map((x) => x.i);
}

/** True if the product is sold in the store; without a store, every product counts. */
export const isSoldIn = (p, store) => store === null || p[FIELD.prices].some((c) => c[0] === store);

/** "store" is a position in info.stores and limits the results to that store; null means all of them. */
export const searchTypes = (index, query, store = null) => rankTypes(index, fixTypos(index, terms(query))).filter((i) => store === null || index.catalog.byType[i].some((p) => isSoldIn(p, store)));

/** True if the brand starts with the typed words: "coca cola" fits "Coca Cola" and "Coca Cola Zero". */
const isBrand = (brand, wanted) => brand.length >= wanted.length && wanted.every((r, i) => brand[i] === r.word || r.starts.includes(brand[i]));

/**
 * Price lists often end a name with the distributor: "Sok jabuka Next 1l coca cola".
 * When the shopper asks for a brand, that ending must not make Next look like Coca Cola.
 */
function isOnlyDistributor(name, wanted) {
	const at = name.findIndex((w) => w === wanted[0].word || wanted[0].starts.includes(w));
	return at < 0 || (at > 0 && name.length - at <= wanted.length);
}

/** Searches all products; every typed word must start some word of the name. */
export function searchProducts(index, query, store = null) {
	const wanted = fixTypos(index, terms(query));
	if (!wanted.length) return [];
	const types = rankTypes(index, wanted);
	const hits = [];
	const { products } = index.catalog;
	for (let i = 0; i < products.length; i++) {
		const t = index.text[i];
		if (!wanted.every((r) => matches(t, r))) continue;
		const p = products[i];
		if (!isSoldIn(p, store)) continue;
		let points = Math.min(p[FIELD.prices].length, 6) * 2;
		// The words may come from another chain's name for the same barcode.
		if (wanted.every((r) => matches(` ${index.names[i].join(" ")}`, r))) points += 8;
		// Only a type that answers the query counts, so "kifla" does not put plain bread first.
		const rank = types.indexOf(p[FIELD.type]);
		if (rank >= 0) points += Math.max(12, 24 - rank * 4);
		if (wanted[0].starts.some((s) => t.startsWith(` ${s}`))) points += 8;
		for (const r of wanted) if (isWhole(t, r)) points += 8;
		hits.push({ p, points, ofBrand: isBrand(index.brands[i], wanted), onlyDistributor: isOnlyDistributor(index.names[i], wanted) });
	}
	// "Coca cola" asks for a brand; "vino" does not, although a few brands start with that word.
	const brandWanted = !types.length && hits.filter((x) => x.ofBrand).length > hits.length * 0.3;
	return hits
		.filter((x) => !brandWanted || x.ofBrand || !x.onlyDistributor)
		.sort((x, y) => (brandWanted && y.ofBrand - x.ofBrand) || y.points - x.points)
		.map((x) => x.p);
}

/** A few quick choices for what is being typed: grocery types first, then products. */
export function suggest(index, query, store = null, limit = 7) {
	const types = searchTypes(index, query, store).slice(0, 3);
	return { types, products: searchProducts(index, query, store).slice(0, limit - types.length) };
}

/** The item being typed: the last one, so "mleko, hle" gives "hle". */
export const lastItem = (text) => splitList(text.split(/\n|;|,(?!\d)/).at(-1))[0] ?? "";

/** The typed text without its last item: "mleko, hle" leaves "mleko, ". */
export const withoutLastItem = (text) => text.slice(0, Math.max(...[...text.matchAll(/\n|;|,(?!\d)/g)].map((m) => m.index + 1), 0)).replace(/([,;])$/, "$1 ");

/** Turns "mleko, hleb" or a multi-line list into items. The comma in "1,5 l" does not split. */
export function splitList(text) {
	return text
		.split(/\n|;|,(?!\d)/)
		.map((s) => s.replace(/^[\s\-•*\d.)]*(?=\p{L})/u, "").trim().slice(0, 60))
		.filter(Boolean)
		.slice(0, 60);
}
