import { P } from "./korpa.js";
import { koren, reci } from "./tekst.js";

// Šta još ljudi kucaju za vrstu čiji naziv to ne sadrži.
const DRUGI_NAZIVI = { "mleko-dugotrajno": "trajno", pavlaka: "mileram", maslac: "puter", gauda: "sir kackavalj", trapist: "sir kackavalj", mocarela: "sir mozzarella", "hleb-integralni": "crni razani", so: "kuhinjska", ulje: "zejtin", spagete: "testenina makarone", makarone: "makaroni pasta", "pileci-file": "piletina belo meso", batak: "piletina", "celo-pile": "piletina", mleveno: "faš", "svinjski-vrat": "svinjetina meso", "svinjski-but": "svinjetina meso", virsle: "hrenovke", tunjevina: "tuna", kafa: "turska", "voda-gazirana": "mineralna gazirana", "voda-negazirana": "obicna", "smrznuti-pomfrit": "krompirici", "toalet-papir": "wc", "deterdzent-sudovi": "sredstvo posudje", ovsene: "kasa zobene", pomorandze: "narandze", "sok-narandza": "narandza djus", paradajz: "cervene", majonez: "majoneza" };

export function napraviIndeks(baza) {
	const { opis, proizvodi } = baza;
	const pojmoviVrste = opis.vrste.map((v) => reci(`${v.naziv} ${DRUGI_NAZIVI[v.id] ?? ""}`).map(koren));
	const tekstVrste = pojmoviVrste.map((r) => ` ${r.join(" ")}`);
	const tekst = proizvodi.map((p) => {
		const vrsta = p[P.vrsta] >= 0 ? tekstVrste[p[P.vrsta]] : "";
		return ` ${reci(`${p[P.naziv]} ${p[P.marka]} ${p[P.reci]}`).map(koren).join(" ")}${vrsta}`;
	});
	return { baza, tekst, pojmoviVrste, tekstVrste };
}

const pojmovi = (upit) => reci(upit).map(koren).filter((r) => r.length > 1 || /\d/.test(r));

export function nadjiVrste(indeks, upit) {
	const trazeno = pojmovi(upit).filter((r) => !/\d/.test(r));
	if (!trazeno.length) return [];
	return indeks.tekstVrste
		.map((t, i) => {
			if (!trazeno.every((r) => t.includes(` ${r}`))) return null;
			// "so" treba da nađe so pre soka.
			const celih = trazeno.filter((r) => indeks.pojmoviVrste[i].includes(r)).length;
			return { i, bod: celih * 10 - (indeks.pojmoviVrste[i][0] === trazeno[0] ? 0 : 1) };
		})
		.filter(Boolean)
		.sort((a, b) => b.bod - a.bod || a.i - b.i)
		.map((x) => x.i);
}

/** Pretražuje sve proizvode; svaka ukucana reč mora da postoji kao početak neke reči u nazivu. */
export function nadjiProizvode(indeks, upit) {
	const trazeno = pojmovi(upit);
	if (!trazeno.length) return [];
	const nadjeni = [];
	const { proizvodi } = indeks.baza;
	for (let i = 0; i < proizvodi.length; i++) {
		const t = indeks.tekst[i];
		if (!trazeno.every((r) => t.includes(` ${r}`))) continue;
		const p = proizvodi[i];
		let bod = p[P.cene].length * 2;
		if (p[P.vrsta] >= 0) bod += 12;
		if (t.startsWith(` ${trazeno[0]}`)) bod += 8;
		for (const r of trazeno) if (`${t} `.includes(` ${r} `)) bod += 5;
		nadjeni.push({ p, bod });
	}
	return nadjeni.sort((a, b) => b.bod - a.bod).map((x) => x.p);
}

/** "mleko, hleb" ili spisak u više redova postaje niz stavki. Zarez u "1,5 l" ne deli stavku. */
export function podeliSpisak(tekst) {
	return tekst
		.split(/\n|;|,(?!\d)/)
		.map((s) => s.replace(/^[\s\-•*\d.)]*(?=\p{L})/u, "").trim().slice(0, 60))
		.filter(Boolean)
		.slice(0, 60);
}
