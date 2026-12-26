import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { jsPDF } from "jspdf";
import { drawList } from "../web/pdf.js";

const font = (weight) => readFileSync(new URL(`../web/fonts/barlow-pdf-${weight}.ttf`, import.meta.url)).toString("base64");
const fonts = { regular: font(400), bold: font(600) };
const empty = { date: "26. 12. 2026.", lines: [], missing: [], pending: [], others: [] };

/** Records every text that is drawn, together with its page and height. */
function draw(content) {
	const drawn = [];
	class Recorder extends jsPDF {
		constructor(options) {
			super(options);
			const text = this.text;
			this.text = (value, x, y, ...rest) => {
				drawn.push({ value, y, page: this.getNumberOfPages() });
				return text.call(this, value, x, y, ...rest);
			};
		}
	}
	const doc = drawList(Recorder, fonts, content);
	return { doc, drawn, values: drawn.map((d) => d.value) };
}

test("the PDF has everything needed in the store", () => {
	const { doc, values } = draw({ ...empty, store: "Lidl", total: "300,00 din", savings: "Štediš 10,00 din u odnosu na Idea", lines: [{ label: "2 × Sveže mleko, 1 l", note: "Mleko sveže 1l", cost: "240,00 din" }], missing: ["1 × Kajmak"], pending: ["sir"], others: [{ store: "Idea", total: "310,00 din", note: "nema 1 stavku" }] });
	for (const text of ["Lidl", "300,00 din", "2 × Sveže mleko, 1 l", "Mleko sveže 1l", "240,00 din", "Lidl nema", "1 × Kajmak", "sir", "Idea (nema 1 stavku)"]) assert.ok(values.includes(text), text);
	assert.match(Buffer.from(doc.output("arraybuffer")).toString("latin1"), /^%PDF-/);
});

test("a long list continues on new pages and stays inside them", () => {
	const lines = Array.from({ length: 100 }, (_, i) => ({ label: `1 × Proizvod ${i} ${"dugačak naziv ".repeat(i % 12)}`, note: "Napomena", cost: "1.234,00 din" }));
	const { doc, drawn } = draw({ ...empty, store: "Maxi", total: "1,00 din", lines });
	assert.ok(doc.getNumberOfPages() > 3);
	assert.ok(drawn.every((d) => d.y > 10 && d.y < 287));
	assert.equal(drawn.filter((d) => d.value === "Napomena").length, 100);
});

test("a list with nothing chosen yet can still be downloaded", () => {
	assert.ok(draw({ ...empty, pending: ["mleko"] }).values.includes("mleko"));
});
