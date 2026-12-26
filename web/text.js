// Shared by the catalog build and the search in the browser.
const CYRILLIC = { а: "a", б: "b", в: "v", г: "g", д: "d", ђ: "dj", е: "e", ж: "z", з: "z", и: "i", ј: "j", к: "k", л: "l", љ: "lj", м: "m", н: "n", њ: "nj", о: "o", п: "p", р: "r", с: "s", т: "t", ћ: "c", у: "u", ф: "f", х: "h", ц: "c", ч: "c", џ: "dz", ш: "s" };

/** Lower case, no diacritics, Cyrillic to Latin: "Шећер" and "Šećer" both become "secer". */
export function simplify(text) {
	return String(text)
		.toLowerCase()
		.replace(/[а-џ]/g, (s) => CYRILLIC[s] ?? s)
		.replace(/đ/g, "dj")
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/\s+/g, " ")
		.trim();
}

export function words(text) {
	return simplify(text).match(/[a-z]+|\d+(?:[.,]\d+)?/g) ?? [];
}

/** Drops the case ending, so "jaje" finds "jaja" and "banane" finds "banana". */
export function stem(word) {
	return /^[a-z]{4,}$/.test(word) ? word.replace(/[aeiou]$/, "") : word;
}
