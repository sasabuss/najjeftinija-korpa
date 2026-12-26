// Računanje korpe. Bez pristupa stranici, da bi moglo da se testira samo za sebe.

// Raspored polja u jednom proizvodu iz podaci/proizvodi.json.
export const P = { kljuc: 0, naziv: 1, marka: 2, kat: 3, kol: 4, jed: 5, meri: 6, vrsta: 7, reci: 8, cene: 9 };

const PARA = (x) => Math.round(x * 100) / 100;

/** Cena koja važi na dan "danas"; sniženje kome je istekao rok se ne računa. */
export function vazecaCena(c, danas) {
	return c.length > 2 && (!c[3] || danas <= c[3]) ? { iznos: c[2], snizeno: true, redovna: c[1] } : { iznos: c[1], snizeno: false, redovna: c[1] };
}

export function pripremi(opis, proizvodi) {
	const poKljucu = new Map(proizvodi.map((p) => [p[P.kljuc], p]));
	const poVrsti = opis.vrste.map(() => []);
	for (const p of proizvodi) if (p[P.vrsta] >= 0) poVrsti[p[P.vrsta]].push(p);
	const vrstaPoId = new Map(opis.vrste.map((v, i) => [v.id, i]));
	return { opis, proizvodi, poKljucu, poVrsti, vrstaPoId };
}

/**
 * Koliko pakovanja proizvoda daje traženu količinu. Vraća 0 ako se ne uklapa.
 * Roba na merenje daje tačnu količinu (1,5 kg), a pakovanja od 500 g dva komada za 1 kg.
 */
export function pakovanja(p, vrsta, kol, tol = vrsta.tol) {
	const velicina = p[P.kol];
	if (!velicina) return 0;
	if (!vrsta.naMeru) return Math.abs(velicina / kol - 1) <= tol + 1e-9 ? 1 : 0;
	if (p[P.meri]) return kol;
	const n = Math.round(kol / velicina);
	return n >= 1 && Math.abs((n * velicina) / kol - 1) <= tol + 1e-9 ? n : 0;
}

/** Najpovoljniji proizvod jedne vrste u radnji: bira se po ceni za kilogram, litar ili komad. */
export function najjeftinijiUVrsti(baza, redniBroj, kol, radnja, danas, tol) {
	const vrsta = baza.opis.vrste[redniBroj];
	let najbolji = null;
	for (const p of baza.poVrsti[redniBroj]) {
		const c = p[P.cene].find((x) => x[0] === radnja);
		if (!c) continue;
		const n = pakovanja(p, vrsta, kol, tol);
		if (!n) continue;
		const cena = vazecaCena(c, danas);
		const poMeri = cena.iznos / p[P.kol];
		if (!najbolji || poMeri < najbolji.poMeri) najbolji = { p, n, cena, poMeri };
	}
	return najbolji;
}

function resi(baza, stavka, radnja, danas, zamene) {
	if (stavka.tip === "vrsta") {
		const v = baza.vrstaPoId.get(stavka.v);
		if (v === undefined) return null;
		const x = najjeftinijiUVrsti(baza, v, stavka.kol, radnja, danas);
		return x && { proizvod: x.p, iznos: PARA(x.cena.iznos * x.n * stavka.n), snizeno: x.cena.snizeno, zamena: false };
	}
	const p = baza.poKljucu.get(stavka.k);
	if (!p) return null;
	const c = p[P.cene].find((x) => x[0] === radnja);
	if (c) {
		const cena = vazecaCena(c, danas);
		return { proizvod: p, iznos: PARA(cena.iznos * stavka.n), snizeno: cena.snizeno, zamena: false };
	}
	if (!zamene || p[P.vrsta] < 0 || !p[P.kol]) return null;
	const x = najjeftinijiUVrsti(baza, p[P.vrsta], p[P.kol], radnja, danas, Math.max(baza.opis.vrste[p[P.vrsta]].tol, 0.1));
	return x && { proizvod: x.p, iznos: PARA(x.cena.iznos * x.n * stavka.n), snizeno: x.cena.snizeno, zamena: true };
}

/**
 * Računa ceo spisak u svakoj radnji i ređa radnje.
 * Radnja koja nema sve nikada ne može da bude ispred one koja ima više sa spiska,
 * a ušteda se računa samo prema radnjama kojima nedostaju iste stavke.
 */
export function izracunaj(baza, stavke, { danas, zamene = true } = {}) {
	const birane = stavke.filter((s) => s.tip !== "tekst");
	const radnje = baza.opis.radnje.map((r, i) => {
		const nadjeno = birane.map((s) => ({ stavka: s, ...resi(baza, s, i, danas, zamene) }));
		return {
			radnja: r,
			stavke: nadjeno,
			nema: nadjeno.filter((x) => !x.proizvod).map((x) => x.stavka.id),
			zamena: nadjeno.filter((x) => x.zamena).length,
			ukupno: PARA(nadjeno.reduce((z, x) => z + (x.iznos ?? 0), 0)),
		};
	});
	radnje.sort((a, b) => a.nema.length - b.nema.length || a.ukupno - b.ukupno || a.zamena - b.zamena);

	const prva = radnje[0];
	if (!birane.length || prva.nema.length === birane.length) return { radnje, najbolja: null, usteda: 0, prosecnaUsteda: 0, uporedivo: 0 };
	const isto = String(prva.nema);
	const uporedive = radnje.filter((r) => String(r.nema) === isto);
	const najskuplja = Math.max(...uporedive.map((r) => r.ukupno));
	const prosek = uporedive.reduce((z, r) => z + r.ukupno, 0) / uporedive.length;
	return {
		radnje,
		najbolja: prva,
		najskuplja: uporedive.find((r) => r.ukupno === najskuplja),
		usteda: PARA(najskuplja - prva.ukupno),
		prosecnaUsteda: PARA(prosek - prva.ukupno),
		uporedivo: uporedive.length,
	};
}
