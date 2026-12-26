// Chains and stores in the app. A new chain is added only here.
export const STORES = [
	{ id: "lidl", name: "Lidl" },
	{ id: "idea", name: "Idea" },
	{ id: "roda", name: "Roda" },
	{ id: "mercator", name: "Mercator" },
	{ id: "maxi", name: "Maxi" },
	{ id: "megamaxi", name: "Mega Maxi" },
];

// Keys in "formats" are values of the "Naziv trgovca - formata" column.
// Formats that are not listed (Maxi Online, Shop and Go, Profi) are skipped.
export const SOURCES = [
	{
		id: "lidl",
		url: "https://www.lidl.rs/explore/assets/webPriceData/rs/cene_proizvoda_Lidl.csv",
		formats: { "Lidl Srbija KD": "lidl" },
		minRows: 1500,
	},
	{
		id: "idea",
		url: "https://ideacenovnici.blob.core.windows.net/cenovnici/drzavni/cene_proizvoda_ideamarketi.csv",
		formats: { IDEA: "idea", RODA: "roda", MERCATOR: "mercator" },
		minRows: 30000,
		// Idea includes "5+1 gratis" and "4/1" packs in its price per kg/l.
		multipacks: true,
	},
	{
		id: "maxi",
		url: "https://tsmdelhaizeserbia.delhaize.rs/PublicDoc/cene_proizvoda_Delhaize.csv",
		formats: { Maxi: "maxi", "Mega Maxi": "megamaxi" },
		minRows: 8000,
		// Maxi writes the regular price into the unit price column, so we ignore it.
		unitPriceUnreliable: true,
	},
];
