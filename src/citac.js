import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { parse } from "csv-parse/sync";

const KOLONE = 15;
const broj = (t) => {
	const x = Number(String(t).trim().replace(",", "."));
	return t !== "" && Number.isFinite(x) ? x : null;
};

/** "26-12-2026" u "2026-12-26", da datumi mogu da se porede kao tekst. */
export function datum(t) {
	const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(String(t).trim());
	return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

export function procitajRed(linija) {
	let k;
	try {
		[k] = parse(linija, { delimiter: ";", relax_quotes: true, relax_column_count: true });
	} catch {
		// Neuparen navodnik u nazivu; tačka-zarez se u nazivima ne pojavljuje.
		k = linija.split(";");
	}
	if (k?.length !== KOLONE) return null;
	const cena = broj(k[8]);
	const dan = datum(k[7]);
	if (!(cena > 0) || !dan || !k[2].trim()) return null;

	let snizena = broj(k[10]);
	const od = datum(k[11]);
	const kraj = datum(k[12]);
	// Sniženje važi samo ako je stvarno niže i ako mu rok obuhvata dan cenovnika.
	if (!(snizena > 0 && snizena < cena) || (od && od > dan) || (kraj && kraj < dan)) snizena = null;

	return {
		kategorija: Number(k[0]),
		nazivKategorije: k[1].trim(),
		naziv: k[2].replace(/\s+/g, " ").trim(),
		marka: k[3].trim(),
		barkod: k[4].trim(),
		jedinica: k[5].trim(),
		format: k[6].trim(),
		dan,
		cena,
		jedinicna: broj(k[9]),
		snizena,
		kraj: snizena ? kraj : null,
	};
}

/** Čita red po red, pa i fajl od 50 MB troši malo memorije. */
export async function* vazeciRedovi(putanja) {
	const linije = createInterface({ input: createReadStream(putanja, "utf8"), crlfDelay: Infinity });
	for await (const sirova of linije) {
		const linija = sirova.replace(/\0/g, "").trimEnd();
		if (linija.endsWith(";VAZECI_CENOVNIK")) yield linija;
	}
}
