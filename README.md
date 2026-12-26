# Najjeftinija korpa

"The cheapest basket": a shopper in Serbia types a grocery list, picks exact products or "any" milk, bread and so on, and sees which store sells the whole list for the least money.

Live site: https://sasabuss.github.io/najjeftinija-korpa/

Code, comments and commits are in English. Text that shoppers see is in Serbian.

## Getting started

You need Node.js 22 or newer.

```
npm install
npm run download    # downloads the chains' price lists into raw/
npm run build:data  # builds web/data/
npm test
npm start           # http://localhost:3000
```

## How it works

```
price lists from the chains (CSV, about 110 MB)
   -> scripts/download.js        three attempts; the old file stays if the new one is not valid
   -> scripts/build-catalog.js   cleanup, quantities, types, merging by barcode
   -> web/data/*.json            about 1.5 MB compressed
   -> web/                       search and basket maths in the shopper's browser
```

| File | Purpose |
| --- | --- |
| `src/sources.js` | Chains and stores. New chains are added here. |
| `src/price-list.js` | Reads and validates price list rows, including sale periods. |
| `src/quantity.js` | Extracts the quantity from a name: "6x1,5l", "10/1", "ca. 400g". |
| `src/types.js` | Rules for grocery types (fresh milk, chicken breast) that power "any brand" and substitutes. |
| `src/checks.js` | Compares new prices with the live site before publishing. |
| `web/basket.js` | Basket maths, store ranking and savings. |
| `web/search.js` | Search that ignores diacritics and accepts Cyrillic and Latin. |
| `web/pdf.js` | The shopping list as a PDF, loaded only on demand. |
| `web/app.js` | The user interface. |

## Publishing and daily prices

`.github/workflows/publish.yml` runs twice a day and after every change on `main`. It downloads the price lists, builds the catalog, runs the tests and publishes to GitHub Pages. `.github/workflows/tests.yml` runs the tests on every pull request.

- Publishing stops if a price list is older than five days, if a store loses more than 40% of its products, or if prices suddenly shift by more than 35%. The site then keeps the previous prices and GitHub sends an email.
- Smaller chains are marked `optional`. If their price list cannot be downloaded, is incomplete or is older than five days, the site is published without that chain, and it returns on its own once the list is fine.
- The job holds no passwords and may only publish the site.
- GitHub disables scheduled jobs in a public repository after 60 days without activity. They can be enabled again on the Actions tab. The site warns shoppers when prices are more than three days old.

## Decisions

- **No server and no database.** The site is only files. That is cheaper, faster and leaves no server to attack. A server becomes necessary only for accounts or for sharing lists between devices.
- **The list stays with the shopper**, in their browser. We collect no personal data.
- **A store with an incomplete basket cannot win**, and savings are measured only against stores missing the same items.
- **Substitutes are always marked** and can be turned off.

## Security

- Names from price lists are shown as plain text, never as HTML. A test checks that the code has no `innerHTML`.
- `Content-Security-Policy` allows only our own files. The headers live in `web/_headers` and `scripts/server.js`.
- A stored list is validated when it is loaded.
- There are two external libraries. `csv-parse` never reaches the shopper. `jspdf` is served from our own site and loads only when someone downloads the list.

## Known limits

- The app covers the grocery chains on data.gov.rs with stores in Niš: Lidl, Idea, Roda, Mercator, Maxi, Mega Maxi, Gomex, Aman, Zlatan trag, Leon, Rič, Tekijanka, Čutura, Mere, Svetofor and Metro. DIS has stores in Niš but was not in the portal's price list search on 26 December 2026.
- Some chains leave goods out of their lists, for example Zlatan trag and Rič publish almost no loose fruit and vegetables.
- Prices are per store format (for example all Maxi stores), not per individual shop.
- Types are recognised by name, so some products may be misclassified. The fix is a line in `src/types.js`.
- "Any" does not distinguish quality or class, for example size S and L eggs.
