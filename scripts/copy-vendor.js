// Copies browser libraries from node_modules into web/vendor/, so versions live only in package.json.
import { copyFile, mkdir } from "node:fs/promises";

const vendor = new URL("../web/vendor/", import.meta.url);
await mkdir(vendor, { recursive: true });
await copyFile(new URL("../node_modules/jspdf/dist/jspdf.umd.min.js", import.meta.url), new URL("jspdf.js", vendor));
