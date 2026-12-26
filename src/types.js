// Grocery types power the "any fresh milk, 1 l" choice and fair substitutes
// when a store does not carry the chosen brand. The first matching rule wins.
//   cat       allowed official categories
//   include   what the simplified name must contain
//   exclude   what it must not contain
//   qty       offered quantities in the base unit (kg, l, kom); the first is the default
//   tol       allowed quantity deviation, e.g. 0.1 means 10%
const SPECIAL_DIET = "bez laktoz|bez lak|b/?l\\b|protein|kozj|ovcij|organ|bio\\b|bezglut|bez glut|b glut|sojin|ovsen|badem|kokos";

export const TYPES = [
	// Dairy and eggs
	{ id: "milk-fresh", name: "Sveže mleko", cat: [1], include: /\bmlek.*(svez|past)|(svez|past).*\bmlek/, exclude: `kisel|cok|coko|kafu|prah|kondenz|zgusn|${SPECIAL_DIET}`, unit: "l", qty: [1, 1.5], tol: 0.1 },
	{ id: "milk-uht", name: "Dugotrajno mleko", cat: [1], include: /\bmlek.*(uht|ster|dugot)|(uht|ster|dugot).*\bmlek/, exclude: `kisel|cok|coko|kafu|prah|kondenz|zgusn|vit|d3|${SPECIAL_DIET}`, unit: "l", qty: [1, 1.5, 0.5], tol: 0.1 },
	{ id: "milk-chocolate", name: "Čokoladno mleko", cat: [1], include: /\bmlek.*cok|cok.*\bmlek/, exclude: "protein|puding", unit: "l", qty: [1, 0.25, 0.5], tol: 0.1 },
	{ id: "sour-milk", name: "Kiselo mleko", cat: [1], include: /kiselo mlek/, exclude: SPECIAL_DIET, unit: "kg", qty: [0.4, 0.18, 0.7], tol: 0.1 },
	{ id: "yogurt-greek", name: "Grčki jogurt, običan", cat: [1], include: /grck.*jogurt|jogurt.*grck/, exclude: `voc|jagod|malin|borov|kajsij|breskv|med\\b|vanil|visnj|sumsk|s\\.v|malag|tzatz|stracc|lim|mang|ananas|cok|smokv|orah|musli|banan|kruska|jabuk|${SPECIAL_DIET}`, unit: "kg", qty: [0.4, 0.15, 1], tol: 0.1 },
	{ id: "yogurt", name: "Jogurt, tečni", cat: [1], include: /\bjogurt/, exclude: `grck|voc|v\\.jog|jagod|malin|borov|kajsij|breskv|vanil|visnj|sumsk|malag|bobb|skyr|cok|mang|aloe|zitar|musli|lim|kruska|jabuk|banan|napit|tzatz|balans|activia|ananas|smokv|stracc|${SPECIAL_DIET}`, unit: "kg", qty: [1, 1.5, 0.5, 0.18], tol: 0.1 },
	{ id: "sour-cream", name: "Kisela pavlaka", cat: [1], include: /pavlak/, exclude: `kuv|slatk|kafu|puding|namaz|slag|${SPECIAL_DIET}`, unit: "kg", qty: [0.4, 0.7, 0.18], tol: 0.12 },
	{ id: "cooking-cream", name: "Pavlaka za kuvanje", cat: [1], include: /pavlak.*kuv|krem.*kuv/, exclude: `biljn|${SPECIAL_DIET}`, unit: "l", qty: [0.5, 0.2, 0.25], tol: 0.1 },
	{ id: "butter", name: "Maslac", cat: [1], include: /\bmaslac/, exclude: `margarin|namaz|60 ?%|cetvrt|krem|slani|kikirik|${SPECIAL_DIET}`, excludeExcept: /neslani/, unit: "kg", qty: [0.25, 0.2, 0.125], tol: 0.25 },
	{ id: "margarine", name: "Margarin", cat: [1, 15], include: /margarin|dobro jutro/, exclude: "kocka|pecenj|kolac", unit: "kg", qty: [0.5, 0.25], tol: 0.12 },
	{ id: "kajmak", name: "Kajmak", cat: [1], include: /\bkajmak/, exclude: "krem|namaz|ala|topljen", unit: "kg", qty: [0.25, 0.5], tol: 0.25 },
	{ id: "gouda", name: "Gauda", cat: [1], include: /\bgaud/, exclude: `ribana|rendan|dimljen|kozj|${SPECIAL_DIET}`, unit: "kg", qty: [0.25, 0.15, 1], tol: 0.25 },
	{ id: "trappist", name: "Trapist", cat: [1], include: /trapist/, exclude: `biljn|dimljen|${SPECIAL_DIET}`, unit: "kg", qty: [0.25, 0.15, 1], tol: 0.25 },
	{ id: "mozzarella", name: "Mocarela", cat: [1], include: /moz+arel|mocarel/, exclude: `stap|ribana|rendan|pizz|bival|buff|${SPECIAL_DIET}`, unit: "kg", qty: [0.125, 0.25], tol: 0.15 },
	{ id: "eggs", name: "Jaja", cat: [1], include: /\bjaj[ae]\b/, exclude: "prepel|organ|bio\\b|kuvan|melanz", unit: "kom", qty: [10, 6, 15, 30], tol: 0 },

	// Bread and staples
	{ id: "bread-white", name: "Beli hleb", cat: [5], include: /\bhleb.*(\bbel|sava|t-? ?500|dunav)|(\bbeli).*\bhleb/, exclude: `\\bto[sa]+t|susam|kukuruz|razan|integr|semenk|crni|polub|pola|${SPECIAL_DIET}`, unit: "kg", qty: [0.5], tol: 0.25 },
	{ id: "toast-bread", name: "Tost hleb", cat: [5], include: /\bto[sa]+t/, exclude: `prepec|${SPECIAL_DIET}`, unit: "kg", qty: [0.5, 0.25], tol: 0.2 },
	{ id: "bread-dark", name: "Integralni ili crni hleb", cat: [5], include: /\bhleb.*(integ|\bcrn|graham|razan)|(integ|\bcrn|razan).*\bhleb/, exclude: `hrsk|wasa|${SPECIAL_DIET}`, unit: "kg", qty: [0.5, 0.35], tol: 0.25 },
	{ id: "flour-400", name: "Brašno T-400", cat: [13], include: /brasn.*400/, exclude: `speltin|integr|samonar|${SPECIAL_DIET}`, unit: "kg", qty: [1, 5], tol: 0.05 },
	{ id: "flour-500", name: "Brašno T-500", cat: [13], include: /brasn.*(t|tip)[- ]*500(?! ?g)/, exclude: `speltin|integr|${SPECIAL_DIET}`, unit: "kg", qty: [1, 5], tol: 0.05 },
	{ id: "sugar", name: "Šećer, kristal", cat: [12], include: /secer/, exclude: "prah|smed|smedj|tr[sc]an|braon|kocka|vanil|bez sec|zamen|demer|turbin|kokos|zutis|stevi|eritr|11 ?g|stick", unit: "kg", qty: [1, 5], tol: 0.05 },
	{ id: "salt", name: "Kuhinjska so", cat: [18], include: /\bso\b/, exclude: "himal|bilj|zacin|hrana|bez soli|krup|cvet|dimlj|crn|mlin|roz|aroma|beli luk|sos|supa", unit: "kg", qty: [1, 0.5], tol: 0.05 },
	{ id: "sunflower-oil", name: "Suncokretovo ulje", cat: [15], include: /\bulje\b/, exclude: "biljn|masl|bund|susam|kokos|grozdj|lan|repic|kukuruz|orah|sprej|spray|hladno|avok|konop|palm|kikirik|arg|tart|mix|soj|oleins|limun|zacin|crni kim|lesnik|badem|przenj|ricin|pirinc", unit: "l", qty: [1, 5], tol: 0.05 },
	{ id: "olive-oil", name: "Maslinovo ulje, ekstra devičansko", cat: [15], include: /masl.*(extra|ex\.|ekstra|ev\b|devic|virg)|(extra|ekstra|devic).*masl/, exclude: "komin|sprej|spray|organ|bio\\b|limun|zacin|chil|tart|bosilj|beli luk", unit: "l", qty: [0.5, 1, 0.75], tol: 0.05 },
	{ id: "rice", name: "Pirinač, beli", cat: [17], include: /pirinac/, exclude: `basm|jasm|integ|crn|divlj|crven|sushi|susi|rizot|arbor|carnar|smed|parbo|pretk|brasno|${SPECIAL_DIET}`, unit: "kg", qty: [1, 0.5], tol: 0.12 },
	{ id: "spaghetti", name: "Špagete", cat: [14], include: /spaget|spagheti/, exclude: `integ|jaj|speltin|bez gl|spanac|paradajz|heljd|sveza|${SPECIAL_DIET}`, unit: "kg", qty: [0.5, 1, 0.4], tol: 0.05 },
	{ id: "pasta", name: "Makarone i druga testenina", cat: [14], include: /makaron|fus+il+i|pen+e|spiral|rigat|farfal/, exclude: `integ|jaj|speltin|bez gl|spanac|heljd|sveza|punj|torte|lazanj|${SPECIAL_DIET}`, unit: "kg", qty: [0.5, 0.4, 1], tol: 0.05 },
	{ id: "yeast", name: "Suvi kvasac", cat: [5, 13], include: /kvasac/, exclude: "svez|pivsk|glut|beskvas|nutrit|fermin|uniferm", unit: "kg", qty: [0.007], tol: 0.5 },
	{ id: "honey", name: "Med", cat: [12], include: /\bmed\b/, exclude: "sum|kest|orah|propol|mlec|bio|organ|sac|lesn", unit: "kg", qty: [0.9, 0.45, 0.25], tol: 0.15 },

	// Meat
	{ id: "chicken-breast", name: "Pileći file", cat: [8], include: /pile.*(file|belo mes)|(file|belo mes).*pil/, exclude: "crev|kob\\b|kobas|pizz|\\bsk\\b|s/k|kuvan|delikat|dimlj|marin|pohov|punj|susen|slajs|panir|kocke|zacin|batak|baget|organ|slobod|zobat|sl uzg", unit: "kg", qty: [1, 0.5], tol: 0.1, byWeight: true },
	{ id: "chicken-legs", name: "Pileći batak i karabatak", cat: [8], include: /batak|karabat|\bbkb\b|\bb\/?k\b/, exclude: "curec|dimlj|marin|punj|panir|pecen|file|bez kost|bk\\b|organ|zacin|slobod|zobat|sl uzg", unit: "kg", qty: [1], tol: 0.1, byWeight: true },
	{ id: "chicken-whole", name: "Celo pile", cat: [8], include: /(celo|\bcel).*\bpile\b|\bpile\b.*(celo|\bcel|grill|gril)|^pile( |$)/, exclude: "rolov|batak|dimlj|marin|pecen|organ|slobod|zobat|sl uzg|omega", unit: "kg", qty: [1.5, 1, 2], tol: 0.1, byWeight: true },
	{ id: "minced-meat", name: "Mleveno meso", cat: [8], include: /mlev/, exclude: "biljn|rolat|pastet|narez|organ|mangul|angus", unit: "kg", qty: [0.5, 1], tol: 0.15, byWeight: true },
	{ id: "pork-neck", name: "Svinjski vrat", cat: [8], include: /svinj.*vrat|vrat.*svinj/, exclude: "dim|suv|narezak|slajs|pecen|marin|susen|rebr|\\bkare\\b", unit: "kg", qty: [1, 0.5, 2], tol: 0.1, byWeight: true },
	{ id: "pork-leg", name: "Svinjski but", cat: [8], include: /svinj.*\bbut\b|\bbut\b.*svinj|svinj.*od buta/, exclude: "dim|suv|narezak|slajs|pecen|marin|susen|butkic|\\bkare\\b|\\bsk\\b|s/k", unit: "kg", qty: [1, 0.5, 2], tol: 0.1, byWeight: true },
	{ id: "sausages", name: "Viršle", cat: [8], include: /virsl|hrenovk/, exclude: "sir|biljn|kren|slanin", unit: "kg", qty: [0.2, 0.5, 1], tol: 0.3 },
	{ id: "pate", name: "Pašteta", cat: [8], include: /pastet/, exclude: "tun|ribl|biljn|posn|namaz|tart|trajn", unit: "kg", qty: [0.1, 0.05, 0.15], tol: 0.3 },
	{ id: "tuna", name: "Tunjevina u ulju, komadići", cat: [9], include: /tunj|\btun[ae]\b/, exclude: "\\bsal\\b|mexi|mirodj|salat|file|pastet|soku|slan|natur|sopst|voda|povrc|dimlj|maslin|meksi|sendv|limun|chil|cili|namaz|\\bsos", unit: "kg", qty: [0.16, 0.08, 0.32], tol: 0.25 },

	// Loose fruit and vegetables
	...[
		["potatoes", "Krompir", /krompir/, "kuvan|past|pikan|slatk|bat|mlad|crven|pire|baby|beb"],
		["onions", "Crni luk", /\bluk\b.*\bcrn|\bcrn.*\bluk\b|^luk$/, "kockic|beli|mlad|crven|ljubic"],
		["garlic", "Beli luk", /beli luk|\bluk\b.*\bbel/, "mlad|sos|granul|crn|bio|organ", [0.25, 0.5, 1]],
		["tomatoes", "Paradajz", /paradajz/, "cher|pikadil|slatk|bumbol|campari|miks|mix|mleven|cer|sljiv|suse|datulj|zelen|plav|kumat|kokt|volovsk|crn|zut|midi|mini"],
		["cucumbers", "Krastavac", /krastav/, "snack|snek|kis|korn|mini|mlad"],
		["peppers", "Paprika", /paprik/, "snack|snek|trikol|ljut|mix|suse|suv|mini|feferon|bab|punj"],
		["carrots", "Šargarepa", /sargarep/, "snack|snek|baby|bebi|mlad|rend|ljubic|vez"],
		["cabbage", "Kupus", /\bkupus/, "sece|200 ?g|kis|crven|mlad|kinesk|slatk|rend|kelj"],
		["bananas", "Banane", /banan/, "luk|shal|crven|ii klas|mini|suse|bio|organ|baby"],
		["apples", "Jabuke", /jabuk/, "suse|cips|bio|organ"],
		["lemons", "Limun", /\blimun/, "bio|organ|trav|sok"],
		["oranges", "Pomorandže", /pomorand|narandz/, "sok|suse|bio|crven"],
		["mandarins", "Mandarine", /mandarin|klement/, "suse|bio"],
	].map(([id, name, include, exclude, qty = [1, 0.5, 2, 5]]) => ({ id, name, cat: [3], include, exclude: `${exclude}|snizeno`, unit: "kg", qty, tol: 0.1, byWeight: true })),

	// Drinks and coffee
	{ id: "coffee", name: "Domaća mlevena kafa", cat: [2], include: /\bkafa/, exclude: "inst|zrn|kaps|caps|kps|3 ?u ?1|3in1|2 ?u ?1|2in1|ice|filter|espres|kofein|arab|single|black|usluz|napit|nesc|dolce|latte|capp|gold|ice|topla|jacobs|lavazza|illy|segafr|moment|jubil", unit: "kg", qty: [0.2, 0.1, 0.5], tol: 0.13 },
	{ id: "water-still", name: "Voda, negazirana", cat: [2], include: /\bvod[ae].*(negaz|n\/?g\b|ng\b|b gas|bez gas)|(negaz|izvorsk|prirod).*\bvod[ae]/, exclude: "(?<!ne)gazir|ukus|aroma|limun|vitam|bebe", unit: "l", qty: [1.5, 0.5, 5, 6], tol: 0.05 },
	{ id: "water-sparkling", name: "Kisela voda", cat: [2], include: /\bvod[ae].*(gaz|gas\b|knjaz|minaqua|heba|minq)|(gaz|knjaz|minaqua|kisela|mineral|miner|min\.).*\bvod[ae]/, exclude: "negaz|n\\/g|ng\\b|ukus|aroma|limun|vitam|ar\\.|voc|jabuk|breskv|naran|mint", unit: "l", qty: [1.5, 0.5, 1.75], tol: 0.05 },
	{ id: "apple-juice", name: "Sok od jabuke", cat: [2], include: /jabuk/, exclude: "breskv|kajsij|caj|voda|gaz|cviker|visnj|krusk|cvekl|mrkv|sirc|bor|kup|ananas|aronij|grozdj|malin|jagod|djumb|sirup|ice|limun|nar|cider|cidar|energ|nana|sargarep|celer", unit: "l", qty: [1, 1.5, 2], tol: 0.05 },
	{ id: "orange-juice", name: "Sok od pomorandže", cat: [2], include: /narandz|pomorand|orang/, exclude: "caj|voda|gaz|fanta|mirinda|ice|sirup|limun|jabuk|mang|sargar|mrkv|instant|cedev|prah|energ|crven|ananas|mix|radler|schwep|sumec|kokta|vitam|tabl|aperol|bitter|tonic|carbon|can|limen", unit: "l", qty: [1, 1.5, 2], tol: 0.05 },
	{ id: "beer", name: "Pivo, svetlo", cat: [24], include: /\bpivo/, exclude: "tamn|crn|bezalk|bez alk|radler|limun|0[.,]0|psen|ipa\\b|nefilt|crven|voc|0 ?%|ale\\b", unit: "l", qty: [0.5, 2, 0.33], tol: 0.05 },

	// Canned goods and other
	{ id: "passata", name: "Pasirani paradajz", cat: [4, 18], include: /(pasir|pasat|passat).*(parad|paradajz)|parad.*(pasir|pasat|pas\b)|passata/, exclude: "zacin|bosi|luk|organ|bio\\b|pica|pizz", unit: "kg", qty: [0.5, 0.7, 1], tol: 0.1 },
	{ id: "ketchup", name: "Kečap, blagi", cat: [4, 18], include: /kecap|ketchup/, exclude: "ljut|pizz|pica|curry|kari|hot|deci|bez sec|chil|zero", unit: "kg", qty: [1, 0.5], tol: 0.12 },
	{ id: "mayonnaise", name: "Majonez", cat: [1, 4, 15, 18], include: /majonez/, exclude: "posn|vegan|biljn|light|lagan|tartuf|sriracha", unit: "kg", qty: [0.5, 0.28, 0.9], tol: 0.15 },
	{ id: "ajvar", name: "Ajvar, blagi", cat: [4], include: /ajvar/, exclude: "ljut|zelen", unit: "kg", qty: [0.55, 0.35, 0.7], tol: 0.15 },
	{ id: "beans", name: "Pasulj, suvi", cat: [6], include: /pasulj/, exclude: "crven|crn|bio\\b|organ|kuvan", unit: "kg", qty: [0.5, 1], tol: 0.12 },
	{ id: "oats", name: "Ovsene pahuljice", cat: [11, 13, 17], include: /ovsen.*(pahulj|plj)|(pahulj).*ovsen/, exclude: "cok|voc|bez gl|organ|bio\\b|med\\b|cimet", unit: "kg", qty: [0.5, 1], tol: 0.12 },
	{ id: "chocolate", name: "Mlečna čokolada", cat: [11], include: /(mlec|milk).*cokol|cokol.*(mlec|milk)/, exclude: "napolit|malin|nougat|nugat|nuts|\\brum|krck|crisp|biskv|bisco|fil|truffl|krem|lesn|jagod|badem|kikir|orah|kesten|keks|bez sec|punj|karam|jogur|desert|jaj|figur|kakao|napit|oreo|bombon|cokoladic|proteins|deda|srca|rice|pirin|groz|stevi|malt|kolac|banan|bel", unit: "kg", qty: [0.1, 0.08, 0.2], tol: 0.15 },
	{ id: "fries-frozen", name: "Pomfrit, smrznuti", cat: [7], include: /pomf?rit|pommes|pom\. ?frit|french fr/, exclude: "slatk|batat|zacin", unit: "kg", qty: [1, 2.5, 0.45], tol: 0.25 },

	// Household and hygiene
	{ id: "toilet-paper", name: "Toalet papir", cat: [20], include: /toalet|toal\.|^tp /, exclude: "vlaz|wc|osvez", unit: "kom", qty: [10, 8, 16, 24], tol: 0.2 },
	{ id: "dish-soap", name: "Deterdžent za sudove", cat: [19], include: /(det|sredstv|tec).*(sud|posudj)|(sud|posudj).*(det|tec)/, exclude: "mas|tabl|tab\\b|kaps|so\\b|sjaj|gel za m", unit: "l", qty: [0.9, 0.45, 1.35], tol: 0.15 },
	{ id: "toothpaste", name: "Pasta za zube", cat: [21], include: /^zp |past.*zub|zub.*past/, exclude: "cetk|dec|deci|kids|junior|sensod|parod|lacal|izbelj|set|elmex|prote[zs]", unit: "l", qty: [0.075, 0.1], tol: 0.1 },
];

// Sold by weight, but only as a whole sack or box: "paprika džak cca 6 kg", "cca 3kg vakuum".
const BULK_PACK = /\bdzak|\bvrec|\bcca?\.? ?([2-9]|\d{2})([.,]\d+)? ?kg|(?<![\d.,])[2-9]([.,]\d)? ?\/1\b/;

for (const v of TYPES) v.exclude = new RegExp(v.exclude);

/**
 * Returns the type index or -1. "names" are all simplified names of one barcode:
 * one match is enough, but an excluded word in any of them rules the product out.
 */
export function findType(names, category, quantity) {
	return TYPES.findIndex((v) => {
		if (!v.cat.includes(category) || !names.some((n) => v.include.test(n))) return false;
		if (names.some((n) => v.exclude.test(v.excludeExcept ? n.replace(v.excludeExcept, "") : n))) return false;
		if (v.byWeight && v.id !== "chicken-whole" && names.some((n) => BULK_PACK.test(n))) return false;
		// A litre of milk and a kilogram of yogurt are close enough to mix units.
		if (!quantity) return false;
		return quantity.unit === v.unit || (v.unit !== "kom" && quantity.unit !== "kom");
	});
}
