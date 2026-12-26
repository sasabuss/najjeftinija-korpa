# Najjeftinija korpa

Kupac unese spisak, izabere proizvode ili „bilo koje“ mleko, hleb i slično, i vidi u kojoj radnji je ceo spisak najjeftiniji.

## Pokretanje

Potreban je Node.js 22 ili noviji.

```
npm install
npm run preuzmi   # preuzima cenovnike lanaca u izvor/
npm run baza      # pravi web/podaci/
npm test
npm start         # http://localhost:3000
```

## Kako radi

```
cenovnici lanaca (CSV, oko 70 MB)
   -> skripte/preuzmi.js        preuzimanje, tri pokušaja, stari fajl ostaje ako novi nije dobar
   -> skripte/napravi-bazu.js   čišćenje, količine, vrste, spajanje po barkodu
   -> web/podaci/*.json         oko 0,8 MB kompresovano
   -> web/                      pretraga i računanje u pregledaču kupca
```

| Fajl | Posao |
| --- | --- |
| `src/izvori.js` | Spisak lanaca i radnji. Novi lanac se dodaje ovde. |
| `src/citac.js` | Čita i proverava red cenovnika, uključujući rok sniženja. |
| `src/kolicina.js` | Izvlači količinu iz naziva: „6x1,5l“, „10/1“, „ca. 400g“. |
| `src/vrste.js` | Pravila za vrste („sveže mleko“, „pileći file“) koje omogućavaju „bilo koje“ i zamene. |
| `web/korpa.js` | Računanje spiska, redosled radnji i ušteda. |
| `web/pretraga.js` | Pretraga bez kvačica, na ćirilici i latinici. |
| `web/app.js` | Ekran. |

## Sajt i dnevne cene

`.github/workflows/sajt.yml` dva puta dnevno preuzima cenovnike, pravi bazu, pušta testove i objavljuje sajt na GitHub Pages. Isto radi posle svake izmene koda.

- Objava staje ako je cenovnik stariji od pet dana, ako radnja izgubi više od 40% proizvoda ili ako se cene odjednom promene više od 35%. Na sajtu tada ostaju prethodne cene, a GitHub šalje mejl.
- Posao nema nijednu lozinku i ima samo dozvolu da objavi sajt.
- GitHub gasi zakazane poslove u javnom repozitorijumu posle 60 dana bez izmene koda. Uključuje se ponovo na kartici Actions. Sajt upozorava kupca kada su cene starije od tri dana.

## Odluke i razlozi

- **Nema servera ni baze podataka.** Sajt su samo fajlovi. Jeftinije je, brže i nema šta da se hakuje na serveru. Server će biti potreban tek za naloge ili deljenje spiska između uređaja.
- **Spisak ostaje kod kupca**, u njegovom pregledaču. Ne skupljamo lične podatke.
- **Radnja sa nepotpunim spiskom ne može da pobedi**, a ušteda se računa samo prema radnjama kojima nedostaju iste stavke.
- **Zamena je uvek označena** i može da se isključi.

## Bezbednost

- Nazivi iz cenovnika se prikazuju kao običan tekst, nikad kao HTML. Test proverava da u kodu nema `innerHTML`.
- `Content-Security-Policy` dozvoljava samo naše fajlove. Zaglavlja su u `web/_headers` i `skripte/server.js`.
- Sačuvani spisak se proverava pri učitavanju.
- Jedina spoljna biblioteka je `csv-parse` i ne stiže do kupca.
- Ako cenovnik stigne nepotpun, pravljenje baze staje i ostaju prethodne cene.

## Poznata ograničenja

- Cene su po formatu radnje (na primer sve radnje Maxi), a ne po pojedinačnom objektu.
- Vrste se prepoznaju po nazivu, pa pojedini proizvodi mogu da budu pogrešno svrstani. Ispravka je red u `src/vrste.js`.
- Pod „bilo koje“ se ne razlikuju kvalitet i klasa, na primer jaja S i L.
