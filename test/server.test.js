import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { request } from "node:http";
import { after, before, test } from "node:test";
import { SECURITY_HEADERS, server } from "../scripts/server.js";

let port;
before(() => new Promise((r) => server.listen(0, "127.0.0.1", () => { port = server.address().port; r(); })));
after(() => server.close());

const fetchPath = (path, method = "GET") => new Promise((r, x) => request({ port, path, method, host: "127.0.0.1" }, (o) => { o.resume(); o.on("end", () => r(o)); }).on("error", x).end());

test("the page is served with security headers", async () => {
	const o = await fetchPath("/");
	assert.equal(o.statusCode, 200);
	for (const [k, v] of Object.entries(SECURITY_HEADERS)) assert.equal(o.headers[k.toLowerCase()], v);
});

test("files outside web/ are not reachable", async () => {
	for (const p of ["/../package.json", "/%2e%2e/package.json", "/..%2f..%2fpackage.json", "/..%5cpackage.json", "/_headers", "/missing.js", "/%00.js"]) assert.equal((await fetchPath(p)).statusCode, 404, p);
	assert.equal((await fetchPath("/%E0%A4%A")).statusCode, 400);
	assert.equal((await fetchPath("/", "POST")).statusCode, 405);
});

test("hosting gets the same headers as the local server", () => {
	const h = readFileSync(new URL("../web/_headers", import.meta.url), "utf8");
	for (const [k, v] of Object.entries(SECURITY_HEADERS)) assert.ok(h.includes(`${k}: ${v}`), k);
});

test("the code never inserts HTML from data", () => {
	for (const f of ["app.js", "basket.js", "pdf.js", "search.js", "shops.js", "text.js"]) assert.doesNotMatch(readFileSync(new URL(`../web/${f}`, import.meta.url), "utf8"), /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/);
});
