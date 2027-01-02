# Najjeftinija korpa

"The cheapest basket": a shopper in Serbia types a grocery list, picks exact products or "any" milk, bread and so on, and sees which store sells the whole list for the least money.

Live site: https://sasabuss.github.io/najjeftinija-korpa/

Code, comments and commits are in English. Text that shoppers see is in Serbian.

## Getting started

You need Node.js 22 or newer.

```
npm install
npm run download    # downloads the chains' price lists into raw/
npm run build:pictures  # optional: small product pictures in web/pictures/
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
| `src/shops.json` | Addresses and coordinates of the shops in Niš, edited by hand. |
| `web/shops.js` | Distances, and which chains have a shop nearby. |
| `src/pictures.js` | Chooses the front photo and its crop, and lists photos to hide. |
| `src/pictures.json` | Which photo belongs to which barcode. Made by `scripts/find-pictures.js`, not by hand. |
| `web/pdf.js` | The shopping list as a PDF, loaded only on demand. |
| `web/app.js` | The user interface. |

## Publishing and daily prices

`.github/workflows/publish.yml` runs twice a day and after every change on `main`. It downloads the price lists, builds the catalog, runs the tests and publishes to GitHub Pages. `.github/workflows/tests.yml` runs the tests on every pull request.

- Publishing stops if a price list is older than five days, if a store loses more than 40% of its products, or if prices suddenly shift by more than 35%. The site then keeps the previous prices and GitHub sends an email.
- Smaller chains are marked `optional`. If their price list cannot be downloaded, is incomplete or is older than five days, its last good price list is used for up to five days, and the site shows its date. After that the site is published without that chain, and it returns on its own once the list is fine.
- The job holds no passwords and may only publish the site.
- GitHub disables scheduled jobs in a public repository after 60 days without activity. They can be enabled again on the Actions tab. The site warns shoppers when prices are more than three days old.

## Product pictures

Photos come from [Open Food Facts](https://world.openfoodfacts.org), matched by barcode, under CC BY-SA 3.0. The footer names the source and the licence, and that must stay.

- `scripts/build-pictures.js` downloads each photo from the project's public bucket, applies the contributor's crop and saves a picture of about 3 KB. Publishing keeps the finished pictures in the GitHub Actions cache.
- Shoppers load pictures from our own site, so nobody else learns what they look at. Only pictures on the screen are loaded.
- A product without a picture shows its first letter. If pictures cannot be made, the site is published without them.
- To hide a bad photo, add its barcode to `HIDDEN` in `src/pictures.js`. To pick up new photos, run `scripts/find-pictures.js` (the steps are at its top).

## Decisions

- **No server and no database.** The site is only files. That is cheaper, faster and leaves no server to attack. A server becomes necessary only for accounts or for sharing lists between devices.
- **The list stays with the shopper**, in their browser. We collect no personal data.
- **The location stays there too.** The browser asks for permission when the page opens, unless the shopper chose "Zaboravi lokaciju". The position is rounded to about 100 m and is never sent anywhere. Distances are worked out on the device, in a straight line.
- **A chosen shop limits the search, not the comparison.** The whole list is still compared with every chain that has a shop within the radius.
- **A store with an incomplete basket cannot win**, and savings are measured only against stores missing the same items.
- **Substitutes are always marked** and can be turned off.

## Security

- Names from price lists are shown as plain text, never as HTML. A test checks that the code has no `innerHTML`.
- `Content-Security-Policy` allows only our own files. The headers live in `web/_headers` and `scripts/server.js`.
- A stored list is validated when it is loaded.
- There are three external libraries. `csv-parse` and `sharp` (pictures) never reach the shopper. `jspdf` is served from our own site and loads only when someone downloads the list.

## Known limits

- About one product in five has a picture. Loose fruit, vegetables and fresh meat almost never do. Photos are taken by volunteers, so some are poor or show older packaging.
- The app covers the grocery chains on data.gov.rs with stores in Niš: Lidl, Idea, Roda, Mercator, Maxi, Mega Maxi, Gomex, Aman, Zlatan trag, Leon, Rič, Tekijanka, Čutura, Mere, Svetofor and Metro. DIS has stores in Niš but was not in the portal's price list search on 26 December 2026.
- Some chains leave goods out of their lists, for example Zlatan trag and Rič publish almost no loose fruit and vegetables.
- Prices are per store format (for example all Maxi stores), not per individual shop.
- Shop locations cover only Niš, and a shop that opens or closes must be changed in `src/shops.json`. Mercator has no shop in Niš on its owner's official list, so it is left out of nearby comparisons. One Zlatan trag shop (Somborski bulevar 83A) is missing because its address could not be located.
- Shops marked `approx` have no house number, so they sit in the middle of their street. Addresses come from the chains' own sites and lists, mojkatalog.rs (Leon, Gomex) and local news (Čutura, Gomex); coordinates come from Overture Maps (release 2026-12-16).
- Types are recognised by name, so some products may be misclassified. The fix is a line in `src/types.js`.
- "Any" does not distinguish quality or class, for example size S and L eggs.
