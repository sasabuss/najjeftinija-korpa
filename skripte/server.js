// Lokalni server za probu: npm start, pa http://localhost:3000
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { gzip } from "node:zlib";

const KOREN = fileURLToPath(new URL("../web/", import.meta.url));
const TIPOVI = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".woff2": "font/woff2" };

// Ista zaglavlja su i u web/_headers, za pravi hosting.
export const BEZBEDNOST = {
	"Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
	"X-Content-Type-Options": "nosniff",
	"Referrer-Policy": "no-referrer",
	"Permissions-Policy": "camera=(), microphone=(), geolocation=()",
	"Cross-Origin-Opener-Policy": "same-origin",
};

export const server = createServer(async (zahtev, odgovor) => {
	const kraj = (kod, telo = "", zaglavlja = {}) => odgovor.writeHead(kod, { ...BEZBEDNOST, ...zaglavlja }).end(zahtev.method === "HEAD" ? undefined : telo);
	if (zahtev.method !== "GET" && zahtev.method !== "HEAD") return kraj(405, "", { Allow: "GET, HEAD" });
	let putanja;
	try {
		putanja = normalize(join(KOREN, decodeURIComponent(new URL(zahtev.url, "http://x").pathname)));
	} catch {
		return kraj(400);
	}
	if (putanja.endsWith(sep)) putanja += "index.html";
	const tip = TIPOVI[extname(putanja)];
	// Služe se samo poznate vrste fajlova iz foldera web/.
	if (!putanja.startsWith(KOREN) || !tip) return kraj(404, "Nije nađeno");
	try {
		const sadrzaj = await readFile(putanja);
		const sabij = !putanja.endsWith(".woff2") && /\bgzip\b/.test(zahtev.headers["accept-encoding"] ?? "");
		kraj(200, sabij ? await promisify(gzip)(sadrzaj) : sadrzaj, { "Content-Type": tip, "Cache-Control": "no-cache", Vary: "Accept-Encoding", ...(sabij && { "Content-Encoding": "gzip" }) });
	} catch {
		kraj(404, "Nije nađeno");
	}
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const port = Number(process.env.PORT ?? 3000);
	server.listen(port, "127.0.0.1", () => console.log(`Aplikacija: http://localhost:${port}`));
}
