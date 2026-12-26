import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { parse } from "csv-parse/sync";

const COLUMN_COUNT = 15;
const toNumber = (t) => {
	const x = Number(String(t).trim().replace(",", "."));
	return t !== "" && Number.isFinite(x) ? x : null;
};

/** Turns "26-12-2026" into "2026-12-26" so dates compare as text. */
export function parseDate(t) {
	const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(String(t).trim());
	return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

export function parseRow(line) {
	let k;
	try {
		[k] = parse(line, { delimiter: ";", relax_quotes: true, relax_column_count: true });
	} catch {
		// Unbalanced quote in a name; semicolons never appear in names.
		k = line.split(";");
	}
	if (k?.length !== COLUMN_COUNT) return null;
	const price = toNumber(k[8]);
	const date = parseDate(k[7]);
	// A price of 1 dinar is a placeholder, not an offer.
	if (!(price > 1) || !date || !k[2].trim()) return null;

	let sale = toNumber(k[10]);
	const saleStart = parseDate(k[11]);
	const saleEnd = parseDate(k[12]);
	// A sale counts only if it is really lower and its period covers the price list date.
	if (!(sale > 0 && sale < price) || (saleStart && saleStart > date) || (saleEnd && saleEnd < date)) sale = null;

	return {
		category: Number(k[0]),
		categoryName: k[1].trim(),
		name: k[2].replace(/\s+/g, " ").trim(),
		brand: k[3].trim(),
		barcode: k[4].trim(),
		rawUnit: k[5].trim(),
		format: k[6].trim(),
		date,
		price,
		unitPrice: toNumber(k[9]),
		sale,
		saleEnd: sale ? saleEnd : null,
	};
}

/** Reads line by line, so even a 50 MB file uses little memory. */
export async function* currentRows(filePath) {
	const lines = createInterface({ input: createReadStream(filePath, "utf8"), crlfDelay: Infinity });
	for await (const raw of lines) {
		const line = raw.replace(/\0/g, "").trimEnd();
		if (line.endsWith(";VAZECI_CENOVNIK")) yield line;
	}
}
