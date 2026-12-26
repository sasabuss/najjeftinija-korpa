import { uprosti } from "../web/tekst.js";

const MERA = { kg: ["kg", 1], g: ["kg", 0.001], gr: ["kg", 0.001], l: ["l", 1], lit: ["l", 1], dl: ["l", 0.1], cl: ["l", 0.01], ml: ["l", 0.001] };
const broj = (t) => Number(t.replace(",", "."));
const zaokruzi = (x) => Math.round(x * 10000) / 10000;

/** Lidl u naziv dopisuje šifre pakovanja (MK12, SK3), koje kupcu ne znače ništa. */
export const bezSifri = (naziv) => naziv.replace(/[\s/]*\b[MS]K\s?\d+(?:[.,]\d+)?(?=\s|$|[A-Z])/g, " ").replace(/\s+/g, " ").trim();

/** Čita količinu iz naziva: "6x1,5l" je { kol: 9, jed: "l" }. Vraća null ako je nema. */
export function kolicinaIzNaziva(naziv) {
	// "4+2 gratis" nije mera u gramima.
	const t = uprosti(bezSifri(naziv)).replace(/\d\s?\+\s?\d\s?gr[a-z]*(?=\s|$)/g, " ");
	const m = "(kg|gr|g|lit|ml|cl|dl|l)(?![a-z])";
	const n = "(\\d+(?:[.,]\\d+)?)";

	// "10x160 listića" je 10 rolni.
	let r = t.match(/(?<!\d)(\d+)\s?x\s?\d+(?=.*list)/);
	if (r) return { kol: Number(r[1]), jed: "kom" };

	r = t.match(new RegExp(`(?<!\\d)(?<!\\d[.,])(\\d+)\\s?[x*]\\s?${n}\\s?${m}`));
	if (r) return { kol: zaokruzi(Number(r[1]) * broj(r[2]) * MERA[r[3]][1]), jed: MERA[r[3]][0] };

	r = t.match(new RegExp(`(?<!\\d)(?<!\\d[.,])${n}\\s?${m}\\s?\\+\\s?${n}\\s?${m}`));
	if (r && MERA[r[2]][0] === MERA[r[4]][0]) return { kol: zaokruzi(broj(r[1]) * MERA[r[2]][1] + broj(r[3]) * MERA[r[4]][1]), jed: MERA[r[2]][0] };

	const sve = [...t.matchAll(new RegExp(`(?<!\\d)(?<!\\d[.,])${n}\\s?${m}`, "g"))].filter((x) => broj(x[1]) > 0);
	if (sve.length) {
		const z = sve.at(-1);
		return { kol: zaokruzi(broj(z[1]) * MERA[z[2]][1]), jed: MERA[z[2]][0] };
	}

	r = t.match(/(?<!\d)(?<!\d[.,])(\d+)\s?(?:kom|rolni|rolne|rol|caps|kaps|tableta|tabl|tab|pranja|wl)(?![a-z])/) ?? t.match(/(?<![\d.,/])(\d+)\/1(?![\d/])/);
	if (r && Number(r[1]) > 0) return { kol: Number(r[1]), jed: "kom" };
	return null;
}

/**
 * Količina jednog reda cenovnika. "meri" znači da je navedena cena za 1 kg, a roba se meri.
 * "jedinicna" je zvanična cena po kg/l, ili null ako joj se za taj lanac ne može verovati.
 */
export function kolicina({ naziv, jedinica, kategorija, cena, jedinicna, paketi = false }) {
	const j = uprosti(jedinica);
	const okvirno = /(?<![a-z])cca?(?![a-z])|(?<![a-z])ca\.?\s?\d/.test(uprosti(naziv));
	let k = kolicinaIzNaziva(naziv);
	// Kod kesa i pelena "120L" i "7-14KG" opisuju namenu, a ne količinu.
	if (k && k.jed !== "kom" && [19, 20, 23].includes(kategorija) && /\b(kes[ae]|vrec|pelen)/.test(uprosti(naziv))) k = null;

	if (jedinicna) {
		const istaCena = Math.abs(jedinicna - cena) < 0.02;
		if (istaCena && (okvirno || j === "kg") && (!k || k.jed === "kg") && k?.kol !== 1) return { kol: 1, jed: "kg", meri: true };
		const racunska = cena / jedinicna;
		if (k) {
			// "PIVO 0,5L 5+1 GRATIS": naziv kaže 0,5 l, a cena po litru otkriva da je pakovanje od 3 l.
			if (paketi && !istaCena && k.jed !== "kom" && racunska > k.kol * 1.15 && racunska < k.kol * 40) return { kol: zaokruzi(racunska), jed: k.jed };
			return k;
		}
		if (!istaCena && (j === "kg" || j === "l") && racunska > 0.004 && racunska < 50) return { kol: zaokruzi(racunska), jed: j };
		return null;
	}
	const naKomad = kategorija === 3 && /\bkom(ad)?\b/.test(uprosti(naziv));
	if (j === "kg" && !naKomad && [1, 3, 8, 9].includes(kategorija) && (okvirno || !k)) return { kol: 1, jed: "kg", meri: true };
	return k;
}
