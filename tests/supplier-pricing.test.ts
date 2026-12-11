import { describe, expect, it } from "vitest";
import { calculateTakeoff } from "../lib/ncec-engine";
import { townhome, twoStory, wakeRanch } from "../lib/samples";
import { buildClientQuote, buildSms } from "../lib/sms";
import {
  applyMargin,
  bookNote,
  catalogUnit,
  CES_WIRE,
  clampMargin,
  defaultPriceBook,
  formatMoney,
  laborDollars,
  normalizeQuote,
  priceTakeoff,
  quoteFromCosts,
  resetPriceBook,
  resolveUnitPrice,
  withOverride,
  wireIsCut,
  wireSku,
} from "../lib/supplier-pricing";
import type { WireTotal } from "../lib/ncec-engine";

describe("supplier price book", () => {
  it("anchors CES wire to the Dec 2026 wholesale counters", () => {
    expect(CES_WIRE["14/2"]).toEqual({ perFt: 0.41, coil: 102.5 });
    expect(CES_WIRE["12/2"]).toEqual({ perFt: 0.6, coil: 150 });
    expect(CES_WIRE["14/2"].perFt * 250).toBe(CES_WIRE["14/2"].coil);
    expect(catalogUnit("ces", "brk-afci-15")).toBe(43.5);
    expect(catalogUnit("ces", "brk-df-20")).toBe(55);
    expect(catalogUnit("ces", "gfci20")).toBe(18.25);
    expect(catalogUnit("ces", "dimmer")).toBe(14.75);
    expect(catalogUnit("ces", "r1430")).toBe(9.6);
    expect(catalogUnit("ces", "r1450")).toBe(12.85);
    expect(catalogUnit("ces", "panel-200")).toBe(389);
  });

  it("prices the NC distributor blend above the CES copper ref", () => {
    const ces = catalogUnit("ces", wireSku("14/2", "coil"));
    const nc = catalogUnit("nc-avg", wireSku("14/2", "coil"));
    expect(ces).toBe(102.5);
    expect(nc).toBeGreaterThan(ces ?? 0);
    expect(nc).toBe(109.68);
    expect(catalogUnit("nc-avg", "tr15")).toBeGreaterThan(catalogUnit("ces", "tr15") ?? 0);
  });

  it("lets a branch override replace the book price until reset", () => {
    const ces = defaultPriceBook();
    const edited = withOverride(ces, wireSku("12/2", "coil"), 167.25);
    expect(resolveUnitPrice(edited, wireSku("12/2", "coil"))).toBe(167.25);
    expect(resolveUnitPrice(edited, wireSku("14/2", "coil"))).toBe(102.5);
    const back = resetPriceBook();
    expect(back.book).toBe("ces");
    expect(back.overrides).toEqual({});
    expect(resolveUnitPrice(back, wireSku("12/2", "coil"))).toBe(150);
  });

  it("labels the books as benchmarks, not a live CES login", () => {
    expect(bookNote("ces")).toContain("Dec 1, 2026");
    expect(bookNote("ces").toLowerCase()).toContain("not a scrape");
    expect(bookNote("nc-avg")).toContain("CED");
    expect(bookNote("nc-avg")).toContain("Graybar");
    expect(bookNote("nc-avg")).toContain("Rexel");
  });

  it("prices every line on the three sample plans", () => {
    for (const house of [wakeRanch, twoStory, townhome]) {
      const priced = priceTakeoff(calculateTakeoff(house), defaultPriceBook(), house.panelAmps, undefined);
      for (const wire of priced.wires) {
        expect(wire.unitPrice).toBeGreaterThan(0);
        expect(wire.extended).toBeGreaterThan(0);
      }
      for (const item of priced.items) {
        if (item.qty > 0) expect(item.unitPrice).toBeGreaterThan(0);
      }
      expect(priced.roughCost).toBeGreaterThan(0);
      expect(priced.trimCost).toBeGreaterThan(0);
      expect(priced.materialCost).toBe(roundCheck(priced.roughCost + priced.trimCost));
    }
  });

  it("bills full coils for 14/2 and cut length for a short 6/3", () => {
    const coil = fakeWire("14/2", 800, 4, "4 × 250 ft coils.");
    const cut = fakeWire("6/3", 48, 1, "Ask for a 48 ft cut. A full 250 ft coil also covers it (1 coil) and usually costs more.");
    expect(wireIsCut(coil)).toBe(false);
    expect(wireIsCut(cut)).toBe(true);
    const pricedCoil = priceTakeoff(emptyTakeoff([coil]), defaultPriceBook(), 200, undefined).wires[0];
    const pricedCut = priceTakeoff(emptyTakeoff([cut]), defaultPriceBook(), 200, undefined).wires[0];
    expect(pricedCoil.extended).toBe(410);
    expect(pricedCut.extended).toBe(213.6);
  });
});

describe("margin slider math", () => {
  const costs = { roughCost: 1000, trimCost: 500, labor: 0 };

  it("clamps the slider at 0% and 50%", () => {
    expect(clampMargin(0)).toBe(0);
    expect(clampMargin(32)).toBe(32);
    expect(clampMargin(50)).toBe(50);
    expect(clampMargin(80)).toBe(50);
    expect(clampMargin(-4)).toBe(0);
    expect(clampMargin(Number.NaN)).toBe(0);
    expect(normalizeQuote({ marginPercent: 63 }).marginPercent).toBe(50);
  });

  it("adds markup on top of material cost", () => {
    const zero = quoteFromCosts({ ...costs, marginPercent: 0, marginMode: "markup" });
    expect(zero.materialSale).toBe(1500);
    expect(zero.salePrice).toBe(1500);
    expect(zero.profit).toBe(0);
    expect(zero.grossMarginPercent).toBe(0);

    const tract = quoteFromCosts({ ...costs, marginPercent: 32, marginMode: "markup" });
    expect(tract.materialSale).toBe(1980);
    expect(tract.salePrice).toBe(1980);
    expect(tract.profit).toBe(480);
    expect(tract.roughSale + tract.trimSale).toBe(1980);
    expect(tract.grossMarginPercent).toBeCloseTo(24.2424, 3);

    const max = quoteFromCosts({ ...costs, marginPercent: 80, marginMode: "markup" });
    expect(max.marginPercent).toBe(50);
    expect(max.materialSale).toBe(2250);
    expect(applyMargin(1500, 50, "markup")).toBe(2250);
  });

  it("prices gross margin as cost / (1 - margin)", () => {
    const zero = quoteFromCosts({ ...costs, marginPercent: 0, marginMode: "gross" });
    expect(zero.salePrice).toBe(1500);

    const mid = quoteFromCosts({ ...costs, marginPercent: 32, marginMode: "gross" });
    expect(mid.materialSale).toBe(2205.88);
    expect(mid.profit).toBe(705.88);
    expect(mid.grossMarginPercent).toBeCloseTo(32, 1);
    expect(mid.roughSale + mid.trimSale).toBe(mid.materialSale);

    const max = quoteFromCosts({ ...costs, marginPercent: 50, marginMode: "gross" });
    expect(max.materialSale).toBe(3000);
    expect(max.profit).toBe(1500);
    expect(max.grossMarginPercent).toBe(50);
    expect(applyMargin(1500, 90, "gross")).toBe(3000);
  });

  it("adds labor and permits on top of the material sale", () => {
    const quote = normalizeQuote({
      marginPercent: 32,
      marginMode: "markup",
      roughHours: 2,
      roughRate: 85,
      trimHours: 1,
      trimRate: 85,
      permitFee: 45,
    });
    expect(laborDollars(quote)).toBe(300);
    const priced = quoteFromCosts({
      roughCost: 1000,
      trimCost: 500,
      marginPercent: quote.marginPercent,
      marginMode: quote.marginMode,
      labor: laborDollars(quote),
    });
    expect(priced.salePrice).toBe(2280);
  });

  it("keeps the client text free of wholesale cost and margin", () => {
    const money = quoteFromCosts({ roughCost: 1000, trimCost: 500, marginPercent: 32, marginMode: "markup", labor: 0 });
    const text = buildClientQuote({
      name: "Wake County Ranch",
      statedSqFt: 1850,
      jurisdiction: "Wake County, NC",
      roughSale: money.roughSale,
      trimSale: money.trimSale,
      labor: 0,
      salePrice: money.salePrice,
      includePhaseSplit: true,
    });
    expect(text).toContain("Total: $1,980.00");
    expect(text).toContain("Rough-in: $1,320.00");
    expect(text).toContain("Trim-out: $660.00");
    expect(text).not.toContain("$1,000.00");
    expect(text).not.toContain("$1,500.00");
    expect(text).not.toContain("$500.00");
    expect(text.toLowerCase()).not.toMatch(/margin|wholesale|profit|ces|cost/);
  });

  it("keeps the supply-house text to quantities only", () => {
    const takeoff = calculateTakeoff(wakeRanch);
    const text = buildSms(wakeRanch, takeoff, "both", 2);
    expect(text).toContain("LED dimmer, no-neutral: 2");
    expect(text).not.toContain("$");
    expect(text.toLowerCase()).not.toMatch(/margin|wholesale|profit|sale price/);
    expect(formatMoney(10)).toBe("$10.00");
  });
});

function roundCheck(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function fakeWire(cable: WireTotal["cable"], totalFt: number, coilCount: number, orderNote: string): WireTotal {
  return {
    cable,
    label: cable,
    netFt: totalFt,
    wasteFt: 0,
    totalFt,
    wastePercent: 15,
    coilSizeFt: 250,
    coilCount,
    orderNote,
    uses: [],
  };
}

function emptyTakeoff(wires: WireTotal[]) {
  return {
    basis: "",
    wastePercent: 15,
    runs: [],
    wires,
    roughIn: [],
    trimOut: [],
    flags: [],
    warnings: [],
    summary: {
      tr15: 0,
      tr20: 0,
      gfci20: 0,
      wrGfci20: 0,
      inUseCovers: 0,
      singlePole: 0,
      threeWay: 0,
      smokeAlarms: 0,
      comboAlarms: 0,
      r1430: 0,
      r1450: 0,
      recessed: 0,
      generalCircuits: 0,
      sabcCircuits: 0,
      bathroomCircuits: 0,
      lightingVa: 0,
      poles: 0,
      panelSpaces: 40,
      boxCount: 0,
    },
  };
}
