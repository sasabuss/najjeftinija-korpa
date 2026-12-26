// Chains and stores in the app. A new chain is added only here.
export const STORES = [
	{ id: "lidl", name: "Lidl" },
	{ id: "idea", name: "Idea" },
	{ id: "roda", name: "Roda" },
	{ id: "mercator", name: "Mercator" },
	{ id: "maxi", name: "Maxi" },
	{ id: "megamaxi", name: "Mega Maxi" },
	{ id: "gomex", name: "Gomex" },
	{ id: "aman", name: "Aman" },
	{ id: "zlatantrag", name: "Zlatan trag" },
	{ id: "leon", name: "Leon" },
	{ id: "ric", name: "Rič" },
	{ id: "tekijanka", name: "Tekijanka" },
	{ id: "cutura", name: "Čutura" },
	{ id: "mere", name: "Mere" },
	{ id: "svetofor", name: "Svetofor" },
	{ id: "metro", name: "Metro (uz karticu)" },
];

// Keys in "formats" are values of the "Naziv trgovca - formata" column.
// Formats that are not listed (Maxi Online, Shop and Go, Profi) are skipped.
// If an "optional" price list is missing, broken or stale, the site is published without that chain.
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
	// Smaller chains with stores in Niš. The addresses come from data.gov.rs.
	{
		id: "gomex",
		optional: true,
		url: "https://aswcene.gomex.rs/upload/cene_proizvoda_gomex.csv",
		formats: { "Gomex doo": "gomex" },
		minRows: 3500,
	},
	{
		id: "aman",
		optional: true,
		url: "https://lpfr.blob.core.windows.net/cene/cene_proizvoda_AMAN%20DOO.csv?sv=2025-07-05&spr=https&st=2026-10-14T11%3A04%3A33Z&se=2040-12-31T12%3A04%3A00Z&sr=b&sp=r&sig=YS0tjYdECfbCZNJpDrcjhG74bGKqbS%2BrKXxsVlNCqeg%3D",
		formats: { "AMAN DOO Cenovnik_trgovina": "aman" },
		minRows: 3500,
	},
	{
		id: "zlatantrag",
		optional: true,
		url: "https://primanova.rs/cene-proizvoda-primanova-zlatantrag.csv",
		formats: { "PRIMA NOVA": "zlatantrag" },
		minRows: 4500,
	},
	{
		id: "leon",
		optional: true,
		url: "https://www.leon.co.rs/cenovnik/cene-proizvoda-leon.csv",
		formats: { "LEON CONDITORS": "leon" },
		minRows: 1200,
	},
	{
		id: "ric",
		optional: true,
		url: "https://www.podaci.ric.rs/cenovnici/cene_proizvoda_ric.csv",
		formats: { "RIČ": "ric" },
		minRows: 3500,
	},
	{
		id: "tekijanka",
		optional: true,
		url: "https://lpfr.blob.core.windows.net/cene/cene_proizvoda_TEKIJANKA%20D.O.O.%20TEKIJA.csv?sv=2025-07-05&spr=https&st=2026-10-15T10%3A07%3A59Z&se=2040-12-31T11%3A07%3A00Z&sr=b&sp=r&sig=IY%2BmVIAp6BqnObaItCpd2OKGLbD2h7G29zfARBMCeVI%3D&rscc=no-cache",
		formats: { "TEKIJANKA D.O.O. TEKIJA": "tekijanka" },
		minRows: 2800,
	},
	{
		id: "cutura",
		optional: true,
		url: "https://lpfr.blob.core.windows.net/cene/cene_proizvoda_%C4%8Cutura%20plus%20DOO.csv?sv=2025-07-05&spr=https&st=2026-10-12T12%3A03%3A53Z&se=2040-12-31T13%3A03%3A00Z&sr=b&sp=r&sig=5aFSUD3pS812ZsYOa5mks2hDzLDZPbOFYwoMb5wY4hY%3D",
		formats: { "Čutura plus DOO": "cutura" },
		minRows: 2200,
	},
	{
		id: "mere",
		optional: true,
		url: "https://merers.rs/cenovnici/preuzmi/cene_proizvoda_ROS_PRODUKT_SERVIS_DOO.csv",
		formats: { "ROS PRODUKT SERVIS DOO": "mere" },
		minRows: 600,
		// The unit price column repeats the regular price.
		unitPriceUnreliable: true,
	},
	{
		id: "svetofor",
		optional: true,
		url: "https://svetofor.rs/wp-content/uploads/prices/cene_proizvoda_Beltorg_DOO.csv",
		formats: { "Beltorg DOO": "svetofor" },
		minRows: 350,
		unitPriceUnreliable: true,
	},
	{
		id: "metro",
		optional: true,
		url: "https://data.gov.rs/sr/datasets/r/c1d29f13-5087-4b60-81d4-22614cb0f90e",
		formats: { "Metro CashCarry": "metro" },
		minRows: 4500,
		// "25G DURUKAN XL-60Kom" is a box of 60; the price per kg reveals it.
		multipacks: true,
	},
];
