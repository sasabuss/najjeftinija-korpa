import { simplify } from "../web/text.js";

/** Verifies the check digit of EAN-8, UPC and EAN-13 codes. */
export function isValidEan(b) {
	if (!/^\d+$/.test(b)) return false;
	const c = b.replace(/^0+/, "");
	if (![8, 12, 13].includes(c.length)) return false;
	const digits = [...c].reverse().map(Number);
	const sum = digits.slice(1).reduce((z, x, i) => z + x * (i % 2 ? 1 : 3), 0);
	return (10 - (sum % 10)) % 10 === digits[0];
}

/**
 * The same key in two chains means the same product.
 * Codes starting with 2 and invalid codes are assigned by each chain, so they are scoped to the chain.
 * Lidl gives all loose fruit and vegetables the code 0000000000000, so those are told apart by name.
 */
export function productKey(barcode, chain, name) {
	const c = barcode.replace(/^0+/, "");
	if (!c) return `${chain}:${simplify(name)}`;
	return isValidEan(barcode) && !c.startsWith("2") ? c : `${chain}:${c}`;
}
