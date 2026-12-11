import { describe, expect, it } from "vitest";
import {
  applyWaste,
  branchRawFt,
  calculateTakeoff,
  ceilFt,
  clampWaste,
  COIL_FT,
  countertopReceptacleCount,
  hallwayReceptacleCount,
  islandReceptacleCount,
  receptacleCountFromSegments,
  receptacleDropFt,
  select240Cable,
  switchDropFt,
  threeWayRawFt,
  waterHeaterBreaker,
} from "../lib/ncec-engine";
import { townhome, twoStory, wakeRanch } from "../lib/samples";
import type { HouseInput, RoomInput } from "../lib/types";

function bedroom(overrides: Partial<RoomInput> = {}): RoomInput {
  return {
    id: "br1",
    name: "Bedroom",
    type: "bedroom",
    floor: 1,
    areaSqFt: 144,
    ceilingHeightFt: 8,
    wallSegmentsFt: [12, 12, 12, 12],
    switches: 1,
    threeWayPairs: 0,
    recessedLights: 0,
    ...overrides,
  };
}

function house(overrides: Partial<HouseInput> = {}): HouseInput {
  return {
    id: "test",
    name: "Test Bed",
    jurisdiction: "Wake County, NC",
    statedSqFt: 144,
    stories: 1,
    bedrooms: 1,
    bathrooms: 0,
    wastePercent: 15,
    panelAmps: 200,
    panelSpaces: 40,
    panelInGarage: false,
    homerunFt: 40,
    upstairsHomerunExtraFt: 20,
    boxMakeupFt: 1,
    ceilingHeightFt: 8,
    electricWaterHeater: false,
    waterHeaterKw: 4.5,
    heatPump: false,
    condenserAmps: 30,
    airHandler: false,
    airHandlerAmps: 60,
    evChargerRoughIn: false,
    attachedGarage: false,
    fuelFiredAppliances: false,
    forceCo: false,
    combineBathroomCircuits: false,
    primarySleepingAreaSeparate: false,
    rooms: [bedroom()],
    pins: [],
    ...overrides,
  };
}

describe("code counting rules", () => {
  it("spaces habitable receptacles every 12 ft of usable wall", () => {
    expect(receptacleCountFromSegments([12, 12, 12, 12])).toBe(4);
    expect(receptacleCountFromSegments([20, 8])).toBe(3);
    expect(receptacleCountFromSegments([1.5, 13])).toBe(2);
    expect(receptacleCountFromSegments([])).toBe(0);
  });

  it("gives a hallway one receptacle at 10 ft and none under that", () => {
    expect(hallwayReceptacleCount(9.9)).toBe(0);
    expect(hallwayReceptacleCount(10)).toBe(1);
    expect(hallwayReceptacleCount(40)).toBe(1);
  });

  it("applies the countertop 12 in. minimum and 48 in. spacing", () => {
    expect(countertopReceptacleCount([10])).toBe(0);
    expect(countertopReceptacleCount([12])).toBe(1);
    expect(countertopReceptacleCount([48])).toBe(1);
    expect(countertopReceptacleCount([49])).toBe(2);
    expect(countertopReceptacleCount([72, 96, 48])).toBe(5);
  });

  it("counts 2020 island receptacles from the 9 / 18 sq ft rule", () => {
    expect(islandReceptacleCount(24, 96, 36)).toBe(2);
    expect(islandReceptacleCount(9, 36, 36)).toBe(1);
    expect(islandReceptacleCount(30, 120, 36)).toBe(3);
    expect(islandReceptacleCount(8, 20, 36)).toBe(0);
    expect(islandReceptacleCount(24, 96, 10)).toBe(0);
  });
});

describe("footage and waste", () => {
  it("builds a branch from homerun, horizontal, drops, and box makeup", () => {
    const drop = receptacleDropFt(8);
    expect(drop).toBe(6.5);
    expect(switchDropFt(8)).toBe(4);
    const raw = branchRawFt({
      homerunFt: 40,
      horizontalFt: 48,
      dropFt: 4 * drop,
      makeupFt: 1,
      terminations: 5,
    });
    expect(raw).toBe(119);
  });

  it("clamps waste to 5–30 and rounds coils up from 250 ft", () => {
    expect(clampWaste(15)).toBe(15);
    expect(clampWaste(1)).toBe(5);
    expect(clampWaste(40)).toBe(30);
    expect(clampWaste(Number.NaN)).toBe(15);
    const low = applyWaste(100, 1);
    expect(low).toMatchObject({ netFt: 100, wasteFt: 5, totalFt: 105, coilCount: 1, wastePercent: 5 });
    const high = applyWaste(100, 40);
    expect(high).toMatchObject({ netFt: 100, wasteFt: 30, totalFt: 130, wastePercent: 30 });
    const coils = applyWaste(218, 15);
    expect(coils.totalFt).toBe(251);
    expect(coils.coilCount).toBe(2);
    expect(applyWaste(0, 15).coilCount).toBe(0);
    expect(COIL_FT).toBe(250);
  });

  it("sizes 240V NM-B on the 60°C column and refuses 6/2 on a 60A breaker", () => {
    expect(select240Cable(60, false).cable).toBe("4/2");
    expect(select240Cable(60, false).note).toContain("334.80");
    expect(select240Cable(60, false).note).toContain("6/2");
    expect(select240Cable(55, false).cable).toBe("6/2");
    expect(select240Cable(50, false).cable).toBe("6/2");
    expect(select240Cable(50, true).cable).toBe("6/3");
    expect(select240Cable(40, false).cable).toBe("8/2");
    expect(select240Cable(30, false).cable).toBe("10/2");
    expect(select240Cable(30, true).cable).toBe("10/3");
    expect(select240Cable(80, false).cable).toBeNull();
    expect(waterHeaterBreaker(4.5)).toBe(30);
    expect(waterHeaterBreaker(5.5)).toBe(30);
  });

  it("prices a one-bedroom circuit at 119 ft before lighting", () => {
    const result = calculateTakeoff(house());
    const general = result.runs.find((run) => run.id === "general-1-1");
    const lighting = result.runs.find((run) => run.id === "lighting-1");
    expect(general?.rawFt).toBe(119);
    expect(lighting?.rawFt).toBe(106);
    const cable = result.wires.find((wire) => wire.cable === "14/2");
    expect(cable).toMatchObject({ netFt: 225, wasteFt: 34, totalFt: 259, coilCount: 2 });
    const travelers = result.wires.find((wire) => wire.cable === "14/3");
    expect(travelers).toMatchObject({ netFt: 24, wasteFt: 4, totalFt: 28, coilCount: 1 });
    expect(result.summary.tr15).toBe(4);
    expect(result.summary.singlePole).toBe(3);
    expect(result.summary.smokeAlarms).toBe(2);
    expect(result.summary.wrGfci20).toBe(2);
    expect(result.roughIn.find((line) => line.id === "brk-afci-15")?.qty).toBe(2);
    const netFt = result.wires.reduce((sum, wire) => sum + wire.netFt, 0);
    expect(result.roughIn.find((line) => line.id === "staples")?.qty).toBe(ceilFt(netFt / 4.5));
    expect(result.roughIn.find((line) => line.id === "nail-plates")?.qty).toBe(10);
    expect(result.wires.some((wire) => wire.cable === "12/2")).toBe(true);
    expect(result.trimOut.some((line) => line.name.includes("14/2"))).toBe(false);
    expect(result.roughIn.some((line) => line.id === "tr15")).toBe(false);
  });

  it("adds each 15A pin on top of the code count", () => {
    const result = calculateTakeoff(
      house({
        pins: [{ id: "p1", symbol: "tr15", page: 0, x: 0.2, y: 0.2 }],
      }),
    );
    expect(result.summary.tr15).toBe(5);
    expect(result.runs.find((run) => run.id === "general-1-1")?.rawFt).toBeCloseTo(138.5, 5);
    expect(result.wires.find((wire) => wire.cable === "14/2")?.netFt).toBe(ceilFt(138.5 + 106));
  });

  it("opens a second general circuit after eight receptacles", () => {
    const result = calculateTakeoff(
      house({
        rooms: [bedroom({ wallSegmentsFt: Array.from({ length: 12 }, () => 12) })],
      }),
    );
    const circuits = result.runs.filter((run) => run.id.startsWith("general-"));
    expect(result.summary.tr15).toBe(12);
    expect(circuits).toHaveLength(2);
    expect(circuits[1].rawFt).toBeGreaterThan(40);
  });

  it("raises waste without changing net footage", () => {
    const base = calculateTakeoff(house());
    const more = calculateTakeoff(house({ wastePercent: 30 }));
    const a = base.wires.find((wire) => wire.cable === "14/2");
    const b = more.wires.find((wire) => wire.cable === "14/2");
    expect(b?.netFt).toBe(a?.netFt);
    expect(b?.wasteFt).toBeGreaterThan(a?.wasteFt ?? 0);
    expect(b?.totalFt).toBe((b?.netFt ?? 0) + (b?.wasteFt ?? 0));
  });

  it("splits a kitchen into two small-appliance circuits and dedicated appliances", () => {
    const result = calculateTakeoff(
      house({
        bedrooms: 0,
        rooms: [
          {
            id: "k",
            name: "Kitchen",
            type: "kitchen",
            floor: 1,
            areaSqFt: 160,
            ceilingHeightFt: 8,
            wallSegmentsFt: [],
            counterSegmentsIn: [72, 96, 48],
            islandSqFt: 24,
            islandLongIn: 96,
            islandShortIn: 36,
            hasDishwasher: true,
            hasDisposal: true,
            hasMicrowave: true,
            hasElectricRange: true,
            hasRefrigerator: true,
            switches: 1,
          },
        ],
      }),
    );
    expect(result.summary.sabcCircuits).toBe(2);
    expect(result.summary.gfci20).toBe(2);
    expect(result.summary.tr20).toBe(5 + 4);
    expect(result.runs.filter((run) => run.id.startsWith("sabc-"))).toHaveLength(2);
    expect(result.wires.some((wire) => wire.cable === "12/2")).toBe(true);
    expect(result.wires.some((wire) => wire.cable === "12/3")).toBe(true);
    expect(result.wires.some((wire) => wire.cable === "6/3")).toBe(true);
    expect(result.summary.r1450).toBe(1);
    expect(result.roughIn.find((line) => line.id === "brk-df-20")?.qty).toBe(2);
  });

  it("pulls a 20A GFCI bathroom circuit per bath unless they are combined", () => {
    const baths: RoomInput[] = [1, 2].map((index) => ({
      id: `b${index}`,
      name: `Bath ${index}`,
      type: "bathroom" as const,
      floor: 1,
      areaSqFt: 40,
      ceilingHeightFt: 8,
      wallSegmentsFt: [],
      basins: index === 1 ? 2 : 1,
      switches: 2,
      fanLight: true,
    }));
    const dedicated = calculateTakeoff(house({ bedrooms: 0, rooms: baths }));
    expect(dedicated.summary.bathroomCircuits).toBe(2);
    expect(dedicated.summary.gfci20).toBe(2);
    expect(dedicated.summary.tr20).toBe(1);
    expect(dedicated.runs.filter((run) => run.cable === "12/2" && run.id.startsWith("bath-"))).toHaveLength(2);
    const shared = calculateTakeoff(house({ bedrooms: 0, rooms: baths, combineBathroomCircuits: true }));
    expect(shared.summary.bathroomCircuits).toBe(1);
    expect(shared.runs.filter((run) => run.id === "bath-shared")).toHaveLength(1);
  });

  it("specs laundry, garage, dryer, condenser, and air handler cables", () => {
    const result = calculateTakeoff(
      house({
        bedrooms: 0,
        electricWaterHeater: true,
        heatPump: true,
        condenserAmps: 40,
        airHandler: true,
        airHandlerAmps: 60,
        attachedGarage: true,
        rooms: [
          {
            id: "l",
            name: "Laundry",
            type: "laundry",
            floor: 1,
            areaSqFt: 40,
            ceilingHeightFt: 8,
            wallSegmentsFt: [],
            hasElectricDryer: true,
            switches: 1,
          },
          {
            id: "g",
            name: "Garage",
            type: "garage",
            floor: 1,
            areaSqFt: 400,
            ceilingHeightFt: 8,
            wallSegmentsFt: [],
            bays: 2,
            switches: 1,
          },
        ],
      }),
    );
    expect(result.wires.map((wire) => wire.cable)).toEqual(expect.arrayContaining(["12/2", "10/2", "10/3", "8/2", "4/2"]));
    expect(result.wires.some((wire) => wire.cable === "6/2")).toBe(false);
    expect(result.summary.r1430).toBe(1);
    expect(result.summary.wrGfci20).toBe(2);
    expect(result.summary.inUseCovers).toBe(2);
    expect(result.roughIn.some((line) => line.id === "ac-disconnect")).toBe(true);
    expect(result.flags.some((flag) => flag.id === "nm-60")).toBe(true);
    expect(result.flags.some((flag) => flag.id === "2108f")).toBe(true);
    expect(result.flags.some((flag) => flag.id === "gfci-250")).toBe(true);
    expect(result.flags.some((flag) => flag.id === "23085")).toBe(true);
  });

  it("uses 6/2 when the air handler is 55A or less and adds EV 6/3 when asked", () => {
    const modest = calculateTakeoff(
      house({
        bedrooms: 0,
        rooms: [],
        airHandler: true,
        airHandlerAmps: 55,
      }),
    );
    expect(modest.wires.some((wire) => wire.cable === "6/2")).toBe(true);
    expect(modest.wires.some((wire) => wire.cable === "4/2")).toBe(false);
    const ev = calculateTakeoff(house({ bedrooms: 0, rooms: [], evChargerRoughIn: true }));
    expect(ev.wires.some((wire) => wire.cable === "6/3")).toBe(true);
    expect(ev.summary.r1450).toBe(1);
  });

  it("adds a stair 3-way on a two-story house that did not mark one", () => {
    const result = calculateTakeoff(house({ stories: 2, bedrooms: 1 }));
    expect(result.summary.threeWay).toBe(2);
    expect(result.runs.some((run) => run.id === "travelers")).toBe(true);
    expect(threeWayRawFt(16, 8, 1)).toBe(26);
  });
});

describe("sample plans", () => {
  it.each([
    ["ranch", wakeRanch, ["14/2", "14/3", "12/2", "12/3", "10/2", "10/3", "6/3", "4/2"]],
    ["two-story", twoStory, ["14/2", "14/3", "12/2", "12/3", "10/2", "10/3", "8/2", "6/3", "4/2"]],
    ["townhome", townhome, ["14/2", "14/3", "12/2", "12/3", "10/2", "10/3", "6/3", "4/2"]],
  ] as const)("%s waste math, phases, and required cables stay consistent", (_name, sample, cables) => {
    const result = calculateTakeoff(sample);
    expect(result.wastePercent).toBe(15);
    for (const cable of cables) {
      expect(result.wires.some((wire) => wire.cable === cable)).toBe(true);
    }
    if (!sample.evChargerRoughIn && sample.airHandlerAmps > 55) {
      expect(result.wires.some((wire) => wire.cable === "6/2")).toBe(false);
    }
    for (const wire of result.wires) {
      const raw = result.runs.filter((run) => run.cable === wire.cable).reduce((sum, run) => sum + run.rawFt, 0);
      expect(wire.netFt).toBe(ceilFt(raw));
      expect(wire.wasteFt).toBe(Math.ceil(wire.netFt * (wire.wastePercent / 100)));
      expect(wire.totalFt).toBe(wire.netFt + wire.wasteFt);
      expect(wire.coilCount).toBe(Math.ceil(wire.totalFt / 250));
    }
    expect(result.summary.tr15).toBeGreaterThan(0);
    expect(result.summary.sabcCircuits).toBeGreaterThanOrEqual(2);
    expect(result.summary.wrGfci20).toBeGreaterThanOrEqual(2);
    expect(result.trimOut.every((line) => line.phase === "trim-out")).toBe(true);
    expect(result.roughIn.every((line) => line.phase === "rough-in")).toBe(true);
    expect(result.basis).toContain("2020");
    expect(result.summary.poles).toBeLessThanOrEqual(sample.panelSpaces);
  });

  it("keeps CO off an all-electric townhome with no garage", () => {
    const result = calculateTakeoff(townhome);
    expect(result.summary.comboAlarms).toBe(0);
    expect(result.summary.smokeAlarms).toBeGreaterThan(0);
    expect(townhome.attachedGarage).toBe(false);
  });

  it("puts combination alarms on the ranch because the garage is attached", () => {
    const result = calculateTakeoff(wakeRanch);
    expect(result.summary.comboAlarms).toBeGreaterThan(0);
    expect(result.summary.smokeAlarms).toBe(3);
  });
});
