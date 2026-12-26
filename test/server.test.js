import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { request } from "node:http";
import { after, before, test } from "node:test";
import { BEZBEDNOST, server } from "../skripte/server.js";

let port;
before(() => new Promise((r) => server.listen(0, "127.0.0.1", () => { port = server.address().port; r(); })));
after(() => server.close());

const trazi = (path, method = "GET") => new Promise((r, x) => request({ port, path, method, host: "127.0.0.1" }, (o) => { o.resume(); o.on("end", () => r(o)); }).on("error", x).end());

test("stranica stiže sa bezbednosnim zaglavljima", async () => {
	const o = await trazi("/");
	assert.equal(o.statusCode, 200);
	for (const [k, v] of Object.entries(BEZBEDNOST)) assert.equal(o.headers[k.toLowerCase()], v);
});

test("fajlovi van foldera web nisu dostupni", async () => {
	for (const p of ["/../package.json", "/%2e%2e/package.json", "/..%2f..%2fpackage.json", "/..%5cpackage.json", "/_headers", "/nema.js", "/%00.js"]) assert.equal((await trazi(p)).statusCode, 404, p);
	assert.equal((await trazi("/%E0%A4%A")).statusCode, 400);
	assert.equal((await trazi("/", "POST")).statusCode, 405);
});

test("pravi hosting dobija ista zaglavlja kao lokalni server", () => {
	const h = readFileSync(new URL("../web/_headers", import.meta.url), "utf8");
	for (const [k, v] of Object.entries(BEZBEDNOST)) assert.ok(h.includes(`${k}: ${v}`), k);
});

test("kod nigde ne ubacuje HTML iz podataka", () => {
	for (const f of ["app.js", "korpa.js", "pretraga.js"]) assert.doesNotMatch(readFileSync(new URL(`../web/${f}`, import.meta.url), "utf8"), /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/);
});
