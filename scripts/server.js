// Local test server: npm start, then http://localhost:3000
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { gzip } from "node:zlib";

const WEB_ROOT = fileURLToPath(new URL("../web/", import.meta.url));
const MIME_TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".woff2": "font/woff2", ".ttf": "font/ttf", ".webp": "image/webp" };

// The same headers are in web/_headers, for hosts that support them.
export const SECURITY_HEADERS = {
	"Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
	"X-Content-Type-Options": "nosniff",
	"Referrer-Policy": "no-referrer",
	"Permissions-Policy": "camera=(), microphone=(), geolocation=(self)",
	"Cross-Origin-Opener-Policy": "same-origin",
};

export const server = createServer(async (req, response) => {
	const respond = (code, payload = "", extraHeaders = {}) => response.writeHead(code, { ...SECURITY_HEADERS, ...extraHeaders }).end(req.method === "HEAD" ? undefined : payload);
	if (req.method !== "GET" && req.method !== "HEAD") return respond(405, "", { Allow: "GET, HEAD" });
	let filePath;
	try {
		filePath = normalize(join(WEB_ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname)));
	} catch {
		return respond(400);
	}
	if (filePath.endsWith(sep)) filePath += "index.html";
	const mimeType = MIME_TYPES[extname(filePath)];
	// Only known file types from web/ are served.
	if (!filePath.startsWith(WEB_ROOT) || !mimeType) return respond(404, "Not found");
	try {
		const content = await readFile(filePath);
		const compress = !/\.(woff2|webp)$/.test(filePath) && /\bgzip\b/.test(req.headers["accept-encoding"] ?? "");
		respond(200, compress ? await promisify(gzip)(content) : content, { "Content-Type": mimeType, "Cache-Control": "no-cache", Vary: "Accept-Encoding", ...(compress && { "Content-Encoding": "gzip" }) });
	} catch {
		respond(404, "Not found");
	}
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const port = Number(process.env.PORT ?? 3000);
	server.listen(port, "127.0.0.1", () => console.log(`App: http://localhost:${port}`));
}
