// Product pictures come from Open Food Facts (CC BY-SA). src/pictures.json says which photo belongs to which barcode.

const BUCKET = "https://openfoodfacts-images.s3.eu-west-3.amazonaws.com/data";

// A package sold in Serbia most likely has its front photographed in one of these languages.
const LANGUAGES = ["sr", "hr", "bs", "sl", "mk", "en", "de"];

// Barcodes whose photo is wrong or unsuitable. They stay without a picture even after pictures.json is rebuilt.
export const HIDDEN = new Set([]);

/** "8600498179413" becomes "860/049/817/9413"; shorter barcodes are padded with zeros, as in the bucket. */
const folder = (barcode) => barcode.padStart(13, "0").replace(/^(.{3})(.{3})(.{3})(.+)$/, "$1/$2/$3/$4");

export const photoUrl = (barcode, photo) => `${BUCKET}/${folder(barcode)}/${photo}.400.jpg`;

/** Open Food Facts has two layouts: { front_sr: {...} } and the newer { selected: { front: { sr: {...} } } }. */
function frontsByLanguage(images) {
	if (images?.selected) return images.selected.front ?? {};
	return Object.fromEntries(Object.entries(images ?? {}).filter(([k]) => k.startsWith("front_")).map(([k, v]) => [k.slice(6), v]));
}

const MAX_SHAPE = 8;
const toThousandths = (x) => Math.round(Math.min(1, Math.max(0, x)) * 1000);

/** Width and height that the crop was measured on: the original photo, or its version of at most 400 px. */
function cropBase(images, photo, measuredOn, angle) {
	const sizes = (images.uploaded?.[photo] ?? images[photo])?.sizes;
	const size = sizes?.[measuredOn === "full" ? "full" : "400"];
	if (!(size?.w > 0 && size?.h > 0)) return null;
	return angle % 180 ? [size.h, size.w] : [size.w, size.h];
}

/**
 * Picks the photo of the front of the package, with the rotation and crop that its contributor chose.
 * Uncropped photos often show hands, floors and other products, so a photo whose crop is unclear is skipped.
 * Returns [photo] or [photo, angle, left, top, right, bottom], with the edges in thousandths, or null.
 */
export function pickFront(images) {
	const fronts = frontsByLanguage(images);
	const language = [...LANGUAGES, ...Object.keys(fronts)].find((l) => fronts[l]?.imgid);
	if (!language) return null;
	const front = { ...fronts[language], ...fronts[language].generation };
	const photo = Number(front.imgid);
	if (!Number.isInteger(photo) || photo < 1) return null;
	const angle = (((Number(front.angle) || 0) % 360) + 360) % 360;
	if (angle % 90) return null;

	const [x1, y1, x2, y2] = [front.x1, front.y1, front.x2, front.y2].map((x) => Number(x) || 0);
	if (x2 <= x1 || y2 <= y1) return angle ? [photo, angle, 0, 0, 1000, 1000] : [photo];
	const base = cropBase(images, photo, front.coordinates_image_size, angle);
	if (!base) return null;
	const box = [x1 / base[0], y1 / base[1], x2 / base[0], y2 / base[1]];
	// Edges far outside the photo mean that the crop was measured on some other size.
	if (box.some((x) => x < -0.05 || x > 1.05)) return null;
	// A strip this thin is a slip of the finger, not a package.
	const shape = (x2 - x1) / (y2 - y1);
	if (shape > MAX_SHAPE || shape < 1 / MAX_SHAPE) return null;
	return [photo, angle, ...box.map(toThousandths)];
}
