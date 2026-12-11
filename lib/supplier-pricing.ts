/**
 * Contractor estimate benchmarks for North Carolina supply houses.
 *
 * City Electric Supply does not publish branch account prices without a login.
 * This book does not scrape CES. The Dec 1, 2026 CES ref sits on published
 * 2026 wholesale counters: Elliott Electric 14/2 NM-B at $100.32/250 ft,
 * Gordon Electric 14/2 at $100.50/250 ft and 12/2 at $150/250 ft, and an
 * Aug 15, 2026 contractor catalog band for breakers (AFCI about $43.50,
 * dual-function about $55). Home Depot 14/2 at $125/250 ft is retail, and
 * the CES ref stays under that.
 *
 * NC Distributor Avg is a CED / Graybar / Rexel blend, a few points above
 * that CES ref on copper. Tap a unit price to drop in the number your branch
 * actually quoted.
 */

import type { CableKey } from "./types";
import type { JobQuote } from "./types";
import type { Takeoff, WireTotal } from "./ncec-engine";
import { CABLE_LABEL, CABLE_ORDER, COIL_FT } from "./ncec-engine";

export const PRICE_REF_ISO = "2026-12-01";
export const PRICE_REF_LABEL = "Dec 1, 2026";

export type PriceBookId = "ces" | "nc-avg" | "custom";
export type MarginMode = "markup" | "gross";
export type PriceCategory = "wire" | "breaker" | "device" | "box" | "support" | "gear" | "light" | "life";

export interface PriceBookState {
  book: PriceBookId;
  overrides: Record<string, number>;
}

export interface CatalogItem {
  sku: string;
  name: string;
  unit: string;
  category: PriceCategory;
  ces: number;
}

/** NC blend versus the CES ref. Copper moves the most. */
export const NC_FACTOR: Record<PriceCategory, number> = {
  wire: 1.07,
  breaker: 1.04,
  device: 1.05,
  box: 1.06,
  support: 1.06,
  gear: 1.05,
  light: 1.05,
  life: 1.03,
};

export const CES_WIRE: Record<CableKey, { perFt: number; coil: number }> = {
  "14/2": { perFt: 0.41, coil: 102.5 },
  "14/3": { perFt: 0.64, coil: 160 },
  "12/2": { perFt: 0.6, coil: 150 },
  "12/3": { perFt: 0.92, coil: 230 },
  "10/2": { perFt: 1.18, coil: 295 },
  "10/3": { perFt: 1.62, coil: 405 },
  "8/2": { perFt: 2.15, coil: 537.5 },
  "8/3": { perFt: 2.85, coil: 712.5 },
  "6/2": { perFt: 3.35, coil: 837.5 },
  "6/3": { perFt: 4.45, coil: 1112.5 },
  "4/2": { perFt: 5.95, coil: 1487.5 },
};

const ITEMS: CatalogItem[] = [
  { sku: "panel-150", name: "150A main-breaker load center, copper bus", unit: "ea", category: "gear", ces: 295 },
  { sku: "panel-200", name: "200A 40-space main-breaker load center, copper bus", unit: "ea", category: "gear", ces: 389 },
  { sku: "panel-400", name: "400A main-breaker load center, copper bus", unit: "ea", category: "gear", ces: 910 },
  { sku: "disco-150", name: "150A outdoor emergency disconnect", unit: "ea", category: "gear", ces: 148 },
  { sku: "disco-200", name: "200A outdoor emergency disconnect", unit: "ea", category: "gear", ces: 175 },
  { sku: "disco-400", name: "400A outdoor emergency disconnect", unit: "ea", category: "gear", ces: 420 },
  { sku: "ac-disconnect", name: "60A non-fused AC disconnect, NEMA 3R", unit: "ea", category: "gear", ces: 22.5 },
  { sku: "brk-afci-15", name: "15A 1-pole AFCI breaker", unit: "ea", category: "breaker", ces: 43.5 },
  { sku: "brk-afci-20", name: "20A 1-pole AFCI breaker", unit: "ea", category: "breaker", ces: 43.5 },
  { sku: "brk-df-20", name: "20A 1-pole dual-function AFCI/GFCI breaker", unit: "ea", category: "breaker", ces: 55 },
  { sku: "brk-20", name: "20A 1-pole standard breaker", unit: "ea", category: "breaker", ces: 7.25 },
  { sku: "brk-30-2", name: "30A 2-pole breaker", unit: "ea", category: "breaker", ces: 16.5 },
  { sku: "brk-40-2", name: "40A 2-pole breaker", unit: "ea", category: "breaker", ces: 18.75 },
  { sku: "brk-50-2", name: "50A 2-pole breaker", unit: "ea", category: "breaker", ces: 22 },
  { sku: "brk-60-2", name: "60A 2-pole breaker", unit: "ea", category: "breaker", ces: 24.5 },
  { sku: "box-1", name: "1-gang nail-on box", unit: "ea", category: "box", ces: 1.15 },
  { sku: "box-2", name: "2-gang nail-on box", unit: "ea", category: "box", ces: 1.95 },
  { sku: "box-3", name: "3-gang nail-on box", unit: "ea", category: "box", ces: 2.75 },
  { sku: "box-ceiling", name: "4 in. round ceiling box", unit: "ea", category: "box", ces: 2.45 },
  { sku: "box-wp", name: "Weatherproof box", unit: "ea", category: "box", ces: 3.25 },
  { sku: "box-4sq", name: "4 in. square box with mud ring", unit: "ea", category: "box", ces: 3.6 },
  { sku: "housing", name: "IC new-construction recessed housing", unit: "ea", category: "light", ces: 11.75 },
  { sku: "staples", name: "NM staple", unit: "ea", category: "support", ces: 0.06 },
  { sku: "nail-plates", name: "Nail plate", unit: "ea", category: "support", ces: 0.32 },
  { sku: "wirenuts", name: "Wire nut", unit: "ea", category: "support", ces: 0.08 },
  { sku: "pigtails", name: "Ground pigtail", unit: "ea", category: "support", ces: 0.24 },
  { sku: "tr15", name: "15A TR duplex", unit: "ea", category: "device", ces: 1.85 },
  { sku: "tr20", name: "20A TR duplex", unit: "ea", category: "device", ces: 2.55 },
  { sku: "gfci20", name: "20A GFCI TR receptacle", unit: "ea", category: "device", ces: 18.25 },
  { sku: "wr", name: "20A WR GFCI receptacle", unit: "ea", category: "device", ces: 22.5 },
  { sku: "inuse", name: "Extra-duty in-use cover", unit: "ea", category: "device", ces: 6.85 },
  { sku: "sp", name: "Single-pole switch", unit: "ea", category: "device", ces: 1.75 },
  { sku: "three", name: "3-way switch", unit: "ea", category: "device", ces: 3.4 },
  { sku: "dimmer", name: "LED dimmer, no-neutral", unit: "ea", category: "device", ces: 14.75 },
  { sku: "r1430", name: "14-30R dryer receptacle", unit: "ea", category: "device", ces: 9.6 },
  { sku: "r1450", name: "14-50R receptacle", unit: "ea", category: "device", ces: 12.85 },
  { sku: "plate-dup", name: "Duplex nylon plate", unit: "ea", category: "device", ces: 0.48 },
  { sku: "plate-1", name: "1-gang toggle plate", unit: "ea", category: "device", ces: 0.42 },
  { sku: "plate-2", name: "2-gang toggle plate", unit: "ea", category: "device", ces: 0.95 },
  { sku: "plate-3", name: "3-gang toggle plate", unit: "ea", category: "device", ces: 1.35 },
  { sku: "led-trim", name: "LED recessed trim", unit: "ea", category: "light", ces: 8.75 },
  { sku: "porch-fixture", name: "Porch light fixture", unit: "ea", category: "light", ces: 18.5 },
  { sku: "smoke", name: "Smoke alarm", unit: "ea", category: "life", ces: 22.5 },
  { sku: "combo", name: "Combination smoke/CO alarm", unit: "ea", category: "life", ces: 38.5 },
];

const ITEM_BY_SKU = new Map(ITEMS.map((item) => [item.sku, item]));

/** Markup slider ceiling. 100% markup doubles cost (a 50% gross margin). */
export const MARKUP_MAX_PERCENT = 100;

/**
 * Gross margin cannot reach 100%: sale = cost / (1 − margin) divides by zero.
 * 95% is the highest slider stop that still yields a finite price (20× cost).
 */
export const GROSS_MARGIN_MAX_PERCENT = 95;

export function marginCeiling(mode: MarginMode): number {
  return mode === "gross" ? GROSS_MARGIN_MAX_PERCENT : MARKUP_MAX_PERCENT;
}

export function defaultQuote(): JobQuote {
  return {
    marginPercent: 0,
    marginMode: "markup",
    roughHours: 0,
    roughRate: 85,
    trimHours: 0,
    trimRate: 85,
    permitFee: 0,
    dimmers: 0,
    includePhaseSplit: true,
  };
}

export function normalizeQuote(quote: Partial<JobQuote> | undefined): JobQuote {
  const base = defaultQuote();
  if (!quote) return base;
  return {
    marginMode: quote.marginMode === "gross" ? "gross" : "markup",
    marginPercent: clampMargin(quote.marginPercent ?? base.marginPercent, quote.marginMode === "gross" ? "gross" : "markup"),
    roughHours: nonNegative(quote.roughHours),
    roughRate: nonNegative(quote.roughRate ?? base.roughRate),
    trimHours: nonNegative(quote.trimHours),
    trimRate: nonNegative(quote.trimRate ?? base.trimRate),
    permitFee: nonNegative(quote.permitFee),
    dimmers: Math.round(nonNegative(quote.dimmers)),
    includePhaseSplit: quote.includePhaseSplit !== false,
  };
}

export function defaultPriceBook(): PriceBookState {
  return { book: "ces", overrides: {} };
}

export function resetPriceBook(): PriceBookState {
  return defaultPriceBook();
}

export function clampMargin(percent: number, mode: MarginMode = "markup"): number {
  if (!Number.isFinite(percent)) return 0;
  return Math.min(marginCeiling(mode), Math.max(0, Math.round(percent)));
}

function nonNegative(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return 0;
  return Math.max(0, value);
}

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(value: number): string {
  const rounded = roundMoney(value);
  const sign = rounded < 0 ? "-" : "";
  const [dollars, cents] = Math.abs(rounded).toFixed(2).split(".");
  return `${sign}$${Number(dollars).toLocaleString("en-US")}.${cents}`;
}

export function formatPercent(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded.toFixed(0)}%` : `${rounded.toFixed(1)}%`;
}

export function bookTitle(book: PriceBookId): string {
  if (book === "nc-avg") return "NC Distributor Avg (CED/Graybar/Rexel)";
  if (book === "custom") return "Custom Overrides";
  return "City Electric Supply (CES) Ref";
}

export function bookNote(book: PriceBookId): string {
  const synced = `Last synced / Ref ${PRICE_REF_LABEL}.`;
  if (book === "nc-avg") {
    return `${synced} Blended contractor counter for CED, Graybar, and Rexel in North Carolina. Not a bid from those houses, and not a live account price.`;
  }
  if (book === "custom") {
    return `${synced} Custom keeps your tapped-in branch prices. Anything you have not overridden stays on the CES ref. Not a live City Electric Supply login.`;
  }
  return `${synced} Contractor estimate benchmark for NC CES branches, set from published 2026 wholesale counters. Not a scrape of a private CES account. Tap a price if your branch quoted something else.`;
}

function baseBook(book: PriceBookId): "ces" | "nc-avg" {
  return book === "nc-avg" ? "nc-avg" : "ces";
}

export function wireSku(cable: CableKey, unit: "ft" | "coil"): string {
  return `${cable}:${unit}`;
}

export function materialSku(lineId: string, panelAmps: number): string {
  if (lineId === "panel") return `panel-${panelAmps}`;
  if (lineId === "emergency-disconnect") return `disco-${panelAmps}`;
  return lineId;
}

export function catalogUnit(book: PriceBookId, sku: string): number | null {
  const which = baseBook(book);
  const wire = parseWireSku(sku);
  if (wire) {
    const ces = CES_WIRE[wire.cable][wire.unit === "ft" ? "perFt" : "coil"];
    return which === "ces" ? ces : roundMoney(ces * NC_FACTOR.wire);
  }
  const item = ITEM_BY_SKU.get(sku);
  if (!item) return null;
  return which === "ces" ? item.ces : roundMoney(item.ces * NC_FACTOR[item.category]);
}

export function resolveUnitPrice(state: PriceBookState, sku: string): number | null {
  const override = state.overrides[sku];
  if (override !== undefined && Number.isFinite(override) && override >= 0) return roundMoney(override);
  return catalogUnit(state.book, sku);
}

export function isOverridden(state: PriceBookState, sku: string): boolean {
  const override = state.overrides[sku];
  if (override === undefined || !Number.isFinite(override)) return false;
  const book = catalogUnit(state.book, sku);
  return book === null || roundMoney(override) !== book;
}

export function withOverride(state: PriceBookState, sku: string, price: number): PriceBookState {
  if (!Number.isFinite(price) || price < 0) return state;
  return { ...state, overrides: { ...state.overrides, [sku]: roundMoney(price) } };
}

function parseWireSku(sku: string): { cable: CableKey; unit: "ft" | "coil" } | null {
  const [cable, unit] = sku.split(":");
  if ((unit === "ft" || unit === "coil") && cable in CES_WIRE) {
    return { cable: cable as CableKey, unit };
  }
  return null;
}

export function wireIsCut(wire: WireTotal): boolean {
  return wire.totalFt < COIL_FT && wire.orderNote.startsWith("Ask for");
}

export interface ResolvedPrice {
  sku: string;
  unitPrice: number;
  bookPrice: number;
  overridden: boolean;
}

export interface PricedWire {
  cable: CableKey;
  label: string;
  billedSku: string;
  billedUnit: "ft" | "coil";
  billedQty: number;
  unitPrice: number;
  bookPrice: number;
  overridden: boolean;
  extended: number;
  perFt: ResolvedPrice;
  coil: ResolvedPrice;
}

export interface PricedItem {
  id: string;
  sku: string;
  phase: "rough-in" | "trim-out";
  name: string;
  qty: number;
  unit: string;
  unitPrice: number;
  bookPrice: number;
  overridden: boolean;
  extended: number;
}

export interface PricedQuote {
  book: PriceBookId;
  wires: PricedWire[];
  items: PricedItem[];
  roughCost: number;
  trimCost: number;
  materialCost: number;
  marginPercent: number;
  marginMode: MarginMode;
  materialSale: number;
  roughSale: number;
  trimSale: number;
  grossMarginPercent: number;
  profit: number;
  labor: number;
  salePrice: number;
  dimmers: PricedItem;
}

function resolvePair(state: PriceBookState, sku: string): ResolvedPrice {
  const bookPrice = catalogUnit(state.book, sku) ?? 0;
  const unitPrice = resolveUnitPrice(state, sku) ?? 0;
  return { sku, unitPrice, bookPrice, overridden: isOverridden(state, sku) };
}

export function priceWire(wire: WireTotal, state: PriceBookState): PricedWire {
  const perFt = resolvePair(state, wireSku(wire.cable, "ft"));
  const coil = resolvePair(state, wireSku(wire.cable, "coil"));
  const cut = wireIsCut(wire);
  const billed = cut ? perFt : coil;
  const billedQty = cut ? wire.totalFt : wire.coilCount;
  return {
    cable: wire.cable,
    label: CABLE_LABEL[wire.cable],
    billedSku: billed.sku,
    billedUnit: cut ? "ft" : "coil",
    billedQty,
    unitPrice: billed.unitPrice,
    bookPrice: billed.bookPrice,
    overridden: billed.overridden,
    extended: roundMoney(billedQty * billed.unitPrice),
    perFt,
    coil,
  };
}

export function priceItem(
  id: string,
  phase: "rough-in" | "trim-out",
  name: string,
  qty: number,
  panelAmps: number,
  state: PriceBookState,
): PricedItem {
  const sku = id === "dimmer" ? "dimmer" : materialSku(id, panelAmps);
  const pair = resolvePair(state, sku);
  const unit = ITEM_BY_SKU.get(sku)?.unit ?? "ea";
  return {
    id,
    sku,
    phase,
    name,
    qty,
    unit,
    unitPrice: pair.unitPrice,
    bookPrice: pair.bookPrice,
    overridden: pair.overridden,
    extended: roundMoney(qty * pair.unitPrice),
  };
}

export function applyMargin(cost: number, percent: number, mode: MarginMode): number {
  const margin = clampMargin(percent, mode) / 100;
  if (!(cost > 0)) return 0;
  if (mode === "gross") {
    const denominator = 1 - margin;
    if (!(denominator > 0)) return roundMoney(cost);
    const sale = cost / denominator;
    return Number.isFinite(sale) ? roundMoney(sale) : roundMoney(cost);
  }
  const sale = cost * (1 + margin);
  return Number.isFinite(sale) ? roundMoney(sale) : roundMoney(cost);
}

export function quoteFromCosts(input: {
  roughCost: number;
  trimCost: number;
  marginPercent: number;
  marginMode: MarginMode;
  labor: number;
}): Omit<PricedQuote, "book" | "wires" | "items" | "dimmers"> {
  const roughCost = roundMoney(input.roughCost);
  const trimCost = roundMoney(input.trimCost);
  const materialCost = roundMoney(roughCost + trimCost);
  const marginPercent = clampMargin(input.marginPercent, input.marginMode);
  const materialSale = applyMargin(materialCost, marginPercent, input.marginMode);
  const roughSale = materialCost === 0 ? 0 : roundMoney(materialSale * (roughCost / materialCost));
  const trimSale = roundMoney(materialSale - roughSale);
  const profit = roundMoney(materialSale - materialCost);
  const grossMarginPercent = materialSale <= 0 ? 0 : ((materialSale - materialCost) / materialSale) * 100;
  const labor = roundMoney(Math.max(0, input.labor));
  return {
    roughCost,
    trimCost,
    materialCost,
    marginPercent,
    marginMode: input.marginMode,
    materialSale,
    roughSale,
    trimSale,
    grossMarginPercent,
    profit,
    labor,
    salePrice: roundMoney(materialSale + labor),
  };
}

export function laborDollars(quote: JobQuote): number {
  return roundMoney(quote.roughHours * quote.roughRate + quote.trimHours * quote.trimRate + quote.permitFee);
}

export function priceTakeoff(takeoff: Takeoff, state: PriceBookState, panelAmps: 150 | 200 | 400, quoteInput: Partial<JobQuote> | undefined): PricedQuote {
  const quote = normalizeQuote(quoteInput);
  const wires = CABLE_ORDER.map((cable) => takeoff.wires.find((wire) => wire.cable === cable))
    .filter((wire): wire is WireTotal => Boolean(wire))
    .map((wire) => priceWire(wire, state));
  const items = [...takeoff.roughIn, ...takeoff.trimOut].map((line) =>
    priceItem(line.id, line.phase, line.name, line.qty, panelAmps, state),
  );
  const dimmers = priceItem("dimmer", "trim-out", "LED dimmer, no-neutral", quote.dimmers, panelAmps, state);
  const roughCost = roundMoney(
    wires.reduce((sum, wire) => sum + wire.extended, 0) +
      items.filter((item) => item.phase === "rough-in").reduce((sum, item) => sum + item.extended, 0),
  );
  const trimCost = roundMoney(
    items.filter((item) => item.phase === "trim-out").reduce((sum, item) => sum + item.extended, 0) + dimmers.extended,
  );
  return {
    book: state.book,
    wires,
    items,
    dimmers,
    ...quoteFromCosts({
      roughCost,
      trimCost,
      marginPercent: quote.marginPercent,
      marginMode: quote.marginMode,
      labor: laborDollars(quote),
    }),
  };
}

export function knownMaterialSkus(): string[] {
  return ITEMS.map((item) => item.sku);
}
