import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildCatalog, forBrowser } from "../src/catalog.js";

const TODAY = "2026-12-26";
const COCA_COLA = "5449000000286";
const line = ({ name = "Coca Cola 0,33l", barcode = COCA_COLA, unit = "kom", format, date = "26-12-2026", price = "90", unitPrice = "272.73" }) =>
	["2", "Pića", name, "Coca Cola", barcode, unit, format, date, price, unitPrice, "", "", "", "20", "VAZECI_CENOVNIK"].join(";");
const source = (id, options) => ({ id, formats: { [id]: id }, minRows: 1, ...options });

async function build(t, sources, files) {
	const dir = await mkdtemp(join(tmpdir(), "catalog-"));
	t.after(() => rm(dir, { recursive: true }));
	for (const [id, lines] of Object.entries(files)) await writeFile(join(dir, id), lines.join("\n"));
	return buildCatalog(sources, (s) => join(dir, s.id), TODAY);
}

test("a missing, short or stale optional price list only leaves that chain out", async (t) => {
	const optional = { optional: true };
	const sources = [source("lidl"), source("gomex", optional), source("aman", { ...optional, minRows: 2 }), source("leon", optional), source("ric", optional)];
	const catalog = await build(t, sources, {
		lidl: [line({ format: "lidl" })],
		aman: [line({ format: "aman" })],
		leon: [line({ format: "leon", date: "01-12-2026" })],
		ric: [line({ format: "ric", price: "80" })],
	});
	assert.equal(catalog.skipped.length, 3);
	const { info, rows } = forBrowser(catalog);
	assert.deepEqual(info.stores.map((s) => s.id), ["lidl", "ric"]);
	assert.deepEqual(rows[0].at(-1), [[0, 90], [1, 80]]);
	assert.deepEqual(forBrowser(catalog, (key) => key === COCA_COLA).rows[0].slice(-2), [[[0, 90], [1, 80]], 1]);
});

test("every store carries the date of its own price list", async (t) => {
	const { info } = forBrowser(await build(t, [source("lidl"), source("leon", { optional: true })], {
		lidl: [line({ format: "lidl" })],
		leon: [line({ format: "leon", date: "22-12-2026" })],
	}));
	assert.equal(info.date, TODAY);
	assert.deepEqual(info.stores.map((s) => s.date), [TODAY, "2026-12-22"]);
});

test("a problem with a main price list stops the build", async (t) => {
	await assert.rejects(build(t, [source("lidl", { minRows: 2 })], { lidl: [line({ format: "lidl" })] }), /only 1 current prices/);
});

test("a can and a box of 24 cans with the same barcode stay separate", async (t) => {
	const sources = [source("lidl"), source("gomex"), source("metro", { multipacks: true }), source("aman")];
	const { list } = await build(t, sources, {
		lidl: [line({ format: "lidl" })],
		gomex: [line({ format: "gomex", price: "95", unitPrice: "287.88" })],
		metro: [line({ format: "metro", price: "2160", unitPrice: "272.73" })],
		aman: [line({ format: "aman", name: "Coca Cola kutija", price: "2100", unitPrice: "2100" })],
	});
	assert.deepEqual(list.map((p) => Object.keys(p.prices)).sort(), [["aman"], ["lidl", "gomex"], ["metro"]]);
});
