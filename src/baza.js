import { koren, reci, uprosti } from "../web/tekst.js";
import { kljucProizvoda } from "./barkod.js";
import { procitajRed, vazeciRedovi } from "./citac.js";
import { bezSifri, kolicina } from "./kolicina.js";
import { RADNJE } from "./izvori.js";
import { nadjiVrstu, VRSTE } from "./vrste.js";

const SKRACENICE = new Set(["ND", "UHT", "EV", "UMK", "XXL", "XL", "TM", "TB", "PET", "WC", "SPF", "BBQ", "DR", "IPA"]);

/** "MLEKO UHT 2,8%MM 1L" u "Mleko UHT 2,8%mm 1l"; nazivi koji nisu velikim slovima ostaju isti. */
export function lepNaziv(naziv) {
	const t = bezSifri(naziv).replace(/\b(\d+(?:[.,]\d+)?\s?(?:kg|g|l|ml)) \1(?=\s|$)/gi, "$1");
	if (t !== t.toUpperCase()) return t.charAt(0).toUpperCase() + t.slice(1);
	const mala = t.split(" ").map((r) => (SKRACENICE.has(r) ? r : r.toLowerCase())).join(" ");
	return mala.charAt(0).toUpperCase() + mala.slice(1);
}

const lepaMarka = (m) => {
	const t = m.trim();
	if (!t || /nije definisana|^brend$|^ostalo|^razno|^n\/?a$|^povr|^voce$|^-+$/.test(uprosti(t))) return "";
	return t === t.toUpperCase() && t.length > 3 ? t.toLowerCase().replace(/(^|[\s&'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : t;
};

/** Vraća velika slova marki: "Mleko 1l k plus" u "Mleko 1l K Plus". */
const saMarkom = (naziv, marka) => {
	const i = naziv.toLowerCase().indexOf(marka.toLowerCase());
	return i < 0 ? naziv : naziv.slice(0, i) + marka + naziv.slice(i + marka.length);
};

// Skraćenice iz cenovnika koje kupac nikada ne bi ukucao.
const PUNE_RECI = { tp: "toalet papir", zp: "pasta za zube", det: "deterdzent", deter: "deterdzent", tec: "tecni", cok: "cokolada", coko: "cokolada", kob: "kobasica", sam: "sampon", omek: "omeksivac", bkb: "batak karabatak", kaps: "kapsule", kps: "kapsule", testen: "testenina", marg: "margarin", hr: "hrana", posudje: "sudovi", sud: "sudovi", hrenovka: "virsla", mozzarella: "mocarela", ketchup: "kecap", penne: "makarone", fusilli: "makarone" };

/** Pravi bazu iz cenovnika. Baca grešku ako je neki cenovnik nepotpun, da loši podaci ne stignu do kupca. */
export async function napraviBazu(izvori, putanja) {
	const proizvodi = new Map();
	const kategorije = new Map();
	const izvestaj = [];
	let dan = "";

	for (const izvor of izvori) {
		let redova = 0;
		let neispravnih = 0;
		let danIzvora = "";
		for await (const linija of vazeciRedovi(putanja(izvor))) {
			const r = procitajRed(linija);
			if (!r) { neispravnih++; continue; }
			const radnja = izvor.formati[r.format];
			if (!radnja) continue;
			redova++;
			if (r.dan > danIzvora) danIzvora = r.dan;
			const naziv = lepNaziv(r.naziv);
			const kol = kolicina({ ...r, jedinicna: izvor.jedinicnaCenaNeispravna ? null : r.jedinicna, paketi: izvor.paketi });
			if (!kategorije.has(r.kategorija)) kategorije.set(r.kategorija, r.nazivKategorije);

			const kljuc = kljucProizvoda(r.barkod, izvor.id);
			let p = proizvodi.get(kljuc);
			if (!p) proizvodi.set(kljuc, (p = { kljuc, naziv, marka: lepaMarka(r.marka), kat: r.kategorija, kol, nazivi: new Set(), cene: {} }));
			p.nazivi.add(`${naziv} ${r.marka}`);
			p.marka ||= lepaMarka(r.marka);
			p.kol ??= kol;
			const stara = p.cene[radnja];
			const nova = { redovna: r.cena, snizena: r.snizena, kraj: r.kraj };
			// Lidl isti barkod ponekad navodi dvaput; važi niža cena.
			if (!stara || (nova.snizena ?? nova.redovna) < (stara.snizena ?? stara.redovna)) p.cene[radnja] = nova;
		}
		if (redova < izvor.najmanjeRedova) throw new Error(`${izvor.id}: samo ${redova} važećih cena, očekivano bar ${izvor.najmanjeRedova}`);
		if (neispravnih > redova * 0.02) throw new Error(`${izvor.id}: ${neispravnih} neispravnih redova`);
		izvestaj.push({ izvor: izvor.id, redova, neispravnih, dan: danIzvora });
		if (danIzvora > dan) dan = danIzvora;
	}

	const lista = [...proizvodi.values()].sort((a, b) => a.kat - b.kat || a.naziv.localeCompare(b.naziv, "sr"));
	for (const p of lista) {
		p.vrsta = nadjiVrstu([...p.nazivi].map(uprosti), p.kat, p.kol);
		if (p.marka) p.naziv = saMarkom(p.naziv, p.marka);
	}
	return { dan, izvestaj, kategorije, lista };
}

/**
 * Sažet oblik za pregledač. Jedan proizvod je niz:
 * [ključ, naziv, marka, kategorija, količina, jedinica, meri se, vrsta, dodatne reči, [[radnja, redovna, snižena, kraj sniženja], ...]]
 */
export function zaPregledac({ dan, izvestaj, kategorije, lista }) {
	const redovi = lista.map((p) => {
		const imena = new Set(reci(`${p.naziv} ${p.marka}`).map(koren));
		const dodatne = [...new Set([...p.nazivi].flatMap(reci).flatMap((r) => (PUNE_RECI[r] ? [r, ...PUNE_RECI[r].split(" ")] : [r])))].filter((r) => r.length > 1 && !imena.has(koren(r)));
		const cene = RADNJE.flatMap(({ id }, i) => {
			const c = p.cene[id];
			return c ? [c.snizena ? [i, c.redovna, c.snizena, c.kraj ?? ""] : [i, c.redovna]] : [];
		});
		return [p.kljuc, p.naziv, p.marka, p.kat, p.kol?.kol ?? 0, p.kol?.jed ?? "", p.kol?.meri ? 1 : 0, p.vrsta, dodatne.join(" "), cene];
	});
	const opis = {
		verzija: 1,
		dan,
		izvori: izvestaj.map(({ izvor, dan: d }) => ({ izvor, dan: d })),
		radnje: RADNJE,
		kategorije: Object.fromEntries([...kategorije].sort((a, b) => a[0] - b[0])),
		vrste: VRSTE.map(({ id, naziv, kat, jed, kol, tol, naMeru }) => ({ id, naziv, kat: kat[0], jed, kol, tol, ...(naMeru && { naMeru }) })),
	};
	return { opis, redovi };
}
