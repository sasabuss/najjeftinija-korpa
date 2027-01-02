// Draws the shopping list as a PDF. Loaded only when a shopper asks for the file.

const PAGE = { width: 210, height: 297, margin: 18 };
const RIGHT = PAGE.width - PAGE.margin;
const TEXT_LEFT = PAGE.margin + 8;
const PRICE_WIDTH = 32;
const COLOR = { text: "#26332e", muted: "#5a6b64", line: "#dbe4de", accent: "#2f6654" };

/**
 * "content" holds text that is already formatted:
 * { date, store, address, total, savings, lines: [{ label, note, cost }], missing, pending, others: [{ store, total, note }] }
 * "fonts" are { regular, bold } as base64, because the fonts built into PDF have no č, ć or đ.
 */
export function drawList(jsPDF, fonts, content) {
	const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
	for (const [style, data] of [["normal", fonts.regular], ["bold", fonts.bold]]) {
		doc.addFileToVFS(`barlow-${style}.ttf`, data);
		doc.addFont(`barlow-${style}.ttf`, "Barlow", style);
	}
	doc.setProperties({ title: `Spisak za kupovinu, ${content.date}` });
	doc.setLineWidth(0.3);

	let y = PAGE.margin + 4;
	const write = (text, x, size, { style = "normal", color = COLOR.text, align = "left" } = {}) => {
		doc.setFont("Barlow", style).setFontSize(size).setTextColor(color).text(text, x, y, { align });
	};
	const makeRoom = (height) => {
		if (y + height <= PAGE.height - PAGE.margin) return;
		doc.addPage();
		y = PAGE.margin + 4;
	};
	const wrap = (text, size, width, style = "normal") => doc.setFont("Barlow", style).setFontSize(size).splitTextToSize(text, width);

	const heading = (text) => {
		makeRoom(24);
		y += 6;
		write(text, PAGE.margin, 13, { style: "bold", color: COLOR.accent });
		y += 7;
	};
	const item = ({ label, note, cost }) => {
		const labelRows = wrap(label, 12, RIGHT - TEXT_LEFT - PRICE_WIDTH, "bold");
		const noteRows = note ? wrap(note, 10, RIGHT - TEXT_LEFT - PRICE_WIDTH) : [];
		makeRoom(labelRows.length * 5.2 + noteRows.length * 4.4 + 4);
		doc.setDrawColor(COLOR.muted).rect(PAGE.margin, y - 3.6, 4.2, 4.2);
		if (cost) write(cost, RIGHT, 12, { style: "bold", align: "right" });
		for (const row of labelRows) { write(row, TEXT_LEFT, 12, { style: "bold" }); y += 5.2; }
		for (const row of noteRows) { write(row, TEXT_LEFT, 10, { color: COLOR.muted }); y += 4.4; }
		doc.setDrawColor(COLOR.line).line(PAGE.margin, y - 1.6, RIGHT, y - 1.6);
		y += 4;
	};

	write("Spisak za kupovinu", PAGE.margin, 22, { style: "bold" });
	write(content.date, RIGHT, 11, { color: COLOR.muted, align: "right" });
	y += 11;
	if (content.store) {
		write(content.store, PAGE.margin, 17, { style: "bold", color: COLOR.accent });
		write(content.total, RIGHT, 17, { style: "bold", align: "right" });
		y += 6;
		if (content.address) { write(content.address, PAGE.margin, 11, { color: COLOR.muted }); y += 5; }
		if (content.savings) write(content.savings, PAGE.margin, 11, { color: COLOR.muted });
		y += 10;
	}
	content.lines.forEach(item);
	if (content.missing.length) {
		heading(`${content.store} nema`);
		for (const label of content.missing) item({ label });
	}
	if (content.pending.length) {
		heading("Još nije izabran proizvod");
		for (const label of content.pending) item({ label });
	}
	if (content.others.length) {
		heading("Isti spisak u drugim radnjama");
		for (const { store, total, note } of content.others) {
			makeRoom(6);
			write(note ? `${store} (${note})` : store, PAGE.margin, 11);
			write(total, RIGHT, 11, { align: "right" });
			y += 6;
		}
	}
	makeRoom(8);
	y += 4;
	write("Cene su iz zvaničnih cenovnika. Na kasi mogu da se razlikuju.", PAGE.margin, 9, { color: COLOR.muted });
	return doc;
}

async function loadFont(path) {
	const response = await fetch(path);
	if (!response.ok) throw new Error(`${path}: ${response.status}`);
	let binary = "";
	for (const byte of new Uint8Array(await response.arrayBuffer())) binary += String.fromCharCode(byte);
	return btoa(binary);
}

export async function createListPdf(content) {
	const [regular, bold] = await Promise.all([loadFont("fonts/barlow-pdf-400.ttf"), loadFont("fonts/barlow-pdf-600.ttf"), import("./vendor/jspdf.js")]);
	return drawList(globalThis.jspdf.jsPDF, { regular, bold }, content).output("blob");
}
