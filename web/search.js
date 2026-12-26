import { FIELD } from "./basket.js";
import { stem, words } from "./text.js";

// What else people type for a type whose name does not contain it.
const TYPE_SYNONYMS = { "milk-uht": "trajno", "sour-cream": "mileram", butter: "puter", gouda: "sir kackavalj", trappist: "sir kackavalj", mozzarella: "sir mozzarella", "bread-dark": "crni razani", salt: "kuhinjska", "sunflower-oil": "zejtin", spaghetti: "testenina makarone", pasta: "makaroni pasta", "chicken-breast": "piletina belo meso", "chicken-legs": "piletina", "chicken-whole": "piletina", "minced-meat": "faš", "pork-neck": "svinjetina meso", "pork-leg": "svinjetina meso", sausages: "hrenovke", tuna: "tuna", coffee: "turska", "water-sparkling": "mineralna gazirana", "water-still": "obicna", "fries-frozen": "krompirici", "toilet-paper": "wc", "dish-soap": "sredstvo posudje", oats: "kasa zobene", oranges: "narandze", "orange-juice": "narandza djus", tomatoes: "cervene", mayonnaise: "majoneza" };

export function buildIndex(catalog) {
	const { info, products } = catalog;
	const typeTerms = info.types.map((v) => words(`${v.name} ${TYPE_SYNONYMS[v.id] ?? ""}`).map(stem));
	const typeText = typeTerms.map((r) => ` ${r.join(" ")}`);
	const text = products.map((p) => {
		const type = p[FIELD.type] >= 0 ? typeText[p[FIELD.type]] : "";
		return ` ${words(`${p[FIELD.name]} ${p[FIELD.brand]} ${p[FIELD.words]}`).map(stem).join(" ")}${type}`;
	});
	return { catalog, text, typeTerms, typeText };
}

const terms = (query) => words(query).map(stem).filter((r) => r.length > 1 || /\d/.test(r));

export function searchTypes(index, query) {
	const wanted = terms(query).filter((r) => !/\d/.test(r));
	if (!wanted.length) return [];
	return index.typeText
		.map((t, i) => {
			if (!wanted.every((r) => t.includes(` ${r}`))) return null;
			// "so" (salt) should find salt before "sok" (juice).
			const wholeWords = wanted.filter((r) => index.typeTerms[i].includes(r)).length;
			return { i, points: wholeWords * 10 - (index.typeTerms[i][0] === wanted[0] ? 0 : 1) };
		})
		.filter(Boolean)
		.sort((a, b) => b.points - a.points || a.i - b.i)
		.map((x) => x.i);
}

/** Searches all products; every typed word must start some word of the name. */
export function searchProducts(index, query) {
	const wanted = terms(query);
	if (!wanted.length) return [];
	const hits = [];
	const { products } = index.catalog;
	for (let i = 0; i < products.length; i++) {
		const t = index.text[i];
		if (!wanted.every((r) => t.includes(` ${r}`))) continue;
		const p = products[i];
		let points = p[FIELD.prices].length * 2;
		if (p[FIELD.type] >= 0) points += 12;
		if (t.startsWith(` ${wanted[0]}`)) points += 8;
		for (const r of wanted) if (`${t} `.includes(` ${r} `)) points += 5;
		hits.push({ p, points });
	}
	return hits.sort((a, b) => b.points - a.points).map((x) => x.p);
}

/** Turns "mleko, hleb" or a multi-line list into items. The comma in "1,5 l" does not split. */
export function splitList(text) {
	return text
		.split(/\n|;|,(?!\d)/)
		.map((s) => s.replace(/^[\s\-•*\d.)]*(?=\p{L})/u, "").trim().slice(0, 60))
		.filter(Boolean)
		.slice(0, 60);
}
