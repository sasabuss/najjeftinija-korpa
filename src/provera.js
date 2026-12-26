import { P } from "../web/korpa.js";

const NAJVISE_DANA = 5;
const NAJVECI_PAD = 0.4;
const NAJVECI_SKOK = 1.35;

/**
 * Poredi novu bazu sa onom koja je na sajtu i vraća spisak problema.
 * Hvata cenovnik koji je zastareo, prepolovljen ili ima cene u pogrešnoj jedinici.
 */
export function nadjiProbleme({ opis, proizvodi }, stara, danas) {
	const problemi = [];
	for (const { izvor, dan } of opis.izvori) {
		const starost = (Date.parse(danas) - Date.parse(dan)) / 864e5;
		if (!(starost <= NAJVISE_DANA)) problemi.push(`${izvor}: cenovnik je od ${dan}`);
	}
	if (!stara) return problemi;

	const staraCena = new Map();
	const staraKolicina = {};
	for (const p of stara.proizvodi) for (const c of p[P.cene]) {
		const id = stara.opis.radnje[c[0]].id;
		staraCena.set(`${id}|${p[P.kljuc]}`, c[1]);
		staraKolicina[id] = (staraKolicina[id] ?? 0) + 1;
	}
	opis.radnje.forEach(({ id, naziv }, i) => {
		const pre = staraKolicina[id];
		if (!pre) return;
		const cene = proizvodi.flatMap((p) => p[P.cene].filter((c) => c[0] === i).map((c) => [p[P.kljuc], c[1]]));
		if (cene.length < pre * (1 - NAJVECI_PAD)) problemi.push(`${naziv}: ${cene.length} proizvoda umesto ${pre}`);
		const odnosi = cene.map(([k, c]) => c / staraCena.get(`${id}|${k}`)).filter(Number.isFinite).sort((a, b) => a - b);
		const srednji = odnosi[Math.floor(odnosi.length / 2)];
		if (srednji > NAJVECI_SKOK || srednji < 1 / NAJVECI_SKOK) problemi.push(`${naziv}: cene su se odjednom promenile ${srednji.toFixed(2)} puta`);
	});
	return problemi;
}
