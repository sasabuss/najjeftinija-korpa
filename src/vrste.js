// Vrste namirnica: omogućavaju izbor "bilo koje sveže mleko 1 l" i poštenu zamenu
// kada radnja nema traženu marku. Prvo pravilo koje odgovara nazivu dobija proizvod.
//   kat  – dozvoljene zvanične kategorije
//   da   – šta naziv mora da sadrži (bez kvačica)
//   ne   – šta ne sme da sadrži
//   kol  – ponuđene količine u osnovnoj jedinici (kg, l, kom); prva je podrazumevana
//   tol  – dozvoljeno odstupanje količine, npr. 0.1 znači 10%
const DIJETA = "bez laktoz|bez lak|b/?l\\b|protein|kozj|ovcij|organ|bio\\b|bezglut|bez glut|b glut|sojin|ovsen|badem|kokos";

export const VRSTE = [
	// Mleko, mlečni proizvodi i jaja
	{ id: "mleko-sveze", naziv: "Sveže mleko", kat: [1], da: /\bmlek.*(svez|past)|(svez|past).*\bmlek/, ne: `kisel|cok|coko|kafu|prah|kondenz|zgusn|${DIJETA}`, jed: "l", kol: [1, 1.5], tol: 0.1 },
	{ id: "mleko-dugotrajno", naziv: "Dugotrajno mleko", kat: [1], da: /\bmlek.*(uht|ster|dugot)|(uht|ster|dugot).*\bmlek/, ne: `kisel|cok|coko|kafu|prah|kondenz|zgusn|vit|d3|${DIJETA}`, jed: "l", kol: [1, 1.5, 0.5], tol: 0.1 },
	{ id: "mleko-coko", naziv: "Čokoladno mleko", kat: [1], da: /\bmlek.*cok|cok.*\bmlek/, ne: "protein|puding", jed: "l", kol: [1, 0.25, 0.5], tol: 0.1 },
	{ id: "kiselo-mleko", naziv: "Kiselo mleko", kat: [1], da: /kiselo mlek/, ne: DIJETA, jed: "kg", kol: [0.4, 0.18, 0.7], tol: 0.1 },
	{ id: "grcki-jogurt", naziv: "Grčki jogurt, običan", kat: [1], da: /grck.*jogurt|jogurt.*grck/, ne: `voc|jagod|malin|borov|kajsij|breskv|med\\b|vanil|visnj|sumsk|s\\.v|malag|tzatz|stracc|lim|mang|ananas|cok|smokv|orah|musli|banan|kruska|jabuk|${DIJETA}`, jed: "kg", kol: [0.4, 0.15, 1], tol: 0.1 },
	{ id: "jogurt", naziv: "Jogurt, tečni", kat: [1], da: /\bjogurt/, ne: `grck|voc|v\\.jog|jagod|malin|borov|kajsij|breskv|vanil|visnj|sumsk|malag|bobb|skyr|cok|mang|aloe|zitar|musli|lim|kruska|jabuk|banan|napit|tzatz|balans|activia|ananas|smokv|stracc|${DIJETA}`, jed: "kg", kol: [1, 1.5, 0.5, 0.18], tol: 0.1 },
	{ id: "pavlaka", naziv: "Kisela pavlaka", kat: [1], da: /pavlak/, ne: `kuv|slatk|kafu|puding|namaz|slag|${DIJETA}`, jed: "kg", kol: [0.4, 0.7, 0.18], tol: 0.12 },
	{ id: "pavlaka-kuvanje", naziv: "Pavlaka za kuvanje", kat: [1], da: /pavlak.*kuv|krem.*kuv/, ne: `biljn|${DIJETA}`, jed: "l", kol: [0.5, 0.2, 0.25], tol: 0.1 },
	{ id: "maslac", naziv: "Maslac", kat: [1], da: /\bmaslac/, ne: `margarin|namaz|60 ?%|cetvrt|krem|slani|kikirik|${DIJETA}`, neOsim: /neslani/, jed: "kg", kol: [0.25, 0.2, 0.125], tol: 0.25 },
	{ id: "margarin", naziv: "Margarin", kat: [1, 15], da: /margarin|dobro jutro/, ne: "kocka|pecenj|kolac", jed: "kg", kol: [0.5, 0.25], tol: 0.12 },
	{ id: "kajmak", naziv: "Kajmak", kat: [1], da: /\bkajmak/, ne: "krem|namaz|ala|topljen", jed: "kg", kol: [0.25, 0.5], tol: 0.25 },
	{ id: "gauda", naziv: "Gauda", kat: [1], da: /\bgaud/, ne: `ribana|rendan|dimljen|kozj|${DIJETA}`, jed: "kg", kol: [0.25, 0.15, 1], tol: 0.25 },
	{ id: "trapist", naziv: "Trapist", kat: [1], da: /trapist/, ne: `biljn|dimljen|${DIJETA}`, jed: "kg", kol: [0.25, 0.15, 1], tol: 0.25 },
	{ id: "mocarela", naziv: "Mocarela", kat: [1], da: /moz+arel|mocarel/, ne: `stap|ribana|rendan|pizz|bival|buff|${DIJETA}`, jed: "kg", kol: [0.125, 0.25], tol: 0.15 },
	{ id: "jaja", naziv: "Jaja", kat: [1], da: /\bjaj[ae]\b/, ne: "prepel|organ|bio\\b|kuvan|melanz", jed: "kom", kol: [10, 6, 15, 30], tol: 0 },

	// Hleb i osnovne namirnice
	{ id: "hleb-beli", naziv: "Beli hleb", kat: [5], da: /\bhleb.*(\bbel|sava|t-? ?500|dunav)|(\bbeli).*\bhleb/, ne: `\\bto[sa]+t|susam|kukuruz|razan|integr|semenk|crni|polub|pola|${DIJETA}`, jed: "kg", kol: [0.5], tol: 0.25 },
	{ id: "toast", naziv: "Tost hleb", kat: [5], da: /\bto[sa]+t/, ne: `prepec|${DIJETA}`, jed: "kg", kol: [0.5, 0.25], tol: 0.2 },
	{ id: "hleb-integralni", naziv: "Integralni ili crni hleb", kat: [5], da: /\bhleb.*(integ|\bcrn|graham|razan)|(integ|\bcrn|razan).*\bhleb/, ne: `hrsk|wasa|${DIJETA}`, jed: "kg", kol: [0.5, 0.35], tol: 0.25 },
	{ id: "brasno-400", naziv: "Brašno T-400", kat: [13], da: /brasn.*400/, ne: `speltin|integr|samonar|${DIJETA}`, jed: "kg", kol: [1, 5], tol: 0.05 },
	{ id: "brasno-500", naziv: "Brašno T-500", kat: [13], da: /brasn.*(t|tip)[- ]*500(?! ?g)/, ne: `speltin|integr|${DIJETA}`, jed: "kg", kol: [1, 5], tol: 0.05 },
	{ id: "secer", naziv: "Šećer, kristal", kat: [12], da: /secer/, ne: "prah|smed|smedj|tr[sc]an|braon|kocka|vanil|bez sec|zamen|demer|turbin|kokos|zutis|stevi|eritr|11 ?g|stick", jed: "kg", kol: [1, 5], tol: 0.05 },
	{ id: "so", naziv: "Kuhinjska so", kat: [18], da: /\bso\b/, ne: "himal|bilj|zacin|hrana|bez soli|krup|cvet|dimlj|crn|mlin|roz|aroma|beli luk|sos|supa", jed: "kg", kol: [1, 0.5], tol: 0.05 },
	{ id: "ulje", naziv: "Suncokretovo ulje", kat: [15], da: /\bulje\b/, ne: "masl|bund|susam|kokos|grozdj|lan|repic|kukuruz|orah|sprej|spray|hladno|avok|konop|palm|kikirik|arg|tart|mix|soj|oleins|limun|zacin|crni kim|lesnik|badem|przenj|ricin|pirinc", jed: "l", kol: [1, 5], tol: 0.05 },
	{ id: "maslinovo", naziv: "Maslinovo ulje, ekstra devičansko", kat: [15], da: /masl.*(extra|ex\.|ekstra|ev\b|devic|virg)|(extra|ekstra|devic).*masl/, ne: "komin|sprej|spray|organ|bio\\b|limun|zacin|chil|tart|bosilj|beli luk", jed: "l", kol: [0.5, 1, 0.75], tol: 0.05 },
	{ id: "pirinac", naziv: "Pirinač, beli", kat: [17], da: /pirinac/, ne: `basm|jasm|integ|crn|divlj|crven|sushi|susi|rizot|arbor|carnar|smed|parbo|pretk|brasno|${DIJETA}`, jed: "kg", kol: [1, 0.5], tol: 0.12 },
	{ id: "spagete", naziv: "Špagete", kat: [14], da: /spaget|spagheti/, ne: `integ|jaj|speltin|bez gl|spanac|heljd|sveza|${DIJETA}`, jed: "kg", kol: [0.5, 1, 0.4], tol: 0.05 },
	{ id: "makarone", naziv: "Makarone i druga testenina", kat: [14], da: /makaron|fus+il+i|pen+e|spiral|rigat|farfal/, ne: `integ|jaj|speltin|bez gl|spanac|heljd|sveza|punj|torte|lazanj|${DIJETA}`, jed: "kg", kol: [0.5, 0.4, 1], tol: 0.05 },
	{ id: "kvasac", naziv: "Suvi kvasac", kat: [5, 13], da: /kvasac/, ne: "svez|pivsk|glut|beskvas|nutrit|fermin|uniferm", jed: "kg", kol: [0.007], tol: 0.5 },
	{ id: "med", naziv: "Med", kat: [12], da: /\bmed\b/, ne: "sum|kest|orah|propol|mlec|bio|organ|sac|lesn", jed: "kg", kol: [0.9, 0.45, 0.25], tol: 0.15 },

	// Meso i suhomesnato
	{ id: "pileci-file", naziv: "Pileći file", kat: [8], da: /pile.*(file|belo mes)|(file|belo mes).*pil/, ne: "dimlj|marin|pohov|punj|susen|slajs|panir|kocke|zacin|batak|baget|organ|slobod|zobat|sl uzg", jed: "kg", kol: [1, 0.5], tol: 0.1, naMeru: true },
	{ id: "batak", naziv: "Pileći batak i karabatak", kat: [8], da: /batak|karabat|\bbkb\b|\bb\/?k\b/, ne: "curec|dimlj|marin|punj|panir|pecen|file|bez kost|bk\\b|organ|zacin|slobod|zobat|sl uzg", jed: "kg", kol: [1], tol: 0.1, naMeru: true },
	{ id: "celo-pile", naziv: "Celo pile", kat: [8], da: /(celo|\bcel).*\bpile\b|\bpile\b.*(celo|\bcel|grill|gril)|^pile( |$)/, ne: "rolov|batak|dimlj|marin|pecen|organ|slobod|zobat|sl uzg|omega", jed: "kg", kol: [1.5, 1, 2], tol: 0.1, naMeru: true },
	{ id: "mleveno", naziv: "Mleveno meso", kat: [8], da: /mlev/, ne: "biljn|rolat|pastet|narez|organ|mangul|angus", jed: "kg", kol: [0.5, 1], tol: 0.15, naMeru: true },
	{ id: "svinjski-vrat", naziv: "Svinjski vrat", kat: [8], da: /svinj.*vrat|vrat.*svinj/, ne: "dim|suv|narezak|slajs|pecen|marin|susen|rebr", jed: "kg", kol: [1, 0.5, 2], tol: 0.1, naMeru: true },
	{ id: "svinjski-but", naziv: "Svinjski but", kat: [8], da: /svinj.*\bbut\b|\bbut\b.*svinj|svinj.*od buta/, ne: "dim|suv|narezak|slajs|pecen|marin|susen|butkic", jed: "kg", kol: [1, 0.5, 2], tol: 0.1, naMeru: true },
	{ id: "virsle", naziv: "Viršle", kat: [8], da: /virsl|hrenovk/, ne: "sir|biljn|kren|slanin", jed: "kg", kol: [0.2, 0.5, 1], tol: 0.3 },
	{ id: "pasteta", naziv: "Pašteta", kat: [8], da: /pastet/, ne: "tun|ribl|biljn|posn|namaz|tart|trajn", jed: "kg", kol: [0.1, 0.05, 0.15], tol: 0.3 },
	{ id: "tunjevina", naziv: "Tunjevina u ulju, komadići", kat: [9], da: /tunj|\btun[ae]\b/, ne: "salat|file|pastet|soku|slan|natur|sopst|voda|povrc|dimlj|maslin|meksi|sendv|limun|chil|cili|namaz|\\bsos", jed: "kg", kol: [0.16, 0.08, 0.32], tol: 0.25 },

	// Voće i povrće na merenje
	...[
		["krompir", "Krompir", /krompir/, "slatk|bat|mlad|crven|pire|baby|beb"],
		["luk", "Crni luk", /\bluk\b.*\bcrn|\bcrn.*\bluk\b|^luk$/, "beli|mlad|crven|ljubic"],
		["beli-luk", "Beli luk", /beli luk|\bluk\b.*\bbel/, "mlad|sos|granul|crn|bio|organ", [0.25, 0.5, 1]],
		["paradajz", "Paradajz", /paradajz/, "mleven|cer|sljiv|suse|grap|roze|roz|pink|datulj|kokt|volovsk|crn|zut|midi|mini"],
		["krastavac", "Krastavac", /krastav/, "kis|korn|mini|mlad"],
		["paprika", "Paprika", /paprik/, "ljut|mix|suse|suv|mini|feferon|bab|punj"],
		["sargarepa", "Šargarepa", /sargarep/, "baby|bebi|mlad|rend|ljubic|vez"],
		["kupus", "Kupus", /\bkupus/, "kis|crven|mlad|kinesk|slatk|rend|kelj"],
		["banane", "Banane", /banan/, "mini|suse|bio|organ|baby"],
		["jabuke", "Jabuke", /jabuk/, "suse|cips|bio|organ"],
		["limun", "Limun", /\blimun/, "bio|organ|trav|sok"],
		["pomorandze", "Pomorandže", /pomorand|narandz/, "sok|suse|bio|crven"],
		["mandarine", "Mandarine", /mandarin|klement/, "suse|bio"],
	].map(([id, naziv, da, ne, kol = [1, 0.5, 2, 5]]) => ({ id, naziv, kat: [3], da, ne: `${ne}|snizeno`, jed: "kg", kol, tol: 0.1, naMeru: true })),

	// Pića i kafa
	{ id: "kafa", naziv: "Domaća mlevena kafa", kat: [2], da: /\bkafa/, ne: "inst|zrn|kaps|caps|kps|3 ?u ?1|3in1|2 ?u ?1|2in1|ice|filter|espres|kofein|arab|single|black|usluz|napit|nesc|dolce|latte|capp|gold|ice|topla|jacobs|lavazza|illy|segafr|moment|jubil", jed: "kg", kol: [0.2, 0.1, 0.5], tol: 0.13 },
	{ id: "voda-negazirana", naziv: "Voda, negazirana", kat: [2], da: /\bvod[ae].*(negaz|n\/?g\b|ng\b|b gas|bez gas)|(negaz|izvorsk|prirod).*\bvod[ae]/, ne: "ukus|aroma|limun|vitam|bebe", jed: "l", kol: [1.5, 0.5, 5, 6], tol: 0.05 },
	{ id: "voda-gazirana", naziv: "Kisela voda", kat: [2], da: /\bvod[ae].*(gaz|gas\b|knjaz|minaqua|heba|minq)|(gaz|knjaz|minaqua|kisela|mineral|miner|min\.).*\bvod[ae]/, ne: "negaz|n\\/g|ng\\b|ukus|aroma|limun|vitam|ar\\.|voc|jabuk|breskv|naran|mint", jed: "l", kol: [1.5, 0.5, 1.75], tol: 0.05 },
	{ id: "sok-jabuka", naziv: "Sok od jabuke", kat: [2], da: /jabuk/, ne: "caj|voda|gaz|cviker|visnj|krusk|cvekl|mrkv|sirc|bor|kup|ananas|aronij|grozdj|malin|jagod|djumb|sirup|ice|limun|nar|cider|cidar|energ|nana|sargarep|celer", jed: "l", kol: [1, 1.5, 2], tol: 0.05 },
	{ id: "sok-narandza", naziv: "Sok od pomorandže", kat: [2], da: /narandz|pomorand|orang/, ne: "caj|voda|gaz|fanta|mirinda|ice|sirup|limun|jabuk|mang|sargar|mrkv|instant|cedev|prah|energ|crven|mix|radler|schwep|sumec|kokta|vitam|tabl|aperol|bitter|tonic|carbon|can|limen", jed: "l", kol: [1, 1.5, 2], tol: 0.05 },
	{ id: "pivo", naziv: "Pivo, svetlo", kat: [24], da: /\bpivo/, ne: "tamn|crn|bezalk|bez alk|radler|limun|0[.,]0|psen|ipa\\b|nefilt|crven|voc|0 ?%|ale\\b", jed: "l", kol: [0.5, 2, 0.33], tol: 0.05 },

	// Konzerve i ostalo
	{ id: "pasirani", naziv: "Pasirani paradajz", kat: [4, 18], da: /(pasir|pasat|passat).*(parad|paradajz)|parad.*(pasir|pasat|pas\b)|passata/, ne: "zacin|bosilj|luk|organ|bio\\b|pica|pizz", jed: "kg", kol: [0.5, 0.7, 1], tol: 0.1 },
	{ id: "kecap", naziv: "Kečap, blagi", kat: [4, 18], da: /kecap|ketchup/, ne: "ljut|pizz|pica|curry|kari|hot|deci|bez sec|chil|zero", jed: "kg", kol: [1, 0.5], tol: 0.12 },
	{ id: "majonez", naziv: "Majonez", kat: [1, 4, 15, 18], da: /majonez/, ne: "posn|vegan|biljn|light|lagan|tartuf|sriracha", jed: "kg", kol: [0.5, 0.28, 0.9], tol: 0.15 },
	{ id: "ajvar", naziv: "Ajvar, blagi", kat: [4], da: /ajvar/, ne: "ljut|zelen", jed: "kg", kol: [0.55, 0.35, 0.7], tol: 0.15 },
	{ id: "pasulj", naziv: "Pasulj, suvi", kat: [6], da: /pasulj/, ne: "crven|crn|bio\\b|organ|kuvan", jed: "kg", kol: [0.5, 1], tol: 0.12 },
	{ id: "ovsene", naziv: "Ovsene pahuljice", kat: [11, 13, 17], da: /ovsen.*(pahulj|plj)|(pahulj).*ovsen/, ne: "cok|voc|bez gl|organ|bio\\b|med\\b|cimet", jed: "kg", kol: [0.5, 1], tol: 0.12 },
	{ id: "cokolada", naziv: "Mlečna čokolada", kat: [11], da: /(mlec|milk).*cokol|cokol.*(mlec|milk)/, ne: "lesn|jagod|badem|kikir|orah|kesten|keks|bez sec|punj|karam|jogur|desert|jaj|figur|kakao|napit|oreo|bombon|cokoladic|proteins|deda|srca|rice|pirin|groz|stevi|malt|kolac|banan|bel", jed: "kg", kol: [0.1, 0.08, 0.2], tol: 0.15 },
	{ id: "smrznuti-pomfrit", naziv: "Pomfrit, smrznuti", kat: [7], da: /pomf?rit|pommes|pom\. ?frit|french fr/, ne: "slatk|batat|zacin", jed: "kg", kol: [1, 2.5, 0.45], tol: 0.25 },

	// Kućna hemija i higijena
	{ id: "toalet-papir", naziv: "Toalet papir", kat: [20], da: /toalet|toal\.|^tp /, ne: "vlaz|wc|osvez", jed: "kom", kol: [10, 8, 16, 24], tol: 0.2 },
	{ id: "deterdzent-sudovi", naziv: "Deterdžent za sudove", kat: [19], da: /(det|sredstv|tec).*(sud|posudj)|(sud|posudj).*(det|tec)/, ne: "mas|tabl|tab\\b|kaps|so\\b|sjaj|gel za m", jed: "l", kol: [0.9, 0.45, 1.35], tol: 0.15 },
	{ id: "pasta-zube", naziv: "Pasta za zube", kat: [21], da: /^zp |past.*zub|zub.*past/, ne: "cetk|dec|deci|kids|junior|sensod|parod|lacal|izbelj|set|elmex|prote[zs]", jed: "l", kol: [0.075, 0.1], tol: 0.1 },
];

for (const v of VRSTE) v.ne = new RegExp(v.ne);

/**
 * Vraća redni broj vrste ili -1. "nazivi" su svi nazivi istog barkoda posle funkcije uprosti():
 * dovoljno je da jedan odgovara, ali zabranjena reč u bilo kom od njih isključuje proizvod.
 */
export function nadjiVrstu(nazivi, kategorija, kolicina) {
	return VRSTE.findIndex((v) => {
		if (!v.kat.includes(kategorija) || !nazivi.some((n) => v.da.test(n))) return false;
		if (nazivi.some((n) => v.ne.test(v.neOsim ? n.replace(v.neOsim, "") : n))) return false;
		// Litar mleka i kilogram jogurta su dovoljno blizu da se mešaju mere.
		if (!kolicina) return false;
		return kolicina.jed === v.jed || (v.jed !== "kom" && kolicina.jed !== "kom");
	});
}
