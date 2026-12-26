// Pravi folder sajt/ za objavu. GitHub Pages ne podržava zaglavlja iz _headers,
// pa se bezbednosna pravila upisuju u samu stranicu.
import { cp, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { BEZBEDNOST } from "./server.js";

const web = fileURLToPath(new URL("../web/", import.meta.url));
const sajt = fileURLToPath(new URL("../sajt/", import.meta.url));
await rm(sajt, { recursive: true, force: true });
await cp(web, sajt, { recursive: true, filter: (f) => !f.endsWith("_headers") });

const oznaka = '<meta charset="utf-8">';
const html = await readFile(`${sajt}index.html`, "utf8");
if (html.split(oznaka).length !== 2) throw new Error("index.html nema očekivani početak");
// frame-ancestors radi samo kao zaglavlje, u stranici ga pregledač ne priznaje.
const pravila = BEZBEDNOST["Content-Security-Policy"].replace(/; frame-ancestors [^;]+/, "");
// Dok traje proba, pretraživači ne treba da prikazuju sajt.
await writeFile(`${sajt}index.html`, html.replace(oznaka, `${oznaka}\n<meta http-equiv="Content-Security-Policy" content="${pravila}">\n<meta name="robots" content="noindex">`));
console.log("Folder sajt/ je spreman.");
