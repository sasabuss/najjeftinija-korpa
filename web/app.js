import { izracunaj, najjeftinijiUVrsti, P, pakovanja, pripremi, vazecaCena } from "./korpa.js";
import { nadjiProizvode, nadjiVrste, napraviIndeks, podeliSpisak } from "./pretraga.js";

const $ = (id) => document.getElementById(id);
const KLJUC = "korpa-v1";
const NAJVISE_STAVKI = 100;
const PO_STRANI = 40;
const BRZE = ["mleko-dugotrajno", "hleb-beli", "jaja", "jogurt", "ulje", "secer", "kafa", "pileci-file", "krompir", "banane"];
const PRIMER = [["mleko-dugotrajno", 2], ["hleb-beli", 2], ["jaja", 1], ["jogurt", 1], ["ulje", 1], ["pileci-file", 1], ["kafa", 1]];

/** Pravi element. Tekst iz cenovnika uvek ide kroz textContent, nikad kao HTML, pa ne može da ubaci kod. */
function el(oznaka, svojstva = {}, ...deca) {
	const e = document.createElement(oznaka);
	for (const [k, v] of Object.entries(svojstva)) {
		if (k === "klik") e.addEventListener("click", v);
		else if (k.startsWith("aria-")) e.setAttribute(k, v);
		else e[k] = v;
	}
	e.append(...deca.filter((d) => d !== null && d !== undefined && d !== false));
	return e;
}

const brojke = new Intl.NumberFormat("sr-Latn-RS", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const kratke = new Intl.NumberFormat("sr-Latn-RS", { maximumFractionDigits: 3 });
const novac = (x) => `${brojke.format(x)} din`;
const dvocifreno = (x) => String(x).padStart(2, "0");
const sada = new Date();
const danas = `${sada.getFullYear()}-${dvocifreno(sada.getMonth() + 1)}-${dvocifreno(sada.getDate())}`;
const lepDatum = (d) => d.split("-").reverse().map(Number).join(". ") + ".";

function mera(kol, jed) {
	if (!kol) return "";
	if (jed === "kg" && kol < 1) return `${kratke.format(kol * 1000)} g`;
	if (jed === "l" && kol < 1) return `${kratke.format(kol * 1000)} ml`;
	return `${kratke.format(kol)} ${jed}`;
}

/** Srpska množina: 1 radnja, 2 radnje, 5 radnji. */
function mnozina(n, jedan, dva, pet) {
	const d = n % 10;
	const s = n % 100;
	if (d === 1 && s !== 11) return `${n} ${jedan}`;
	return d >= 2 && d <= 4 && (s < 12 || s > 14) ? `${n} ${dva}` : `${n} ${pet}`;
}

let baza;
let indeks;
let stanje = { stavke: [], zamene: true, primer: false };
let obrisano = null;
let biram = null; // { id, vrsta, kol, marka, prikazano }

/* ---------- Čuvanje spiska u pregledaču ---------- */

const noviId = () => Math.max(0, ...stanje.stavke.map((s) => s.id)) + 1;

/** Sačuvani podaci mogu biti stari ili pokvareni, pa se svaka stavka proverava. */
function ispravnaStavka(s) {
	if (!s || !Number.isInteger(s.id) || !(s.n > 0 && s.n <= 99)) return false;
	if (s.tip === "proizvod") return baza.poKljucu.has(s.k);
	if (s.tip === "vrsta") return baza.vrstaPoId.has(s.v) && s.kol > 0;
	return s.tip === "tekst" && typeof s.t === "string" && s.t.length <= 60;
}

function ucitajStanje() {
	try {
		const s = JSON.parse(localStorage.getItem(KLJUC));
		if (Array.isArray(s?.stavke)) {
			const stavke = s.stavke.filter(ispravnaStavka).slice(0, NAJVISE_STAVKI);
			return { stavke, zamene: s.zamene !== false, primer: s.primer === true, nestalo: s.stavke.length - stavke.length };
		}
	} catch { /* Privatni režim ili pokvaren zapis: kreće se od primera. */ }
	const stavke = PRIMER.map(([v, n], i) => ({ id: i + 1, tip: "vrsta", v, kol: vrstaPo(v).kol[0], n }));
	return { stavke, zamene: true, primer: true };
}

function sacuvaj() {
	try {
		localStorage.setItem(KLJUC, JSON.stringify({ stavke: stanje.stavke, zamene: stanje.zamene, primer: stanje.primer }));
	} catch { /* Bez čuvanja aplikacija i dalje radi. */ }
}

const vrstaPo = (id) => baza.opis.vrste[baza.vrstaPoId.get(id)];

/* ---------- Izmene spiska ---------- */

function izmeni(promena) {
	promena();
	sacuvaj();
	prikazi();
}

function dodaj(stavka) {
	if (stanje.primer) {
		stanje.stavke = [];
		stanje.primer = false;
	}
	if (stanje.stavke.length >= NAJVISE_STAVKI) return obavesti(`Spisak može da ima najviše ${NAJVISE_STAVKI} stavki.`);
	const ista = stanje.stavke.find((s) => s.tip === stavka.tip && s.tip !== "tekst" && s.k === stavka.k && s.v === stavka.v && s.kol === stavka.kol);
	if (ista) ista.n = Math.min(99, ista.n + stavka.n);
	else stanje.stavke.push({ id: noviId(), ...stavka });
}

function obavesti(tekst, dugme, radnja) {
	$("obavestenje").replaceChildren(tekst, ...(dugme ? [" ", el("button", { type: "button", className: "tiho", klik: radnja }, dugme)] : []));
	$("obavestenje").hidden = !tekst;
}

function ukloni(stavke, poruka) {
	obrisano = structuredClone(stanje.stavke);
	izmeni(() => { stanje.stavke = stanje.stavke.filter((s) => !stavke.includes(s)); stanje.primer = false; });
	obavesti(poruka, "Vrati", () => { izmeni(() => { stanje.stavke = obrisano; }); obavesti(""); });
}

const imaVrstu = (s) => s.tip === "vrsta" || (s.tip === "proizvod" && baza.poKljucu.get(s.k)[P.vrsta] >= 0);
const korak = (s) => (s.tip === "proizvod" && baza.poKljucu.get(s.k)[P.meri] ? 0.5 : 1);

function opisStavke(s) {
	if (s.tip === "tekst") return { ime: s.t, uz: "Dodirni da izabereš proizvod" };
	if (s.tip === "vrsta") {
		const v = vrstaPo(s.v);
		return { ime: `${v.naziv}, ${mera(s.kol, v.jed)}`, uz: "Bilo koji proizvođač" };
	}
	const p = baza.poKljucu.get(s.k);
	return { ime: p[P.naziv], uz: [p[P.marka], p[P.meri] ? "cena za 1 kg" : mera(p[P.kol], p[P.jed])].filter(Boolean).join(", ") };
}

/* ---------- Prikaz ---------- */

/** Rečenica ispod stavke: šta je tačno uračunato u najpovoljnijoj radnji. */
function uracunato(s, najbolja) {
	const x = najbolja?.stavke.find((q) => q.stavka === s);
	if (!x) return null;
	const radnja = najbolja.radnja.naziv;
	if (!x.proizvod) return el("p", { className: "uracunato" }, `${radnja} nema ovu stavku.`);
	if (x.zamena) return el("p", { className: "uracunato drugo" }, el("b", {}, "Ubačen drugi proizvod: "), `${x.proizvod[P.naziv]}, jer ${radnja} nema izabrani.`);
	return s.tip === "vrsta" ? el("p", { className: "uracunato" }, `${radnja}: ${x.proizvod[P.naziv]}`) : null;
}

function prikaziSpisak(najbolja) {
	$("isprazni").hidden = !stanje.stavke.length;
	$("spisak").replaceChildren(...stanje.stavke.map((s) => {
		const { ime, uz } = opisStavke(s);
		const k = korak(s);
		const kom = korak(s) === 0.5 ? `${kratke.format(s.n)} kg` : `${s.n} ×`;
		return el("li", {},
			el("button", { type: "button", className: `ime${s.tip === "tekst" ? " ceka" : ""}`, klik: () => otvoriIzbor(s) }, ime, el("small", {}, uz)),
			el("div", { className: "kolicina" },
				el("button", { type: "button", "aria-label": s.n > k ? `Smanji: ${ime}` : `Ukloni: ${ime}`, klik: () => (s.n > k ? izmeni(() => { s.n -= k; }) : ukloni([s], `Uklonjeno: ${ime}.`)) }, s.n > k ? "−" : "×"),
				el("output", {}, kom),
				el("button", { type: "button", "aria-label": `Povećaj: ${ime}`, disabled: s.n >= 99, klik: () => izmeni(() => { s.n = Math.min(99, s.n + k); }) }, "+")),
			uracunato(s, najbolja),
			imaVrstu(s) && el("button", { type: "button", className: "tiho proizvodjac", "aria-label": `Izaberi proizvođača: ${ime}`, klik: () => otvoriIzbor(s, undefined, true) }, s.tip === "vrsta" ? "Izaberi proizvođača" : "Promeni proizvođača"));
	}));
}

function prikaziEtiketu(r) {
	const e = $("etiketa");
	const ceka = stanje.stavke.filter((s) => s.tip === "tekst").length;
	e.classList.toggle("puna", Boolean(r.najbolja));
	if (!r.najbolja) {
		e.replaceChildren(el("p", { className: "radnja" }, ceka ? "Izaberi proizvode" : "Šta kupuješ?"), el("p", {}, ceka ? "Dodirni stavku na spisku i izaberi tačan proizvod ili „bilo koji“." : "Dodaj namirnice i odmah vidi gde je ceo spisak najjeftiniji."));
		return;
	}
	const { najbolja: n, najskuplja: x } = r;
	const [celi, pare] = brojke.format(n.ukupno).split(",");
	const iste = r.radnje.filter((q) => q !== n && q.ukupno === n.ukupno && q.nema.length === n.nema.length).map((q) => q.radnja.naziv);
	const usteda = r.usteda > 0 ? `Štediš ${novac(r.usteda)} u odnosu na ${x.radnja.naziv}` : r.uporedivo > 1 ? "Cena je ista u svim radnjama koje imaju spisak" : "Nijedna druga radnja nema iste stavke za poređenje";
	const sitno = [
		r.usteda > 0 && r.uporedivo > 2 && `Prosečna ušteda: ${novac(r.prosecnaUsteda)}`,
		iste.length && `Ista cena: ${iste.join(", ")}`,
		n.nema.length && `Nedostaje ${mnozina(n.nema.length, "stavka", "stavke", "stavki")}`,
		n.zamena && `Ubačeno drugo umesto izabranog: ${mnozina(n.zamena, "proizvod", "proizvoda", "proizvoda")}`,
		ceka && `${mnozina(ceka, "stavka čeka", "stavke čekaju", "stavki čeka")} izbor`,
	].filter(Boolean).join(". ");
	e.replaceChildren(
		el("p", { className: "radnja" }, n.radnja.naziv),
		el("p", { className: "cifra" }, celi, el("small", {}, `${pare} din`)),
		el("p", { className: "usteda" }, usteda),
		sitno && el("p", { className: "sitno" }, `${sitno}.`) || "");
}

function prikaziRadnje(r) {
	const otvorene = new Set([...$("radnje").querySelectorAll("details[open]")].map((d) => d.dataset.radnja));
	if (!r.najbolja) return $("radnje").replaceChildren(el("p", {}, "Poređenje se pojavljuje čim izabereš prvi proizvod."));
	const najvise = Math.max(...r.radnje.map((q) => q.ukupno));
	$("radnje").replaceChildren(...r.radnje.map((q) => {
		const opis = [
			q.nema.length ? `Nema ${mnozina(q.nema.length, "stavku", "stavke", "stavki")}` : "Ima ceo spisak",
			q.zamena && `ubačeno drugo: ${mnozina(q.zamena, "proizvod", "proizvoda", "proizvoda")}`,
			q !== r.najbolja && q.nema.length === r.najbolja.nema.length && q.ukupno > r.najbolja.ukupno && `skuplje za ${novac(q.ukupno - r.najbolja.ukupno)}`,
		].filter(Boolean).join(", ");
		const stub = el("i");
		stub.style.width = `${najvise ? (q.ukupno / najvise) * 100 : 0}%`;
		const d = el("details", { className: q === r.najbolja ? "prva" : "", open: otvorene.has(q.radnja.id) },
			el("summary", {}, el("span", { className: "naziv" }, q.radnja.naziv), el("span", { className: "iznos" }, novac(q.ukupno)), el("span", { className: "stub" }, stub), el("span", { className: "opis" }, opis), el("span", { className: "vise" }, "Stavke")),
			el("ul", { className: "stavke" }, ...q.stavke.map((x) => {
				const trazeno = opisStavke(x.stavka).ime;
				if (!x.proizvod) return el("li", {}, el("span", {}, trazeno), el("b", {}, "nema"));
				const naziv = x.proizvod[P.naziv];
				const oznake = [x.zamena && "ubačen drugi proizvod", x.snizeno && "sniženo"].filter(Boolean);
				return el("li", {},
					el("span", {}, `${naziv} `, ...oznake.flatMap((o) => [el("span", { className: "oznaka" }, o), " "]), naziv !== trazeno && el("small", {}, x.zamena ? `Umesto: ${trazeno}, jer ga ${q.radnja.naziv} nema` : trazeno)),
					el("b", {}, novac(x.iznos)));
			})));
		d.dataset.radnja = q.radnja.id;
		return d;
	}));
}

function prikazi() {
	const r = izracunaj(baza, stanje.stavke, { danas, zamene: stanje.zamene });
	prikaziSpisak(r.najbolja);
	prikaziEtiketu(r);
	prikaziRadnje(r);
}

/* ---------- Izbor proizvoda ---------- */

/** Kada se menja izabrani proizvod, ponuda kreće od njegove veličine, a ne od podrazumevane. */
function najblizaKolicina(v, s) {
	const kol = s.k ? baza.poKljucu.get(s.k)[P.kol] : v.kol[0];
	return v.kol.reduce((a, b) => (Math.abs(b - kol) < Math.abs(a - kol) ? b : a));
}

function otvoriIzbor(stavka, upit, naProizvodjaca = false) {
	const s = stavka ?? {};
	const vrsta = s.tip === "vrsta" ? baza.vrstaPoId.get(s.v) : s.tip === "proizvod" ? baza.poKljucu.get(s.k)[P.vrsta] : -1;
	const tekst = upit ?? s.t ?? (vrsta >= 0 ? baza.opis.vrste[vrsta].naziv : s.k ? baza.poKljucu.get(s.k)[P.naziv] : "");
	biram = { id: s.id ?? null, vrsta, kol: s.kol ?? (vrsta >= 0 ? najblizaKolicina(baza.opis.vrste[vrsta], s) : 0), marka: "", prikazano: PO_STRANI };
	$("trazi").value = tekst;
	prikaziPonudu();
	if (!$("izbor").open) $("izbor").showModal();
	$("ponuda").scrollTop = 0;
	if (naProizvodjaca) $("proizvodjaci")?.scrollIntoView();
}

function izaberi(nova) {
	const postojeca = stanje.stavke.find((s) => s.id === biram.id);
	izmeni(() => {
		if (postojeca) {
			const n = nova.tip === postojeca.tip ? postojeca.n : Math.max(1, Math.round(postojeca.n));
			stanje.stavke[stanje.stavke.indexOf(postojeca)] = { id: postojeca.id, n, ...nova };
			stanje.primer = false;
		} else dodaj({ ...nova, n: 1 });
	});
	obavesti("");
	const sledeca = stanje.stavke.find((s) => s.tip === "tekst");
	// Kod nalepljenog spiska izbor odmah prelazi na sledeću stavku.
	if (sledeca) otvoriIzbor(sledeca);
	else $("izbor").close();
}

const najnizaCena = (p) => p[P.cene].map((c) => ({ ...vazecaCena(c, danas), radnja: baza.opis.radnje[c[0]].naziv })).reduce((a, b) => (b.iznos < a.iznos ? b : a));

function dugmeProizvoda(p) {
	const c = najnizaCena(p);
	const uz = [p[P.marka], p[P.meri] ? "cena za 1 kg" : mera(p[P.kol], p[P.jed]), p[P.cene].length > 1 ? `${mnozina(p[P.cene].length, "radnja", "radnje", "radnji")}, najniže: ${c.radnja}` : `samo ${c.radnja}`].filter(Boolean).join(" · ");
	return el("button", { type: "button", className: "proizvod", klik: () => izaberi({ tip: "proizvod", k: p[P.kljuc] }) },
		el("span", {}, el("b", {}, p[P.naziv]), " ", c.snizeno && el("span", { className: "oznaka" }, "sniženo"), el("small", {}, uz)),
		el("span", { className: "iznos" }, novac(c.iznos)));
}

const cip = (tekst, pritisnut, klik) => el("button", { type: "button", className: "cip", "aria-pressed": String(pritisnut), klik }, tekst);

function postavi(promene) {
	Object.assign(biram, { prikazano: PO_STRANI }, promene);
	prikaziPonudu();
}

function prikaziPonudu() {
	const upit = $("trazi").value;
	const delovi = [];
	let proizvodi;

	if (biram.vrsta >= 0) {
		const v = baza.opis.vrste[biram.vrsta];
		const odgovara = (p) => (v.naMeru ? pakovanja(p, v, biram.kol) > 0 : Math.abs(p[P.kol] / biram.kol - 1) <= v.tol + 1e-9);
		const cene = baza.opis.radnje.map((_, i) => najjeftinijiUVrsti(baza, biram.vrsta, biram.kol, i, danas)).filter(Boolean);
		delovi.push(el("div", { className: "cipovi" }, cip("Nazad na pretragu", false, () => { $("trazi").value = $("trazi").value || v.naziv; postavi({ vrsta: -1, marka: "" }); })));
		delovi.push(el("h3", {}, "Količina"), el("div", { className: "cipovi" }, ...v.kol.map((k) => cip(mera(k, v.jed), k === biram.kol, () => postavi({ kol: k, marka: "" })))));
		if (cene.length) {
			const od = Math.min(...cene.map((x) => x.cena.iznos * x.n));
			delovi.push(el("button", { type: "button", className: "bilo-koje", klik: () => izaberi({ tip: "vrsta", v: v.id, kol: biram.kol }) },
				`Bilo koji proizvođač: ${v.naziv}, ${mera(biram.kol, v.jed)}`, el("small", {}, `U svakoj radnji računa se najpovoljnije. Od ${novac(od)}.`)));
		}
		proizvodi = baza.poVrsti[biram.vrsta].filter(odgovara).sort((a, b) => najnizaCena(a).iznos / a[P.kol] - najnizaCena(b).iznos / b[P.kol]);
	} else {
		const vrste = nadjiVrste(indeks, upit).slice(0, 8);
		if (vrste.length) delovi.push(el("h3", {}, "Šta tačno tražiš?"), el("div", { className: "cipovi" }, ...vrste.map((i) => cip(baza.opis.vrste[i].naziv, false, () => postavi({ vrsta: i, kol: baza.opis.vrste[i].kol[0], marka: "" })))));
		proizvodi = nadjiProizvode(indeks, upit);
	}

	// Marke se broje među najboljim pogocima, da "mleko" ne ponudi prvo mleko za sunčanje.
	const brojMarki = new Map();
	for (const p of proizvodi.slice(0, 100)) if (p[P.marka]) brojMarki.set(p[P.marka], (brojMarki.get(p[P.marka]) ?? 0) + 1);
	const marke = [...brojMarki].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([m]) => m);
	if (marke.length > 1) delovi.push(el("h3", { id: "proizvodjaci" }, "Izaberi proizvođača"), el("div", { className: "cipovi" }, ...marke.map((m) => cip(m, m === biram.marka, () => postavi({ marka: m === biram.marka ? "" : m })))));
	if (biram.marka) proizvodi = proizvodi.filter((p) => p[P.marka] === biram.marka);

	if (proizvodi.length) {
		delovi.push(el("h3", {}, mnozina(proizvodi.length, "proizvod", "proizvoda", "proizvoda")), ...proizvodi.slice(0, biram.prikazano).map(dugmeProizvoda));
		if (proizvodi.length > biram.prikazano) delovi.push(el("button", { type: "button", className: "tiho", klik: () => { biram.prikazano += PO_STRANI; prikaziPonudu(); } }, "Prikaži još"));
	} else if (upit.trim()) delovi.push(el("p", { className: "napomena" }, "Nema takvog proizvoda u cenovnicima. Probaj kraću ili drugu reč."));
	else delovi.push(el("p", { className: "napomena" }, "Ukucaj šta tražiš, na primer mleko ili Moja Kravica."));
	$("ponuda").replaceChildren(...delovi);
}

/* ---------- Učitavanje ---------- */

async function preuzmi(putanja, napredak) {
	const odgovor = await fetch(putanja);
	if (!odgovor.ok) throw new Error(`${putanja}: ${odgovor.status}`);
	if (!odgovor.body) return odgovor.json();
	const delovi = [];
	let stiglo = 0;
	for (const citac = odgovor.body.getReader(); ;) {
		const { done, value } = await citac.read();
		if (done) break;
		delovi.push(value);
		napredak?.(stiglo += value.length);
	}
	return JSON.parse(await new Blob(delovi).text());
}

function povezi() {
	$("polje").disabled = $("dodaj").disabled = false;
	$("zamene").checked = stanje.zamene;
	$("zamene").addEventListener("change", (d) => izmeni(() => { stanje.zamene = d.target.checked; }));
	$("isprazni").addEventListener("click", () => ukloni([...stanje.stavke], "Spisak je ispražnjen."));
	$("zatvori").addEventListener("click", () => $("izbor").close());
	$("izbor").addEventListener("click", (d) => { if (d.target === $("izbor")) $("izbor").close(); });

	let cekanje;
	$("trazi").addEventListener("input", () => {
		clearTimeout(cekanje);
		cekanje = setTimeout(() => { postavi({ vrsta: -1, marka: "" }); $("ponuda").scrollTop = 0; }, 120);
	});

	const polje = $("polje");
	const visina = () => { polje.style.height = "auto"; polje.style.height = `${Math.min(polje.scrollHeight + 4, 220)}px`; };
	polje.addEventListener("input", visina);
	polje.addEventListener("keydown", (d) => {
		if (d.key === "Enter" && !d.shiftKey && !d.isComposing) { d.preventDefault(); $("unos").requestSubmit(); }
	});
	$("unos").addEventListener("submit", (d) => {
		d.preventDefault();
		const stavke = podeliSpisak(polje.value);
		if (!stavke.length) return polje.focus();
		polje.value = "";
		visina();
		if (stavke.length === 1) return otvoriIzbor(null, stavke[0]);
		izmeni(() => { for (const t of stavke) dodaj({ tip: "tekst", t, n: 1 }); });
		const prva = stanje.stavke.find((s) => s.tip === "tekst");
		if (prva) otvoriIzbor(prva);
	});
	$("brzo").replaceChildren(...BRZE.map((id) => {
		const v = vrstaPo(id);
		return el("button", { type: "button", className: "cip", klik: () => { izmeni(() => dodaj({ tip: "vrsta", v: id, kol: v.kol[0], n: 1 })); obavesti(`Dodato: ${v.naziv}, ${mera(v.kol[0], v.jed)}.`); } }, `+ ${v.naziv.split(",")[0]}`);
	}));
}

async function kreni() {
	try {
		const [[opis], proizvodi] = await Promise.all([
			preuzmi("podaci/opis.json"),
			preuzmi("podaci/proizvodi.json", (b) => { $("stanje").textContent = `Učitavam cene… ${kratke.format(Math.round(b / 1e5) / 10)} MB`; }),
		]);
		baza = pripremi(opis, proizvodi);
		indeks = napraviIndeks(baza);
	} catch (greska) {
		console.error(greska);
		$("napredak").hidden = true;
		$("stanje").replaceChildren("Cene nisu učitane. Proveri internet vezu. ", el("button", { type: "button", className: "glavno", klik: () => location.reload() }, "Pokušaj ponovo"));
		return;
	}
	stanje = ucitajStanje();
	povezi();
	prikazi();
	if (stanje.primer) obavesti("Ovo je primer spiska. Čim dodaš svoju namirnicu, primer nestaje.");
	else if (stanje.nestalo > 0) obavesti(`${mnozina(stanje.nestalo, "proizvoda", "proizvoda", "proizvoda")} sa spiska više nema u cenovnicima, pa su uklonjeni.`);
	const starost = Math.round((Date.parse(danas) - Date.parse(baza.opis.dan)) / 864e5);
	$("izvor").textContent = `Cenovnici od ${lepDatum(baza.opis.dan)} ${starost > 3 ? "Podaci su stariji od tri dana, pa cene možda više ne važe. " : ""}${new Intl.NumberFormat("sr-Latn-RS").format(baza.proizvodi.length)} proizvoda.`;
}
kreni();
