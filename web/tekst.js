// Zajedničko za pravljenje baze i za pretragu u pregledaču.
const CIR = { а: "a", б: "b", в: "v", г: "g", д: "d", ђ: "dj", е: "e", ж: "z", з: "z", и: "i", ј: "j", к: "k", л: "l", љ: "lj", м: "m", н: "n", њ: "nj", о: "o", п: "p", р: "r", с: "s", т: "t", ћ: "c", у: "u", ф: "f", х: "h", ц: "c", ч: "c", џ: "dz", ш: "s" };

/** Mala slova, bez kvačica, ćirilica u latinicu: "Шећер" i "Šećer" postaju "secer". */
export function uprosti(tekst) {
	return String(tekst)
		.toLowerCase()
		.replace(/[а-џ]/g, (s) => CIR[s] ?? s)
		.replace(/đ/g, "dj")
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/\s+/g, " ")
		.trim();
}

export function reci(tekst) {
	return uprosti(tekst).match(/[a-z]+|\d+(?:[.,]\d+)?/g) ?? [];
}

/** Skida padežni nastavak, da "jaje" nađe "jaja", a "banane" nađe "banana". */
export function koren(rec) {
	return /^[a-z]{4,}$/.test(rec) ? rec.replace(/[aeiou]$/, "") : rec;
}
