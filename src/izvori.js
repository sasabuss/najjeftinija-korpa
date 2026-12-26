// Lanci i radnje u aplikaciji. Novi lanac se dodaje samo ovde.
export const RADNJE = [
	{ id: "lidl", naziv: "Lidl" },
	{ id: "idea", naziv: "Idea" },
	{ id: "roda", naziv: "Roda" },
	{ id: "mercator", naziv: "Mercator" },
	{ id: "maxi", naziv: "Maxi" },
	{ id: "megamaxi", naziv: "Mega Maxi" },
];

// Ključ u "formati" je tekst iz kolone "Naziv trgovca - formata".
// Formati kojih nema na spisku (Maxi Online, Shop and Go, Profi) se preskaču.
export const IZVORI = [
	{
		id: "lidl",
		url: "https://www.lidl.rs/explore/assets/webPriceData/rs/cene_proizvoda_Lidl.csv",
		formati: { "Lidl Srbija KD": "lidl" },
		najmanjeRedova: 1500,
	},
	{
		id: "idea",
		url: "https://ideacenovnici.blob.core.windows.net/cenovnici/drzavni/cene_proizvoda_ideamarketi.csv",
		formati: { IDEA: "idea", RODA: "roda", MERCATOR: "mercator" },
		najmanjeRedova: 30000,
		// Idea u cenu po kg/l uračunava i pakovanja "5+1 gratis" i "4/1".
		paketi: true,
	},
	{
		id: "maxi",
		url: "https://tsmdelhaizeserbia.delhaize.rs/PublicDoc/cene_proizvoda_Delhaize.csv",
		formati: { Maxi: "maxi", "Mega Maxi": "megamaxi" },
		najmanjeRedova: 8000,
		// Maxi u kolonu "cena po jedinici mere" upisuje običnu cenu, pa je ne koristimo.
		jedinicnaCenaNeispravna: true,
	},
];
