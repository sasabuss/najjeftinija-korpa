/** Proverava kontrolnu cifru za EAN-8, UPC i EAN-13. */
export function ispravanEan(b) {
	if (!/^\d+$/.test(b)) return false;
	const c = b.replace(/^0+/, "");
	if (![8, 12, 13].includes(c.length)) return false;
	const cifre = [...c].reverse().map(Number);
	const zbir = cifre.slice(1).reduce((z, x, i) => z + x * (i % 2 ? 1 : 3), 0);
	return (10 - (zbir % 10)) % 10 === cifre[0];
}

/**
 * Isti ključ u dva lanca znači isti proizvod.
 * Šifre koje počinju sa 2 i neispravne šifre svaki lanac dodeljuje sam, pa ih vezujemo za lanac.
 */
export function kljucProizvoda(barkod, lanac) {
	const c = barkod.replace(/^0+/, "");
	return ispravanEan(barkod) && !c.startsWith("2") ? c : `${lanac}:${c}`;
}
