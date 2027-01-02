import { calculateBasket, cheapestOfType, FIELD, packsNeeded, prepareCatalog, currentPrice } from "./basket.js";
import { buildIndex, isSoldIn, lastItem, searchProducts, searchTypes, splitList, suggest, withoutLastItem } from "./search.js";
import { byDistance, CITY_CENTER, distanceKm, mapLink, nearbyStores, RADII_KM, readPlace, roundPosition, shopId } from "./shops.js";

const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "basket-v1";
const PLACE_KEY = "place-v1";
const MAX_ITEMS = 100;
const PAGE_SIZE = 40;
const QUICK_ADD = ["milk-uht", "bread-white", "eggs", "yogurt", "sunflower-oil", "sugar", "coffee", "chicken-breast", "potatoes", "bananas"];
const EXAMPLE_LIST = [["milk-uht", 2], ["bread-white", 2], ["eggs", 1], ["yogurt", 1], ["sunflower-oil", 1], ["chicken-breast", 1], ["coffee", 1]];

/** Creates an element. Price list text always goes through textContent, never HTML, so it cannot inject code. */
function el(tag, props = {}, ...children) {
	const e = document.createElement(tag);
	for (const [k, v] of Object.entries(props)) {
		if (k === "onClick") e.addEventListener("click", v);
		else if (k.startsWith("aria-")) e.setAttribute(k, v);
		else e[k] = v;
	}
	e.append(...children.filter((d) => d !== null && d !== undefined && d !== false));
	return e;
}

const priceFormat = new Intl.NumberFormat("sr-Latn-RS", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const shortFormat = new Intl.NumberFormat("sr-Latn-RS", { maximumFractionDigits: 3 });
const formatMoney = (x) => `${priceFormat.format(x)} din`;
const twoDigits = (x) => String(x).padStart(2, "0");
const current = new Date();
const today = `${current.getFullYear()}-${twoDigits(current.getMonth() + 1)}-${twoDigits(current.getDate())}`;
const formatDate = (d) => d.split("-").reverse().map(Number).join(". ") + ".";

function formatQuantity(qty, unit) {
	if (!qty) return "";
	if (unit === "kg" && qty < 1) return `${shortFormat.format(qty * 1000)} g`;
	if (unit === "l" && qty < 1) return `${shortFormat.format(qty * 1000)} ml`;
	return `${shortFormat.format(qty)} ${unit}`;
}

/** Serbian plural forms: 1 radnja, 2 radnje, 5 radnji. */
function plural(n, one, few, many) {
	const d = n % 10;
	const s = n % 100;
	if (d === 1 && s !== 11) return `${n} ${one}`;
	return d >= 2 && d <= 4 && (s < 12 || s > 14) ? `${n} ${few}` : `${n} ${many}`;
}

let catalog;
let index;
let state = { items: [], allowSubstitutes: true, isExample: false };
let removed = null;
let picker = null; // { id, type, qty, brand, shown, everywhere }
let place = { origin: null, radius: 0, declined: false, shop: null };

/* ---------- Keeping the list in the browser ---------- */

const nextId = () => Math.max(0, ...state.items.map((s) => s.id)) + 1;

/** Stored data can be old or corrupted, so every item is validated. */
function isValidItem(s) {
	if (!s || !Number.isInteger(s.id) || !(s.n > 0 && s.n <= 99)) return false;
	if (s.kind === "product") return catalog.byKey.has(s.k);
	if (s.kind === "type") return catalog.typeIndexById.has(s.v) && s.qty > 0;
	return s.kind === "text" && typeof s.t === "string" && s.t.length <= 60;
}

function loadState() {
	try {
		const s = JSON.parse(localStorage.getItem(STORAGE_KEY));
		if (Array.isArray(s?.items)) {
			const items = s.items.filter(isValidItem).slice(0, MAX_ITEMS);
			return { items, allowSubstitutes: s.allowSubstitutes !== false, isExample: s.isExample === true, dropped: s.items.length - items.length };
		}
	} catch { /* Private mode or a corrupted record: start from the example. */ }
	const items = EXAMPLE_LIST.map(([v, n], i) => ({ id: i + 1, kind: "type", v, qty: typeById(v).qty[0], n }));
	return { items, allowSubstitutes: true, isExample: true };
}

function save() {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify({ items: state.items, allowSubstitutes: state.allowSubstitutes, isExample: state.isExample }));
	} catch { /* The app still works without storage. */ }
}

const typeById = (id) => catalog.info.types[catalog.typeIndexById.get(id)];

/* ---------- Changing the list ---------- */

function update(change) {
	change();
	save();
	render();
}

function addItem(item) {
	if (state.isExample) {
		state.items = [];
		state.isExample = false;
	}
	if (state.items.length >= MAX_ITEMS) return notify(`Spisak može da ima najviše ${MAX_ITEMS} stavki.`);
	const same = state.items.find((s) => s.kind === item.kind && s.kind !== "text" && s.k === item.k && s.v === item.v && s.qty === item.qty);
	if (same) same.n = Math.min(99, same.n + item.n);
	else state.items.push({ id: nextId(), ...item });
}

function notify(text, buttonLabel, onClick) {
	$("notice").replaceChildren(text, ...(buttonLabel ? [" ", el("button", { type: "button", className: "quiet", onClick }, buttonLabel)] : []));
	$("notice").hidden = !text;
}

function removeItems(items, notice) {
	removed = structuredClone(state.items);
	update(() => { state.items = state.items.filter((s) => !items.includes(s)); state.isExample = false; });
	notify(notice, "Vrati", () => { update(() => { state.items = removed; }); notify(""); });
}

const hasType = (s) => s.kind === "type" || (s.kind === "product" && catalog.byKey.get(s.k)[FIELD.type] >= 0);
/** A small square with the picture, or with the first letter when there is no picture. Decorative: the name is next to it. */
function thumbnail(p, name = p[FIELD.name]) {
	const box = el("span", { className: "thumb", "aria-hidden": "true" });
	const showLetter = () => box.replaceChildren((name.match(/\p{L}/u)?.[0] ?? "").toUpperCase());
	if (!p?.[FIELD.picture]) { showLetter(); return box; }
	const img = el("img", { alt: "", loading: "lazy", decoding: "async", width: 56, height: 56 });
	img.addEventListener("error", showLetter);
	img.src = `pictures/${p[FIELD.key]}.webp`;
	box.append(img);
	return box;
}

const step = (s) => (s.kind === "product" && catalog.byKey.get(s.k)[FIELD.weighed] ? 0.5 : 1);

const formatCount = (s) => (step(s) === 0.5 ? `${shortFormat.format(s.n)} kg` : `${s.n} ×`);

function describeItem(s) {
	if (s.kind === "text") return { label: s.t, detail: "Dodirni da izabereš proizvod" };
	if (s.kind === "type") {
		const v = typeById(s.v);
		return { label: `${v.name}, ${formatQuantity(s.qty, v.unit)}`, detail: "Bilo koji proizvođač" };
	}
	const p = catalog.byKey.get(s.k);
	return { label: p[FIELD.name], detail: [p[FIELD.brand], p[FIELD.weighed] ? "cena za 1 kg" : formatQuantity(p[FIELD.qty], p[FIELD.unit])].filter(Boolean).join(", ") };
}

/* ---------- Rendering ---------- */

/** The line under an item: what exactly was counted in the chosen store, or in the best one. */
function includedNote(s, best) {
	const x = best?.items.find((q) => q.item === s);
	if (!x) return null;
	const store = best.store.name;
	if (!x.product) return el("p", { className: "included" }, `${store} nema ovu stavku.`);
	if (x.substituted) return el("p", { className: "included substituted" }, el("b", {}, "Ubačen drugi proizvod: "), `${x.product[FIELD.name]}, jer ${store} nema izabrani.`);
	return s.kind === "type" ? el("p", { className: "included" }, `${store}: ${x.product[FIELD.name]}`) : null;
}

function renderList(best) {
	$("clear-list").hidden = $("download-list").hidden = !state.items.length;
	$("list").replaceChildren(...state.items.map((s) => {
		const { label, detail } = describeItem(s);
		const k = step(s);
		const countLabel = formatCount(s);
		// "Any milk" shows the milk that is counted, the same one that the line under it names.
		const shown = s.kind === "product" ? catalog.byKey.get(s.k) : best?.items.find((q) => q.item === s)?.product;
		return el("li", {},
			thumbnail(shown, label),
			el("button", { type: "button", className: `name${s.kind === "text" ? " pending" : ""}`, onClick: () => openPicker(s) }, label, el("small", {}, detail)),
			el("div", { className: "quantity" },
				el("button", { type: "button", "aria-label": `Smanji: ${label}`, disabled: s.n <= k, onClick: () => update(() => { s.n = Math.max(k, s.n - k); }) }, "−"),
				el("output", {}, countLabel),
				el("button", { type: "button", "aria-label": `Povećaj: ${label}`, disabled: s.n >= 99, onClick: () => update(() => { s.n = Math.min(99, s.n + k); }) }, "+")),
			includedNote(s, best),
			el("div", { className: "item-actions" },
				hasType(s) && el("button", { type: "button", className: "quiet", "aria-label": `Izaberi proizvođača: ${label}`, onClick: () => openPicker(s, undefined, true) }, s.kind === "type" ? "Izaberi proizvođača" : "Promeni proizvođača"),
				el("button", { type: "button", className: "quiet remove-item", "aria-label": `Ukloni: ${label}`, onClick: () => removeItems([s], `Uklonjeno: ${label}.`) }, "× Ukloni")));
	}));
}

/** The headline result when the shopper has picked a shop: is it worth going elsewhere? */
function comparedToChosen(r) {
	const mine = chosenStore(r);
	const name = mine.store.name;
	if (mine === r.best) return r.comparableCount > 1 ? "Tvoja radnja je najjeftinija u blizini" : "Nijedna druga radnja u blizini nema iste stavke za poređenje";
	if (String(mine.missing) !== String(r.best.missing)) return `Tvoja radnja (${name}) nema ${plural(mine.missing.length, "stavku", "stavke", "stavki")} sa spiska`;
	const difference = mine.total - r.best.total;
	return difference > 0 ? `Štediš ${formatMoney(difference)} u odnosu na tvoju radnju (${name})` : `Ista cena kao u tvojoj radnji (${name})`;
}

function renderTag(r) {
	const e = $("price-tag");
	const pending = state.items.filter((s) => s.kind === "text").length;
	e.classList.toggle("filled", Boolean(r.best));
	if (!r.best) {
		e.replaceChildren(el("p", { className: "store" }, pending ? "Izaberi proizvode" : "Šta kupuješ?"), el("p", {}, pending ? "Dodirni stavku na spisku i izaberi tačan proizvod ili „bilo koji“." : "Dodaj namirnice i odmah vidi gde je ceo spisak najjeftiniji."));
		return;
	}
	const { best: n, mostExpensive: x } = r;
	const near = nearby();
	const [whole, cents] = priceFormat.format(n.total).split(",");
	const ties = r.stores.filter((q) => q !== n && q.total === n.total && q.missing.length === n.missing.length).map((q) => q.store.name);
	const savings = place.shop ? comparedToChosen(r) : r.savings > 0 ? `Štediš ${formatMoney(r.savings)} u odnosu na ${x.store.name}` : r.comparableCount > 1 ? "Cena je ista u svim radnjama koje imaju spisak" : "Nijedna druga radnja nema iste stavke za poređenje";
	const smallPrint = [
		olderPrices(n.store) && `${n.store.name}: ${olderPrices(n.store)}`,
		!place.shop && r.savings > 0 && r.comparableCount > 2 && `Prosečna ušteda: ${formatMoney(r.averageSavings)}`,
		ties.length && `Ista cena: ${ties.join(", ")}`,
		n.missing.length && `Nedostaje ${plural(n.missing.length, "stavka", "stavke", "stavki")}`,
		n.substituted && `Ubačeno drugo umesto izabranog: ${plural(n.substituted, "proizvod", "proizvoda", "proizvoda")}`,
		pending && `${plural(pending, "stavka čeka", "stavke čekaju", "stavki čeka")} izbor`,
	].filter(Boolean).join(". ");
	e.replaceChildren(
		el("p", { className: "store" }, n.store.name, near && el("small", {}, storeLocation(n.store.id))),
		el("p", { className: "amount" }, whole, el("small", {}, `${cents} din`)),
		el("p", { className: "savings" }, savings),
		smallPrint && el("p", { className: "small-print" }, `${smallPrint}.`) || "");
}

const VISIBLE_STORES = 5;
let showAllStores = false;

/** Tells the shopper when a store's price list is older than the newest one. */
const olderPrices = (store) => (store.date && store.date < catalog.info.date ? `cene od ${formatDate(store.date).replace(/\.$/, "")}` : "");

const mapAnchor = (shop) => el("a", { className: "map-link", href: mapLink(shop, storeName(shop.store)), target: "_blank", rel: "noopener noreferrer" }, "Otvori u Google mapama");

function storeLocation(id) {
	const x = nearby()?.get(id);
	return x ? `${x.shop.address} (${formatDistance(x)})` : "";
}

function renderStores(r) {
	const near = nearby();
	$("stores-scope").hidden = !near;
	if (near) $("stores-scope").textContent = `Poredimo ${plural(near.size, "lanac", "lanca", "lanaca")} do ${place.radius} km od ${compareOrigin() === place.shop ? "izabrane radnje" : "tebe"}.`;

	const openStores = new Set([...$("stores").querySelectorAll("details[open]")].map((d) => d.dataset.store));
	$("all-stores").hidden = !r.best || r.stores.length <= VISIBLE_STORES;
	$("all-stores").textContent = showAllStores ? "Prikaži samo najpovoljnije" : `Prikaži sve radnje (${r.stores.length})`;
	$("all-stores").setAttribute("aria-expanded", String(showAllStores));
	if (!r.best) return $("stores").replaceChildren(el("p", {}, "Poređenje se pojavljuje čim izabereš prvi proizvod."));
	const highest = Math.max(...r.stores.map((q) => q.total));
	$("stores").replaceChildren(...r.stores.filter((q, i) => showAllStores || i < VISIBLE_STORES || q.store.id === place.shop?.store).map((q) => {
		const info = [
			q.missing.length ? `Nema ${plural(q.missing.length, "stavku", "stavke", "stavki")}` : "Ima ceo spisak",
			q.substituted && `ubačeno drugo: ${plural(q.substituted, "proizvod", "proizvoda", "proizvoda")}`,
			q !== r.best && q.missing.length === r.best.missing.length && q.total > r.best.total && `skuplje za ${formatMoney(q.total - r.best.total)}`,
			olderPrices(q.store),
		].filter(Boolean).join(", ");
		const bar = el("i");
		bar.style.width = `${highest ? (q.total / highest) * 100 : 0}%`;
		const d = el("details", { className: q === r.best ? "best" : "", open: openStores.has(q.store.id) },
			el("summary", {}, el("span", { className: "store-name" }, q.store.name, " ", q.store.id === place.shop?.store && el("span", { className: "badge" }, "tvoja radnja"), near?.has(q.store.id) && el("small", {}, storeLocation(q.store.id))), el("span", { className: "price" }, formatMoney(q.total)), el("span", { className: "bar" }, bar), el("span", { className: "summary-text" }, info), el("span", { className: "more" }, "Stavke")),
			el("ul", { className: "items" }, ...q.items.map((x) => {
				const wanted = describeItem(x.item).label;
				if (!x.product) return el("li", {}, el("span", {}, wanted), el("b", {}, "nema"));
				const name = x.product[FIELD.name];
				const badges = [x.substituted && "ubačen drugi proizvod", x.onSale && "sniženo"].filter(Boolean);
				return el("li", {},
					el("span", {}, `${name} `, ...badges.flatMap((o) => [el("span", { className: "badge" }, o), " "]), name !== wanted && el("small", {}, x.substituted ? `Umesto: ${wanted}, jer ga ${q.store.name} nema` : wanted)),
					el("b", {}, formatMoney(x.cost)));
			})));
		d.dataset.store = q.store.id;
		return d;
	}));
}

/** The best store's basket as a receipt, with the price of every article. */
function renderReceipt({ best }) {
	const box = $("receipt");
	box.hidden = !best;
	if (!best) return;
	const row = (x) => {
		if (!x.product) return el("li", {}, el("span", {}, describeItem(x.item).label), el("b", {}, "nema"));
		const count = x.product[FIELD.weighed] ? `${shortFormat.format(x.count)} kg` : shortFormat.format(x.count);
		return el("li", {},
			el("span", {}, x.product[FIELD.name], " ", x.onSale && el("span", { className: "badge" }, "sniženo"), " ", x.substituted && el("span", { className: "badge" }, "zamena"),
				el("small", {}, `${count} × ${formatMoney(x.price)}`)),
			el("b", {}, formatMoney(x.cost)));
	};
	box.replaceChildren(
		el("h2", {}, best.store.name),
		...(nearby() ? [el("p", { className: "receipt-date" }, storeLocation(best.store.id)), el("p", { className: "receipt-date" }, mapAnchor(nearby().get(best.store.id).shop))] : []),
		el("p", { className: "receipt-date" }, `Račun za tvoj spisak, cene od ${formatDate(best.store.date ?? catalog.info.date)}`),
		el("ul", {}, ...best.items.map(row)),
		el("p", { className: "receipt-total" }, el("span", {}, "Ukupno"), el("span", { className: "price" }, formatMoney(best.total))),
		el("p", { className: "receipt-note" }, "Cena kese nije uračunata. Informativni pregled, nije fiskalni račun."));
}

const compareStores = () => calculateBasket(catalog, state.items, { today, allowSubstitutes: state.allowSubstitutes, only: nearby() });
const chosenStore = (r) => place.shop && r.best && r.stores.find((q) => q.store.id === place.shop.store);

function render() {
	const r = compareStores();
	renderPlace();
	renderList(chosenStore(r) || r.best);
	renderTag(r);
	renderStores(r);
	renderReceipt(r);
}

/* ---------- Downloading the list ---------- */

function listContent() {
	const r = compareStores();
	const { best, stores, savings, mostExpensive } = r;
	const label = (s) => `${formatCount(s)} ${describeItem(s).label}`;
	const content = { date: formatDate(today), lines: [], missing: [], others: [], pending: state.items.filter((s) => s.kind === "text").map((s) => s.t) };
	if (!best) return content;
	for (const x of best.items) {
		if (!x.product) { content.missing.push(label(x.item)); continue; }
		const name = x.product[FIELD.name];
		const note = x.substituted ? `Zamena: ${name}, jer ${best.store.name} nema izabrani` : name === describeItem(x.item).label ? "" : name;
		content.lines.push({ label: label(x.item), note, cost: formatMoney(x.cost) });
	}
	return {
		...content,
		store: best.store.name,
		address: [storeLocation(best.store.id), olderPrices(best.store)].filter(Boolean).join(", "),
		total: formatMoney(best.total),
		savings: place.shop ? comparedToChosen(r) : savings > 0 ? `Štediš ${formatMoney(savings)} u odnosu na ${mostExpensive.store.name}` : "",
		others: stores.filter((q) => q !== best).map((q) => ({ store: q.store.name, total: formatMoney(q.total), note: q.missing.length ? `nema ${plural(q.missing.length, "stavku", "stavke", "stavki")}` : "" })),
	};
}

async function downloadList() {
	const button = $("download-list");
	button.disabled = true;
	try {
		// The PDF library is large, so it loads only when someone needs it.
		const { createListPdf } = await import("./pdf.js");
		const url = URL.createObjectURL(await createListPdf(listContent()));
		const link = el("a", { href: url, download: `spisak-${today}.pdf` });
		document.body.append(link);
		link.click();
		link.remove();
		// Some phones start reading the file a moment after the click.
		setTimeout(() => URL.revokeObjectURL(url), 60_000);
		notify("Spisak je preuzet kao PDF.");
	} catch (err) {
		console.error(err);
		notify("PDF nije napravljen. Proveri internet vezu i pokušaj ponovo.");
	} finally {
		button.disabled = false;
	}
}

/* ---------- Picking a product ---------- */

/** When changing a chosen product, offers start from its size, not the default one. */
function closestQuantity(v, s) {
	const qty = s.k ? catalog.byKey.get(s.k)[FIELD.qty] : v.qty[0];
	return v.qty.reduce((a, b) => (Math.abs(b - qty) < Math.abs(a - qty) ? b : a));
}

function openPicker(item, query, toBrands = false) {
	const s = item ?? {};
	const type = s.kind === "type" ? catalog.typeIndexById.get(s.v) : s.kind === "product" ? catalog.byKey.get(s.k)[FIELD.type] : -1;
	const text = query ?? s.t ?? (type >= 0 ? catalog.info.types[type].name : s.k ? catalog.byKey.get(s.k)[FIELD.name] : "");
	picker = { id: s.id ?? null, type, qty: s.qty ?? (type >= 0 ? closestQuantity(catalog.info.types[type], s) : 0), brand: "", shown: PAGE_SIZE, everywhere: false };
	$("picker-search").value = text;
	renderOffers();
	if (!$("picker").open) $("picker").showModal();
	$("offers").scrollTop = 0;
	if (toBrands) $("brands")?.scrollIntoView();
}

function choose(next) {
	const existing = state.items.find((s) => s.id === picker.id);
	update(() => {
		if (existing) {
			const n = next.kind === existing.kind ? existing.n : Math.max(1, Math.round(existing.n));
			state.items[state.items.indexOf(existing)] = { id: existing.id, n, ...next };
			state.isExample = false;
		} else addItem({ ...next, n: 1 });
	});
	notify("");
	const nextPending = state.items.find((s) => s.kind === "text");
	// With a pasted list, the picker moves straight to the next item.
	if (nextPending) openPicker(nextPending);
	else $("picker").close();
}

/** The store that search is limited to, as a position in info.stores, or null for all stores. */
const searchStore = () => (place.shop && !picker?.everywhere ? catalog.info.stores.findIndex((s) => s.id === place.shop.store) : null);

const lowestPrice = (p, store = null) => p[FIELD.prices].filter((c) => store === null || c[0] === store).map((c) => ({ ...currentPrice(c, today), store: catalog.info.stores[c[0]].name })).reduce((a, b) => (b.cost < a.cost ? b : a));

function productButton(p) {
	const store = searchStore();
	const c = lowestPrice(p, store);
	const detail = [p[FIELD.brand], p[FIELD.weighed] ? "cena za 1 kg" : formatQuantity(p[FIELD.qty], p[FIELD.unit]), store !== null ? "" : p[FIELD.prices].length > 1 ? `${plural(p[FIELD.prices].length, "radnja", "radnje", "radnji")}, najniže: ${c.store}` : `samo ${c.store}`].filter(Boolean).join(" · ");
	return el("button", { type: "button", className: "product", onClick: () => choose({ kind: "product", k: p[FIELD.key] }) },
		thumbnail(p),
		el("span", {}, el("b", {}, p[FIELD.name]), " ", c.onSale && el("span", { className: "badge" }, "sniženo"), el("small", {}, detail)),
		el("span", { className: "price" }, formatMoney(c.cost)));
}

const chip = (text, pressed, onClick) => el("button", { type: "button", className: "chip", "aria-pressed": String(pressed), onClick }, text);

function setPicker(changes) {
	Object.assign(picker, { shown: PAGE_SIZE }, changes);
	renderOffers();
}

function renderOffers() {
	const query = $("picker-search").value;
	const store = searchStore();
	const storeName = store === null ? "" : catalog.info.stores[store].name;
	const parts = [];
	let products;

	if (place.shop) {
		const name = catalog.info.stores.find((s) => s.id === place.shop.store).name;
		parts.push(el("div", { className: "chips" }, chip(`Samo ${name}`, !picker.everywhere, () => setPicker({ everywhere: false, brand: "" })), chip("Sve radnje", picker.everywhere, () => setPicker({ everywhere: true, brand: "" }))));
	}

	if (picker.type >= 0) {
		const v = catalog.info.types[picker.type];
		const fits = (p) => (v.byWeight ? packsNeeded(p, v, picker.qty) > 0 : Math.abs(p[FIELD.qty] / picker.qty - 1) <= v.tol + 1e-9);
		const prices = catalog.info.stores.map((_, i) => (store === null || i === store) && cheapestOfType(catalog, picker.type, picker.qty, i, today)).filter(Boolean);
		parts.push(el("div", { className: "chips" }, chip("Nazad na pretragu", false, () => { $("picker-search").value = $("picker-search").value || v.name; setPicker({ type: -1, brand: "" }); })));
		parts.push(el("h3", {}, "Količina"), el("div", { className: "chips" }, ...v.qty.map((k) => chip(formatQuantity(k, v.unit), k === picker.qty, () => setPicker({ qty: k, brand: "" })))));
		if (prices.length) {
			const lowest = Math.min(...prices.map((x) => x.price.cost * x.n));
			parts.push(el("button", { type: "button", className: "any-brand", onClick: () => choose({ kind: "type", v: v.id, qty: picker.qty }) },
				`Bilo koji proizvođač: ${v.name}, ${formatQuantity(picker.qty, v.unit)}`, el("small", {}, store === null ? `U svakoj radnji računa se najpovoljnije. Od ${formatMoney(lowest)}.` : `${storeName}: ${formatMoney(lowest)}. U drugim radnjama računa se njihovo najpovoljnije.`)));
		}
		products = catalog.byType[picker.type].filter((p) => isSoldIn(p, store) && fits(p)).sort((a, b) => lowestPrice(a, store).cost / a[FIELD.qty] - lowestPrice(b, store).cost / b[FIELD.qty]);
	} else {
		const types = searchTypes(index, query, store).slice(0, 8);
		if (types.length) parts.push(el("h3", {}, "Šta tačno tražiš?"), el("div", { className: "chips" }, ...types.map((i) => chip(catalog.info.types[i].name, false, () => setPicker({ type: i, qty: catalog.info.types[i].qty[0], brand: "" })))));
		products = searchProducts(index, query, store);
	}

	// Brands are counted among the best hits, so "mleko" does not suggest sunscreen milk first.
	const brandCounts = new Map();
	for (const p of products.slice(0, 100)) if (p[FIELD.brand]) brandCounts.set(p[FIELD.brand], (brandCounts.get(p[FIELD.brand]) ?? 0) + 1);
	const brands = [...brandCounts].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([m]) => m);
	if (brands.length > 1) parts.push(el("h3", { id: "brands" }, "Izaberi proizvođača"), el("div", { className: "chips" }, ...brands.map((m) => chip(m, m === picker.brand, () => setPicker({ brand: m === picker.brand ? "" : m })))));
	if (picker.brand) products = products.filter((p) => p[FIELD.brand] === picker.brand);

	if (products.length) {
		parts.push(el("h3", {}, plural(products.length, "proizvod", "proizvoda", "proizvoda")), ...products.slice(0, picker.shown).map(productButton));
		if (products.length > picker.shown) parts.push(el("button", { type: "button", className: "quiet", onClick: () => { picker.shown += PAGE_SIZE; renderOffers(); } }, "Prikaži još"));
	} else if (store !== null && (query.trim() || picker.type >= 0)) parts.push(el("p", { className: "note" }, `${storeName} nema takav proizvod u cenovniku. Dodirni „Sve radnje“ da ga potražiš i u drugim lancima.`));
	else if (query.trim()) parts.push(el("p", { className: "note" }, "Nema takvog proizvoda u cenovnicima. Probaj kraću ili drugu reč."));
	else parts.push(el("p", { className: "note" }, "Ukucaj šta tražiš, na primer mleko ili Moja Kravica."));
	$("offers").replaceChildren(...parts);
}

/* ---------- Suggestions while typing ---------- */

function hideSuggestions() {
	$("suggestions").hidden = true;
	$("suggestions").replaceChildren();
}

/** Runs a suggestion and leaves the field ready for the next item. */
function takeSuggestion(action) {
	const field = $("entry-text");
	field.value = withoutLastItem(field.value);
	field.dispatchEvent(new Event("input"));
	hideSuggestions();
	field.focus();
	action();
}

function renderSuggestions() {
	const query = lastItem($("entry-text").value);
	if (query.length < 2) return hideSuggestions();
	const store = place.shop ? catalog.info.stores.findIndex((s) => s.id === place.shop.store) : null;
	const { types, products } = suggest(index, query, store);
	if (!types.length && !products.length) return hideSuggestions();
	const option = (picture, label, detail, price, action) => el("button", { type: "button", className: "suggestion", onClick: () => takeSuggestion(action) },
		picture, el("span", {}, label, el("small", {}, detail)), price && el("span", { className: "price" }, price));
	$("suggestions").replaceChildren(
		...types.map((i) => {
			const v = catalog.info.types[i];
			return option(thumbnail(null, v.name), v.name, "Izaberi količinu i proizvođača", null, () => { openPicker(null, v.name); setPicker({ type: i, qty: v.qty[0] }); });
		}),
		...products.map((p) => {
			const c = lowestPrice(p, store);
			const size = p[FIELD.weighed] ? "cena za 1 kg" : formatQuantity(p[FIELD.qty], p[FIELD.unit]);
			return option(thumbnail(p), p[FIELD.name], [size, store === null ? `najniže: ${c.store}` : c.store].filter(Boolean).join(" · "), formatMoney(c.cost), () => { update(() => addItem({ kind: "product", k: p[FIELD.key], n: 1 })); notify(`Dodato: ${p[FIELD.name]}.`); });
		}),
		el("button", { type: "button", className: "suggestion quiet", onClick: () => takeSuggestion(() => openPicker(null, query)) }, `Prikaži sve za „${query}“`));
	const wasHidden = $("suggestions").hidden;
	$("suggestions").hidden = false;
	// On a phone the keyboard covers half the screen, so the field moves to the top.
	if (wasHidden && window.innerWidth < 680) $("entry").scrollIntoView({ block: "start" });
}

function bindSuggestions() {
	const field = $("entry-text");
	const box = $("suggestions");
	let debounce;
	field.addEventListener("input", (d) => {
		clearTimeout(debounce);
		// A pasted list goes through the picker instead, item by item.
		if (d.inputType === "insertFromPaste" && splitList(field.value).length > 1) return hideSuggestions();
		debounce = setTimeout(renderSuggestions, 120);
	});
	$("entry").addEventListener("submit", () => { clearTimeout(debounce); hideSuggestions(); });
	$("entry").addEventListener("keydown", (d) => {
		if (box.hidden) return;
		if (d.key === "Escape") { hideSuggestions(); field.focus(); return; }
		if (d.key !== "ArrowDown" && d.key !== "ArrowUp") return;
		const options = [field, ...box.children];
		const at = options.indexOf(document.activeElement);
		// Arrows inside a multi-line list still move the cursor.
		if (at < 0 || (at === 0 && (d.key === "ArrowUp" || field.selectionStart < field.value.length))) return;
		d.preventDefault();
		options[Math.min(options.length - 1, Math.max(0, at + (d.key === "ArrowDown" ? 1 : -1)))].focus();
	});
	document.addEventListener("pointerdown", (d) => { if (!$("entry").contains(d.target)) hideSuggestions(); });
	$("entry").addEventListener("focusout", (d) => { if (d.relatedTarget && !$("entry").contains(d.relatedTarget)) hideSuggestions(); });
}

/* ---------- Nearby shops ---------- */

const SHOPS_SHOWN = 5;
const FAR_AWAY_KM = 30;
let showMoreShops = false;
let locating = false;

const shops = () => catalog.info.shops ?? [];
const storeName = (id) => catalog.info.stores.find((s) => s.id === id).name;

function loadPlace() {
	try {
		return readPlace(JSON.parse(localStorage.getItem(PLACE_KEY)), shops());
	} catch {
		return readPlace(null, shops());
	}
}

function setPlace(changes) {
	Object.assign(place, changes);
	try {
		localStorage.setItem(PLACE_KEY, JSON.stringify({ ...place, shop: place.shop && shopId(place.shop) }));
	} catch { /* The app still works without storage. */ }
	placeMessage("");
	render();
}

function placeMessage(text) {
	$("place-message").textContent = text;
	$("place-message").hidden = !text;
}

/** Where distances are measured from. A shop picked in another town is compared with the shops around it. */
function compareOrigin() {
	const { origin, shop } = place;
	return shop && (!origin || distanceKm(origin, shop) > FAR_AWAY_KM) ? shop : origin;
}

/** Chains to compare, with their nearest shop. Null means all chains: no location yet, or nothing is near. */
function nearby() {
	const origin = compareOrigin();
	if (!origin) return null;
	const found = nearbyStores(shops(), origin, place.radius, place.shop);
	return found.size ? found : null;
}

function formatDistance({ shop, km }) {
	const distance = km < 1 ? `${Math.round(km * 100) * 10} m` : `${new Intl.NumberFormat("sr-Latn-RS", { maximumFractionDigits: 1 }).format(km)} km`;
	return shop.approx ? `oko ${distance}` : distance;
}

const LOCATION_ERRORS = {
	1: "Pregledač nije dobio dozvolu za lokaciju. Dodirni ikonicu levo od adrese sajta, dozvoli lokaciju i osveži stranicu. Možeš i bez toga: izaberi radnju sa spiska.",
	2: "Uređaj trenutno ne može da odredi lokaciju. Izaberi radnju sa spiska.",
	3: "Određivanje lokacije traje predugo. Pokušaj ponovo ili izaberi radnju sa spiska.",
};

function locate() {
	if (!navigator.geolocation) return placeMessage(LOCATION_ERRORS[2]);
	locating = true;
	placeMessage("");
	renderPlace();
	navigator.geolocation.getCurrentPosition(
		({ coords }) => {
			locating = false;
			setPlace({ origin: roundPosition(coords), declined: false });
			if (coords.accuracy > 1000) placeMessage("Lokacija je gruba procena, pa udaljenosti možda nisu tačne. Na telefonu je preciznija.");
		},
		(err) => { locating = false; renderPlace(); placeMessage(LOCATION_ERRORS[err.code] ?? LOCATION_ERRORS[2]); },
		{ enableHighAccuracy: true, timeout: 15_000, maximumAge: 300_000 });
}

/** Asks for the location when the page opens, unless the shopper told us to forget it or already picked a shop. */
async function locateOnStart() {
	if (!shops().length || place.declined) return;
	let permission = "prompt";
	try {
		permission = (await navigator.permissions.query({ name: "geolocation" })).state;
	} catch { /* Older browsers cannot tell, so we just ask. */ }
	// With permission already given, the position is refreshed quietly on every visit.
	if (permission === "granted" || (!place.origin && !place.shop)) locate();
}

/** Tappable shops, so there is always a list to choose from. */
const shopList = (found, withDistance) => el("ul", { className: "shops" }, ...found.slice(0, showMoreShops ? undefined : SHOPS_SHOWN).map((x) => el("li", {},
	el("button", { type: "button", className: "shop", onClick: () => setPlace({ shop: x.shop }) },
		el("span", {}, el("b", {}, storeName(x.shop.store)), el("small", {}, x.shop.address)), el("span", { className: "distance" }, withDistance ? formatDistance(x) : "Izaberi")))));

function shopSelect() {
	const select = el("select", { id: "shop-select" }, el("option", { value: "" }, "Izaberi radnju"));
	for (const { id, name } of catalog.info.stores) {
		const own = shops().filter((s) => s.store === id);
		if (own.length) select.append(el("optgroup", { label: name }, ...own.map((s) => el("option", { value: shopId(s) }, `${name}, ${s.address}`))));
	}
	select.addEventListener("change", () => setPlace({ shop: shops().find((s) => shopId(s) === select.value) ?? null }));
	return el("div", { className: "shop-select" }, el("label", { htmlFor: "shop-select" }, "Ili izaberi drugu radnju"), select);
}

function renderPlace() {
	$("place").hidden = !shops().length;
	if ($("place").hidden) return;
	const quiet = (text, onClick) => el("button", { type: "button", className: "quiet", onClick }, text);
	const radius = () => el("div", { className: "chips", role: "group", "aria-label": "Koliko daleko poredimo" }, ...RADII_KM.map((km) => chip(`do ${km} km`, km === place.radius, () => setPlace({ radius: km }))));
	const more = () => quiet(showMoreShops ? "Prikaži manje" : `Prikaži sve radnje (${shops().length})`, () => { showMoreShops = !showMoreShops; renderPlace(); });
	const parts = [];

	if (place.shop) {
		const [mine] = byDistance([place.shop], place.origin ?? place.shop);
		parts.push(
			el("div", { className: "chosen-shop" },
				el("p", {}, "Kupuješ u radnji ", el("b", {}, storeName(place.shop.store)), el("small", {}, place.origin ? `${place.shop.address} (${formatDistance(mine)})` : place.shop.address), mapAnchor(place.shop)),
				quiet("Promeni", () => setPlace({ shop: null }))),
			el("p", { className: "scope" }, "Pretraga prikazuje samo proizvode iz ove radnje, a ceo spisak poredimo sa radnjama u krugu:"),
			radius());
	} else if (place.origin) {
		const all = byDistance(shops(), place.origin);
		if (all[0].km > FAR_AWAY_KM) parts.push(el("p", { className: "scope" }, "U tvojoj blizini još nemamo adrese radnji. Za sada su tu samo radnje u Nišu, pa poredimo sve lance."));
		else {
			parts.push(
				el("p", { className: "scope" }, "Izaberi radnju u kojoj kupuješ. Pretraga će prikazivati samo njene proizvode."),
				shopList(all, true),
				more(),
				el("p", { className: "scope" }, "Ceo spisak poredimo sa radnjama u krugu:"),
				radius());
			if (!nearby()) parts.push(el("p", { className: "note" }, `Nema radnji do ${place.radius} km od tebe, pa poredimo sve lance. Povećaj krug.`));
		}
		parts.push(shopSelect(), quiet("Zaboravi lokaciju", () => setPlace({ origin: null, declined: true })));
	} else {
		parts.push(
			el("p", { className: "scope" }, locating ? "Pregledač te pita za lokaciju. Dodirni „Dozvoli“ i odmah ćeš videti najbliže radnje." : "Dozvoli lokaciju da vidiš najbliže radnje. Ostaje na tvom uređaju i nikome se ne šalje."),
			el("button", { type: "button", className: "primary", disabled: locating, onClick: locate }, locating ? "Čekam lokaciju…" : "Koristi moju lokaciju"),
			el("h3", {}, "Ili izaberi radnju u Nišu"),
			shopList(byDistance(shops(), CITY_CENTER), false),
			more());
	}
	$("place-content").replaceChildren(...parts);
}

/* ---------- Loading ---------- */

async function download(filePath, onProgress) {
	const response = await fetch(filePath);
	if (!response.ok) throw new Error(`${filePath}: ${response.status}`);
	if (!response.body) return response.json();
	const parts = [];
	let received = 0;
	for (const reader = response.body.getReader(); ;) {
		const { done, value } = await reader.read();
		if (done) break;
		parts.push(value);
		onProgress?.(received += value.length);
	}
	return JSON.parse(await new Blob(parts).text());
}

function bindEvents() {
	$("entry-text").disabled = $("entry-submit").disabled = false;
	$("allow-substitutes").checked = state.allowSubstitutes;
	$("allow-substitutes").addEventListener("change", (d) => update(() => { state.allowSubstitutes = d.target.checked; }));
	$("clear-list").addEventListener("click", () => removeItems([...state.items], "Spisak je ispražnjen."));
	$("all-stores").addEventListener("click", () => { showAllStores = !showAllStores; render(); });
	$("download-list").addEventListener("click", downloadList);
	$("picker-close").addEventListener("click", () => $("picker").close());
	$("picker").addEventListener("click", (d) => { if (d.target === $("picker")) $("picker").close(); });

	let debounce;
	$("picker-search").addEventListener("input", () => {
		clearTimeout(debounce);
		debounce = setTimeout(() => { setPicker({ type: -1, brand: "" }); $("offers").scrollTop = 0; }, 120);
	});

	const field = $("entry-text");
	const autoGrow = () => { field.style.height = "auto"; field.style.height = `${Math.min(field.scrollHeight + 4, 220)}px`; };
	field.addEventListener("input", autoGrow);
	field.addEventListener("keydown", (d) => {
		if (d.key === "Enter" && !d.shiftKey && !d.isComposing) { d.preventDefault(); $("entry").requestSubmit(); }
	});
	$("entry").addEventListener("submit", (d) => {
		d.preventDefault();
		const items = splitList(field.value);
		if (!items.length) return field.focus();
		field.value = "";
		autoGrow();
		if (items.length === 1) return openPicker(null, items[0]);
		update(() => { for (const t of items) addItem({ kind: "text", t, n: 1 }); });
		const first = state.items.find((s) => s.kind === "text");
		if (first) openPicker(first);
	});
	$("quick-add").replaceChildren(...QUICK_ADD.map((id) => {
		const v = typeById(id);
		return el("button", { type: "button", className: "chip", onClick: () => { update(() => addItem({ kind: "type", v: id, qty: v.qty[0], n: 1 })); notify(`Dodato: ${v.name}, ${formatQuantity(v.qty[0], v.unit)}.`); } }, `+ ${v.name.split(",")[0]}`);
	}));
}

async function start() {
	try {
		const [[info], products] = await Promise.all([
			download("data/info.json"),
			download("data/products.json", (b) => { $("status").textContent = `Učitavam cene… ${shortFormat.format(Math.round(b / 1e5) / 10)} MB`; }),
		]);
		catalog = prepareCatalog(info, products);
		index = buildIndex(catalog);
	} catch (err) {
		console.error(err);
		$("progress").hidden = true;
		$("status").replaceChildren("Cene nisu učitane. Proveri internet vezu. ", el("button", { type: "button", className: "primary", onClick: () => location.reload() }, "Pokušaj ponovo"));
		return;
	}
	state = loadState();
	place = loadPlace();
	bindEvents();
	bindSuggestions();
	render();
	if (state.isExample) notify("Ovo je primer spiska. Čim dodaš svoju namirnicu, primer nestaje.");
	else if (state.dropped > 0) notify(`${plural(state.dropped, "proizvoda", "proizvoda", "proizvoda")} sa spiska više nema u cenovnicima, pa su uklonjeni.`);
	const age = Math.round((Date.parse(today) - Date.parse(catalog.info.date)) / 864e5);
	$("data-source").textContent = `Cenovnici od ${formatDate(catalog.info.date)} ${age > 3 ? "Podaci su stariji od tri dana, pa cene možda više ne važe. " : ""}${new Intl.NumberFormat("sr-Latn-RS").format(catalog.products.length)} proizvoda.`;
	locateOnStart();
}
start();
