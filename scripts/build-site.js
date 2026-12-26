// Builds dist/ for publishing. GitHub Pages does not support the headers in _headers,
// so the security policy is written into the page itself.
import { cp, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { SECURITY_HEADERS } from "./server.js";

const webDir = fileURLToPath(new URL("../web/", import.meta.url));
const outDir = fileURLToPath(new URL("../dist/", import.meta.url));
await rm(outDir, { recursive: true, force: true });
await cp(webDir, outDir, { recursive: true, filter: (f) => !f.endsWith("_headers") });

const tag = '<meta charset="utf-8">';
const html = await readFile(`${outDir}index.html`, "utf8");
if (html.split(tag).length !== 2) throw new Error("index.html does not start as expected");
// frame-ancestors works only as a header; browsers ignore it inside a page.
const policy = SECURITY_HEADERS["Content-Security-Policy"].replace(/; frame-ancestors [^;]+/, "");
// Keep search engines away during the test phase.
await writeFile(`${outDir}index.html`, html.replace(tag, `${tag}\n<meta http-equiv="Content-Security-Policy" content="${policy}">\n<meta name="robots" content="noindex">`));
console.log("dist/ is ready.");
