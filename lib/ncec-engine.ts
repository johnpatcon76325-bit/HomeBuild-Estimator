/**
 * Deterministic residential takeoff for the 2020 North Carolina Electrical Code
 * (2020 NEC plus NC amendments) — the cycle OSFM currently enforces while the
 * 2023 NEC / 2024 NC code is delayed by S.L. 2025-2.
 *
 * Field-ordering aid only. Not a stamped design. The AHJ decides.
 */

import type { CableKey, HouseInput, RoomInput, RoomType } from "./types";

export const CODE_BASIS =
  "2020 North Carolina Electrical Code (2020 NEC with NC amendments). The 2023 NEC / 2024 NC State Building Code is delayed by S.L. 2025-2 and is not the enforced cycle.";

export const COIL_FT = 250;
export const SEGMENT_SPACING_FT = 12;
export const HALLWAY_MIN_FT = 10;
export const COUNTER_MIN_IN = 12;
export const COUNTER_SPACING_IN = 48;
export const ISLAND_MIN_LONG_IN = 24;
export const ISLAND_MIN_SHORT_IN = 12;
export const ISLAND_FIRST_SQFT = 9;
export const ISLAND_ADDITIONAL_SQFT = 18;
export const BOX_HEIGHT_FT = 1.5;
export const SWITCH_HEIGHT_FT = 4;
export const CEILING_WHIP_FT = 8;
export const SMOKE_LINK_FT = 18;
export const SMOKE_DROP_FT = 2;
export const THREE_WAY_TRAVEL_FT = 16;
export const STAIR_TRAVEL_FT = 20;
export const FAN_HORIZONTAL_FT = 6;
export const PORCH_LIGHT_FT = 15;
export const PORCH_LIGHTS = 2;
export const EXTERIOR_RUN_FT = 35;
export const MAX_GENERAL_PER_CIRCUIT = 8;
export const NAIL_PLATE_FACTOR = 0.35;
export const NAIL_PLATE_MIN = 10;
export const WIRE_NUTS_PER_BOX = 3;
export const STAPLE_SPACING_FT = 4.5;
export const GENERAL_LIGHTING_VA = 3;
export const NEAR_PANEL_HOMERUN_FT = 25;

export const CABLE_LABEL: Record<CableKey, string> = {
  "14/2": "14/2 NM-B",
  "14/3": "14/3 NM-B",
  "12/2": "12/2 NM-B",
  "12/3": "12/3 NM-B",
  "10/2": "10/2 NM-B",
  "10/3": "10/3 NM-B",
  "8/2": "8/2 NM-B",
  "8/3": "8/3 NM-B",
  "6/2": "6/2 NM-B",
  "6/3": "6/3 NM-B",
  "4/2": "4/2 NM-B",
};

export const CABLE_ORDER: CableKey[] = [
  "14/2",
  "14/3",
  "12/2",
  "12/3",
  "10/2",
  "10/3",
  "8/2",
  "8/3",
  "6/2",
  "6/3",
  "4/2",
];

const NM_60C: { max: number; gauge: "14" | "12" | "10" | "8" | "6" | "4" }[] = [
  { max: 15, gauge: "14" },
  { max: 20, gauge: "12" },
  { max: 30, gauge: "10" },
  { max: 40, gauge: "8" },
  { max: 55, gauge: "6" },
  { max: 70, gauge: "4" },
];

const HABITABLE: RoomType[] = ["living", "dining", "bedroom", "bonus", "office"];

export interface WireRun {
  id: string;
  cable: CableKey;
  label: string;
  article: string;
  fieldNote: string;
  rawFt: number;
}

export interface WireTotal {
  cable: CableKey;
  label: string;
  netFt: number;
  wasteFt: number;
  totalFt: number;
  wastePercent: number;
  coilSizeFt: number;
  coilCount: number;
  orderNote: string;
  uses: string[];
}

export interface MaterialLine {
  id: string;
  phase: "rough-in" | "trim-out";
  group: string;
  name: string;
  qty: number;
  unit: string;
  article: string;
  fieldNote: string;
  ahjVerify?: boolean;
}

export interface AhjFlag {
  id: string;
  title: string;
  detail: string;
  article: string;
}

export interface TakeoffSummary {
  tr15: number;
  tr20: number;
  gfci20: number;
  wrGfci20: number;
  inUseCovers: number;
  singlePole: number;
  threeWay: number;
  smokeAlarms: number;
  comboAlarms: number;
  r1430: number;
  r1450: number;
  recessed: number;
  generalCircuits: number;
  sabcCircuits: number;
  bathroomCircuits: number;
  lightingVa: number;
  poles: number;
  panelSpaces: number;
  boxCount: number;
}

export interface Takeoff {
  basis: string;
  wastePercent: number;
  runs: WireRun[];
  wires: WireTotal[];
  roughIn: MaterialLine[];
  trimOut: MaterialLine[];
  flags: AhjFlag[];
  warnings: string[];
  summary: TakeoffSummary;
}

interface Point {
  floor: number;
  dropFt: number;
  horizontalFt: number;
}

interface AlarmPlan {
  smokeOnly: number;
  combo: number;
}

export function clampWaste(percent: number): number {
  if (!Number.isFinite(percent)) return 15;
  return Math.min(30, Math.max(5, Math.round(percent)));
}

export function ceilFt(raw: number): number {
  if (raw <= 0) return 0;
  const rounded = Math.round(raw * 1000) / 1000;
  return Math.ceil(rounded - 1e-9);
}

export function applyWaste(rawFt: number, wastePercent: number): {
  netFt: number;
  wasteFt: number;
  totalFt: number;
  wastePercent: number;
  coilSizeFt: number;
  coilCount: number;
} {
  const waste = clampWaste(wastePercent);
  const netFt = ceilFt(rawFt);
  if (netFt <= 0) {
    return { netFt: 0, wasteFt: 0, totalFt: 0, wastePercent: waste, coilSizeFt: COIL_FT, coilCount: 0 };
  }
  const wasteFt = Math.ceil(netFt * (waste / 100));
  const totalFt = netFt + wasteFt;
  return {
    netFt,
    wasteFt,
    totalFt,
    wastePercent: waste,
    coilSizeFt: COIL_FT,
    coilCount: Math.ceil(totalFt / COIL_FT),
  };
}

export function receptacleDropFt(ceilingFt: number): number {
  return Math.max(4, ceilingFt - BOX_HEIGHT_FT);
}

export function switchDropFt(ceilingFt: number): number {
  return Math.max(3, ceilingFt - SWITCH_HEIGHT_FT);
}

export function branchRawFt(args: {
  homerunFt: number;
  horizontalFt: number;
  dropFt: number;
  makeupFt: number;
  terminations: number;
}): number {
  return args.homerunFt + args.horizontalFt + args.dropFt + args.makeupFt * args.terminations;
}

export function threeWayRawFt(travelFt: number, ceilingFt: number, makeupFt: number): number {
  return travelFt + 2 * switchDropFt(ceilingFt) + makeupFt * 2;
}

export function receptacleCountFromSegments(segmentsFt: number[]): number {
  return segmentsFt.reduce((sum, seg) => (seg >= 2 ? sum + Math.ceil(seg / SEGMENT_SPACING_FT) : sum), 0);
}

export function hallwayReceptacleCount(lengthFt: number): number {
  return lengthFt >= HALLWAY_MIN_FT ? 1 : 0;
}

export function countertopReceptacleCount(segmentsIn: number[]): number {
  return segmentsIn.reduce((sum, inches) => {
    if (inches < COUNTER_MIN_IN) return sum;
    return sum + Math.ceil(inches / COUNTER_SPACING_IN);
  }, 0);
}

/** 2020 NEC 210.52(C)(2). The delayed 2023 NEC dropped the mandatory island receptacle. */
export function islandReceptacleCount(sqFt: number, longIn: number, shortIn: number): number {
  if (longIn < ISLAND_MIN_LONG_IN || shortIn < ISLAND_MIN_SHORT_IN || sqFt <= 0) return 0;
  const extra = sqFt > ISLAND_FIRST_SQFT ? Math.ceil((sqFt - ISLAND_FIRST_SQFT) / ISLAND_ADDITIONAL_SQFT) : 0;
  return 1 + extra;
}

export function generalLightingVa(sqft: number): number {
  return Math.round(Math.max(0, sqft) * GENERAL_LIGHTING_VA);
}

export function waterHeaterBreaker(kw: number): number {
  const amps = ((kw * 1000) / 240) * 1.25;
  const standard = [20, 25, 30, 35, 40, 45, 50, 60, 70];
  const minimum = standard.find((size) => size >= amps) ?? 70;
  // A 4.5 kW heater is 23.4A at 125% (422.13), so 25A is the minimum standard size.
  // The next NM-B above 20A is 10 AWG, and storage heaters are commonly listed for
  // a 30A circuit (110.3(B)). Order 30A / 10/2 instead of a 25A breaker.
  if (minimum === 25) return 30;
  return minimum;
}

export interface CableChoice {
  cable: CableKey | null;
  breaker: number;
  note: string;
}

/**
 * 240 V feeder on NM-B. Ampacity is the 60°C column (NEC 334.80, Table 310.16)
 * and 240.4(D) for 14/12/10. `/2` is two hots + ground (white reidentified).
 * `/3` adds a neutral for a 14-30R or 14-50R.
 */
export function select240Cable(breakerAmps: number, neutral: boolean): CableChoice {
  const row = NM_60C.find((entry) => entry.max >= breakerAmps);
  if (!row) {
    return {
      cable: null,
      breaker: breakerAmps,
      note: `${breakerAmps}A exceeds 4 AWG NM-B at the 60°C column (70A). Use SER or conduit, and confirm terminations at 75°C (NEC 110.14(C)).`,
    };
  }
  const cable = `${row.gauge}/${neutral ? "3" : "2"}` as CableKey;
  let note = `${CABLE_LABEL[cable]} on a ${breakerAmps}A breaker. NM-B uses the 60°C column (NEC 334.80).`;
  if (row.gauge === "6" && breakerAmps > 50) {
    note += " 6 AWG copper is 55A at 60°C, not the 75°C value of 65A.";
  }
  if (row.gauge === "4") {
    note +=
      " 6/2 NM-B cannot feed a 60A breaker (55A at 60°C). 4/2 NM-B is 70A. A supply house may offer 6 AWG or 4 AWG SER if every termination is listed 75°C — get the inspector's OK before substituting.";
  }
  return { cable, breaker: breakerAmps, note };
}

export function describeRoom(room: RoomInput): string {
  if (room.type === "kitchen") {
    const wall = countertopReceptacleCount(room.counterSegmentsIn ?? []);
    const island = islandReceptacleCount(room.islandSqFt ?? 0, room.islandLongIn ?? 0, room.islandShortIn ?? 0);
    return `${wall + island} counter devices · two 20A small-appliance circuits`;
  }
  if (room.type === "hallway") {
    const length = room.hallwayLengthFt ?? 0;
    return hallwayReceptacleCount(length)
      ? `1 receptacle · hall is ${length} ft`
      : `No receptacle · hall is ${length} ft (under 10)`;
  }
  if (room.type === "bathroom" || room.type === "powder") {
    return `${Math.max(1, room.basins ?? 1)} basin device(s) · dedicated 20A GFCI`;
  }
  if (room.type === "laundry") {
    return room.hasElectricDryer ? "20A laundry + 30A dryer" : "20A laundry receptacle";
  }
  if (room.type === "garage") {
    return `${Math.max(1, room.bays ?? 1)} bay receptacle(s) · dedicated 20A GFCI`;
  }
  if (room.type === "utility") return "Mechanical room — no wall-space receptacles";
  const count = receptacleCountFromSegments(room.wallSegmentsFt);
  return `${count} × 15A TR · 15A AFCI`;
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function homerunFor(house: HouseInput, floor: number, nearPanel: boolean): number {
  let ft = house.homerunFt + (floor > 1 ? house.upstairsHomerunExtraFt : 0);
  if (nearPanel && house.panelInGarage) ft = Math.min(ft, NEAR_PANEL_HOMERUN_FT);
  return ft;
}

function pointsFromSegments(segments: number[], floor: number, dropFt: number): Point[] {
  const points: Point[] = [];
  for (const seg of segments) {
    if (seg < 2) continue;
    const count = Math.ceil(seg / SEGMENT_SPACING_FT);
    const each = seg / count;
    for (let i = 0; i < count; i += 1) points.push({ floor, dropFt, horizontalFt: each });
  }
  return points;
}

function circuitFromPoints(points: Point[], homerunFt: number, makeupFt: number): number {
  return branchRawFt({
    homerunFt,
    horizontalFt: points.reduce((sum, point) => sum + point.horizontalFt, 0),
    dropFt: points.reduce((sum, point) => sum + point.dropFt, 0),
    makeupFt,
    terminations: points.length + 1,
  });
}

function needsLightingOutlet(type: RoomType): boolean {
  return type !== "utility";
}

interface GangCount {
  g1: number;
  g2: number;
  g3: number;
}

function gangsForSwitches(switches: number): GangCount {
  if (switches <= 0) return { g1: 0, g2: 0, g3: 0 };
  if (switches === 1) return { g1: 1, g2: 0, g3: 0 };
  if (switches === 2) return { g1: 0, g2: 1, g3: 0 };
  if (switches === 3) return { g1: 0, g2: 0, g3: 1 };
  const g3 = Math.floor(switches / 3);
  const rem = switches % 3;
  if (rem === 2) return { g1: 0, g2: 1, g3 };
  return { g1: rem, g2: 0, g3 };
}

function alarmPlan(house: HouseInput): AlarmPlan {
  const bedroomRooms = house.rooms.filter((room) => room.type === "bedroom").length;
  const beds = Math.max(house.bedrooms, bedroomRooms);
  if (beds <= 0) return { smokeOnly: 0, combo: 0 };
  const outside = house.primarySleepingAreaSeparate ? 2 : 1;
  const storyAlarms = Math.max(outside, Math.max(1, house.stories));
  const co = house.attachedGarage || house.fuelFiredAppliances || house.forceCo;
  if (co) return { smokeOnly: beds, combo: storyAlarms };
  return { smokeOnly: beds + storyAlarms, combo: 0 };
}

function emptySummary(house: HouseInput): TakeoffSummary {
  return {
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
    lightingVa: generalLightingVa(house.statedSqFt),
    poles: 0,
    panelSpaces: house.panelSpaces,
    boxCount: 0,
  };
}

function addRun(runs: WireRun[], run: WireRun) {
  if (run.rawFt > 0) runs.push(run);
}

export function calculateTakeoff(house: HouseInput): Takeoff {
  const wastePercent = clampWaste(house.wastePercent);
  const makeup = house.boxMakeupFt > 0 ? house.boxMakeupFt : 1;
  const runs: WireRun[] = [];
  const warnings: string[] = [];
  const summary = emptySummary(house);
  const pinCount = (symbol: HouseInput["pins"][number]["symbol"]) =>
    house.pins.filter((pin) => pin.symbol === symbol).length;

  const g1Rec = { n: 0 };
  const gangs: GangCount = { g1: 0, g2: 0, g3: 0 };
  let ceilingBoxes = 0;
  let wpBoxes = 0;
  let fourSquare = 0;
  let recessed = 0;

  const breakers = {
    afci15: 0,
    afci20: 0,
    df20: 0,
    sp20: 0,
    p30: 0,
    p40: 0,
    p50: 0,
    p60: 0,
  };

  const generalByFloor = new Map<number, Point[]>();
  const pushGeneral = (point: Point) => {
    const list = generalByFloor.get(point.floor) ?? [];
    list.push(point);
    generalByFloor.set(point.floor, list);
  };

  for (const room of house.rooms) {
    const drop = receptacleDropFt(room.ceilingHeightFt);
    if (HABITABLE.includes(room.type)) {
      for (const point of pointsFromSegments(room.wallSegmentsFt, room.floor, drop)) pushGeneral(point);
    }
    if (room.type === "hallway") {
      const length = room.hallwayLengthFt ?? 0;
      if (hallwayReceptacleCount(length)) {
        pushGeneral({ floor: room.floor, dropFt: drop, horizontalFt: length });
      }
    }
  }

  for (let i = 0; i < pinCount("tr15"); i += 1) {
    pushGeneral({
      floor: 1,
      dropFt: receptacleDropFt(house.ceilingHeightFt),
      horizontalFt: SEGMENT_SPACING_FT,
    });
  }

  const floors = [...generalByFloor.keys()].sort((a, b) => a - b);
  for (const floor of floors) {
    const groups = chunk(generalByFloor.get(floor) ?? [], MAX_GENERAL_PER_CIRCUIT);
    groups.forEach((points, index) => {
      summary.generalCircuits += 1;
      summary.tr15 += points.length;
      g1Rec.n += points.length;
      breakers.afci15 += 1;
      addRun(runs, {
        id: `general-${floor}-${index + 1}`,
        cable: "14/2",
        label: `Floor ${floor} general receptacles, circuit ${index + 1}`,
        article: "NEC 210.52(A), 210.52(H), 210.12(A), 406.12",
        fieldNote:
          "Habitable rooms: no point along a wall space 2 ft or wider is more than 6 ft from a receptacle, so openings land about every 12 ft. Halls 10 ft and longer get one. 15A TR devices on a 15A AFCI breaker. 14/2 NM-B.",
        rawFt: circuitFromPoints(points, homerunFor(house, floor, false), makeup),
      });
    });
  }

  const kitchens = house.rooms.filter((room) => room.type === "kitchen");
  kitchens.forEach((room, kitchenIndex) => {
    const drop = receptacleDropFt(room.ceilingHeightFt);
    let wall = countertopReceptacleCount(room.counterSegmentsIn ?? []);
    const island = islandReceptacleCount(room.islandSqFt ?? 0, room.islandLongIn ?? 0, room.islandShortIn ?? 0);
    if (wall + island < 2) {
      wall += 2 - (wall + island);
      warnings.push(`${room.name}: counter count raised to two so each small-appliance circuit has a receptacle (NEC 210.11(C)(1)).`);
    }
    const counterFt = (room.counterSegmentsIn ?? []).reduce((sum, inches) => sum + Math.max(0, inches), 0) / 12;
    const wallPoints: Point[] = [];
    for (let i = 0; i < wall; i += 1) {
      wallPoints.push({
        floor: room.floor,
        dropFt: drop,
        horizontalFt: wall > 0 ? counterFt / wall : 4,
      });
    }
    const islandPoints: Point[] = [];
    const islandFt = (room.islandLongIn ?? 0) / 12;
    for (let i = 0; i < island; i += 1) {
      islandPoints.push({
        floor: room.floor,
        dropFt: drop,
        horizontalFt: island > 0 ? Math.max(4, islandFt / island) : 4,
      });
    }
    const points = [...wallPoints, ...islandPoints];
    const mid = Math.ceil(points.length / 2);
    const groups = [points.slice(0, mid), points.slice(mid)].filter((group) => group.length > 0);
    while (groups.length < 2) groups.push([]);
    summary.sabcCircuits += 2;
    summary.gfci20 += 2;
    summary.tr20 += Math.max(0, points.length - 2);
    g1Rec.n += points.length;
    breakers.afci20 += 2;
    groups.forEach((group, index) => {
      addRun(runs, {
        id: `sabc-${kitchenIndex + 1}-${index + 1}`,
        cable: "12/2",
        label: `${room.name} small-appliance circuit ${index + 1}`,
        article: "NEC 210.11(C)(1), 210.52(C), 210.8(A)(6), 210.12(A)",
        fieldNote:
          "Two 20A small-appliance circuits, 12/2 NM-B. Counter receptacles sit so no point along the wall line is more than 24 in. from one (48 in. spacing). The first device on each circuit is a 20A GFCI TR on the wall, where the reset stays reachable. Downstream counter and island devices are 20A TR. Island count follows 2020 NEC 210.52(C)(2).",
        rawFt: circuitFromPoints(
          group.length > 0 ? group : [{ floor: room.floor, dropFt: drop, horizontalFt: 4 }],
          homerunFor(house, room.floor, false),
          makeup,
        ),
      });
    });

    const appliance = (
      id: string,
      label: string,
      article: string,
      fieldNote: string,
      breaker: "afci20" | "df20",
    ) => {
      if (breaker === "afci20") breakers.afci20 += 1;
      else breakers.df20 += 1;
      summary.tr20 += 1;
      g1Rec.n += 1;
      addRun(runs, {
        id,
        cable: "12/2",
        label,
        article,
        fieldNote,
        rawFt: branchRawFt({
          homerunFt: homerunFor(house, room.floor, false),
          horizontalFt: 0,
          dropFt: drop,
          makeupFt: makeup,
          terminations: 2,
        }),
      });
    };

    if (room.hasDishwasher) {
      appliance(
        `dw-${room.id}`,
        `${room.name} dishwasher`,
        "NEC 210.12(A), 210.8(A)(7), 422.10",
        "Dedicated 20A, 12/2. Kitchen location needs AFCI. A dishwasher within 6 ft of the sink needs GFCI, and the reset has to be reachable, so this takeoff uses a 20A dual-function breaker.",
        "df20",
      );
    }
    if (room.hasDisposal) {
      breakers.df20 += 1;
      summary.tr20 += 1;
      g1Rec.n += 1;
      gangs.g1 += 1;
      summary.singlePole += 1;
      addRun(runs, {
        id: `disposal-${room.id}`,
        cable: "12/2",
        label: `${room.name} disposal feed`,
        article: "NEC 210.12(A), 210.8(A)(7), 404.2(C)",
        fieldNote:
          "12/2 homerun to the disposal receptacle. Dual-function breaker: the receptacle is under the sink, so a GFCI device there would not be readily accessible.",
        rawFt: branchRawFt({
          homerunFt: homerunFor(house, room.floor, false),
          horizontalFt: 0,
          dropFt: drop,
          makeupFt: makeup,
          terminations: 2,
        }),
      });
      addRun(runs, {
        id: `disposal-switch-${room.id}`,
        cable: "12/3",
        label: `${room.name} disposal switch loop`,
        article: "NEC 404.2(C)",
        fieldNote:
          "12/3 from the disposal box up to the switch so the switch box has a neutral. Do not use a switch loop that steals the white.",
        rawFt: branchRawFt({
          homerunFt: 0,
          horizontalFt: 4,
          dropFt: switchDropFt(room.ceilingHeightFt),
          makeupFt: makeup,
          terminations: 2,
        }),
      });
    }
    if (room.hasMicrowave) {
      appliance(
        `mw-${room.id}`,
        `${room.name} microwave`,
        "NEC 210.12(A), 422.10",
        "Dedicated 20A, 12/2, AFCI. Confirm the nameplate. If the inspector treats it as a counter or sink receptacle, swap the breaker for dual-function.",
        "afci20",
      );
    }
    if (room.hasRefrigerator) {
      appliance(
        `ref-${room.id}`,
        `${room.name} refrigerator`,
        "NEC 210.52(B)(1) Exception No. 2, 210.12(A)",
        "Individual 20A, 12/2, so the fridge is off the small-appliance circuits. 2020 GFCI for kitchens applies to countertop receptacles, not this one, unless the AHJ says otherwise.",
        "afci20",
      );
    }
    if (room.hasElectricRange) {
      const choice = select240Cable(50, true);
      summary.r1450 += 1;
      breakers.p50 += 1;
      fourSquare += 1;
      if (choice.cable) {
        addRun(runs, {
          id: `range-${room.id}`,
          cable: choice.cable,
          label: `${room.name} electric range`,
          article: "NEC 210.19(A), 220.55, 334.80, 406.12",
          fieldNote: `50A ${choice.cable === "6/3" ? "6/3 NM-B" : CABLE_LABEL[choice.cable]} to a 14-50R. ${choice.note} Demand factors in 220.55 can be smaller; new-build spec here is a 50A circuit. Confirm the 2-pole GFCI question with the AHJ (flag below).`,
          rawFt: branchRawFt({
            homerunFt: homerunFor(house, room.floor, false),
            horizontalFt: 0,
            dropFt: drop,
            makeupFt: makeup,
            terminations: 2,
          }),
        });
      }
    }
  });

  const baths = house.rooms.filter((room) => room.type === "bathroom" || room.type === "powder");
  if (baths.length > 0) {
    summary.bathroomCircuits = house.combineBathroomCircuits ? 1 : baths.length;
    if (!house.combineBathroomCircuits) breakers.sp20 += baths.length;
    else breakers.sp20 += 1;
    const bathPoints = baths.map((room) => {
      const basins = Math.max(1, room.basins ?? 1);
      const drop = receptacleDropFt(room.ceilingHeightFt);
      summary.gfci20 += 1;
      summary.tr20 += Math.max(0, basins - 1);
      g1Rec.n += basins;
      const points: Point[] = [];
      for (let i = 0; i < basins; i += 1) {
        points.push({ floor: room.floor, dropFt: drop, horizontalFt: basins > 1 ? 4 : 2 });
      }
      return { room, points };
    });
    if (house.combineBathroomCircuits) {
      const all = bathPoints.flatMap((entry) => entry.points);
      const floor = Math.max(...all.map((point) => point.floor));
      addRun(runs, {
        id: "bath-shared",
        cable: "12/2",
        label: "Shared bathroom receptacle circuit",
        article: "NEC 210.11(C)(3), 210.52(D), 210.8(A)(1)",
        fieldNote:
          "One 20A circuit may serve receptacle outlets in more than one bathroom, and no other outlets. Each bathroom still gets its own GFCI TR so a trip is local and the reset is in that room.",
        rawFt: circuitFromPoints(all, homerunFor(house, floor, false), makeup),
      });
    } else {
      bathPoints.forEach(({ room, points }) => {
        addRun(runs, {
          id: `bath-${room.id}`,
          cable: "12/2",
          label: `${room.name} bathroom receptacles`,
          article: "NEC 210.11(C)(3), 210.52(D), 210.8(A)(1)",
          fieldNote:
            "Dedicated 20A, 12/2, one GFCI TR within 36 in. of each basin (extra basins are 20A TR on the load side). Code also allows one 20A circuit to feed every bathroom's receptacles. This takeoff pulls one per bathroom, which is the usual NC new-build spec. Bathrooms are not on the 2020 AFCI list.",
          rawFt: circuitFromPoints(points, homerunFor(house, room.floor, false), makeup),
        });
      });
    }
  }

  house.rooms
    .filter((room) => room.type === "laundry")
    .forEach((room) => {
      const drop = receptacleDropFt(room.ceilingHeightFt);
      summary.gfci20 += 1;
      g1Rec.n += 1;
      breakers.afci20 += 1;
      addRun(runs, {
        id: `laundry-${room.id}`,
        cable: "12/2",
        label: `${room.name} laundry receptacles`,
        article: "NEC 210.11(C)(2), 210.52(F), 210.8(A)(10), 210.12(A)",
        fieldNote: "Dedicated 20A laundry circuit, 12/2, GFCI TR device plus a 20A AFCI breaker. Nothing else on this circuit.",
        rawFt: branchRawFt({
          homerunFt: homerunFor(house, room.floor, false),
          horizontalFt: 0,
          dropFt: drop,
          makeupFt: makeup,
          terminations: 2,
        }),
      });
      if (room.hasElectricDryer) {
        summary.r1430 += 1;
        breakers.p30 += 1;
        fourSquare += 1;
        addRun(runs, {
          id: `dryer-${room.id}`,
          cable: "10/3",
          label: `${room.name} electric dryer`,
          article: "NEC 220.54, 334.80, 240.4(D), 210.8(A)(10)",
          fieldNote:
            "30A 10/3 NM-B to a 14-30R. 10 AWG copper is limited to 30A. The laundry 250V receptacle is inside the 2020 GFCI rule — confirm the 2-pole GFCI breaker with the AHJ before you buy it.",
          rawFt: branchRawFt({
            homerunFt: homerunFor(house, room.floor, false),
            horizontalFt: 0,
            dropFt: drop,
            makeupFt: makeup,
            terminations: 2,
          }),
        });
      }
    });

  house.rooms
    .filter((room) => room.type === "garage")
    .forEach((room) => {
      const count = Math.max(1, room.bays ?? 1);
      const drop = receptacleDropFt(room.ceilingHeightFt);
      summary.gfci20 += 1;
      summary.tr20 += Math.max(0, count - 1);
      g1Rec.n += count;
      breakers.sp20 += 1;
      const points: Point[] = [];
      for (let i = 0; i < count; i += 1) {
        points.push({ floor: room.floor, dropFt: drop, horizontalFt: count > 1 ? 12 : 6 });
      }
      addRun(runs, {
        id: `garage-${room.id}`,
        cable: "12/2",
        label: `${room.name} garage receptacles`,
        article: "NEC 210.11(C)(4), 210.52(G), 210.8(A)(2)",
        fieldNote:
          "Dedicated 20A garage circuit, 12/2. First device is a GFCI TR; extra bays are 20A TR on the load side. 210.11(C)(4) is a 2020 rule. If this permit is truly on the 2017 code by reference, ask the inspector — most new builds still pull the circuit. Garages are not on the 2020 AFCI list.",
        rawFt: circuitFromPoints(points, homerunFor(house, room.floor, true), makeup),
      });
    });

  const exteriorPoints: Point[] = [];
  const exteriorDrop = receptacleDropFt(house.ceilingHeightFt);
  for (let i = 0; i < PORCH_LIGHTS; i += 1) {
    exteriorPoints.push({ floor: 1, dropFt: exteriorDrop, horizontalFt: i === 0 ? 8 : EXTERIOR_RUN_FT });
  }
  summary.wrGfci20 += PORCH_LIGHTS;
  summary.inUseCovers += PORCH_LIGHTS;
  wpBoxes += PORCH_LIGHTS;
  if (house.heatPump || house.airHandler) {
    exteriorPoints.push({ floor: 1, dropFt: exteriorDrop, horizontalFt: 10 });
    summary.gfci20 += 1;
    g1Rec.n += 1;
  }
  breakers.sp20 += 1;
  addRun(runs, {
    id: "exterior",
    cable: "12/2",
    label: "Exterior receptacles",
    article: "NEC 210.52(E), 210.8(A)(3), 406.9(B)(1), 210.63",
    fieldNote:
      "Front and back 20A WR GFCI receptacles with extra-duty in-use covers. One 20A 12/2 circuit. If there is a heat pump or air handler, a 20A GFCI TR service receptacle is on this circuit (NEC 210.63, within 25 ft of the equipment).",
    rawFt: circuitFromPoints(exteriorPoints, homerunFor(house, 1, house.panelInGarage), makeup),
  });

  for (let i = 0; i < pinCount("wr"); i += 1) {
    summary.wrGfci20 += 1;
    summary.inUseCovers += 1;
    wpBoxes += 1;
    addRun(runs, {
      id: `extra-wr-${i + 1}`,
      cable: "12/2",
      label: `Extra WR receptacle ${i + 1}`,
      article: "NEC 210.8(A)(3), 406.9(B)(1)",
      fieldNote: "Pinned above the front/back minimum. 20A WR GFCI and an extra-duty in-use cover.",
      rawFt: branchRawFt({
        homerunFt: 0,
        horizontalFt: 12,
        dropFt: exteriorDrop,
        makeupFt: makeup,
        terminations: 1,
      }),
    });
  }

  for (let i = 0; i < pinCount("gfci20"); i += 1) {
    summary.gfci20 += 1;
    g1Rec.n += 1;
    addRun(runs, {
      id: `extra-gfci-${i + 1}`,
      cable: "12/2",
      label: `Extra 20A GFCI ${i + 1}`,
      article: "NEC 210.8(A), 406.12",
      fieldNote: "Pinned 20A GFCI TR added on top of the room-spec count, with a 12/2 allowance.",
      rawFt: branchRawFt({
        homerunFt: 0,
        horizontalFt: 12,
        dropFt: receptacleDropFt(house.ceilingHeightFt),
        makeupFt: makeup,
        terminations: 1,
      }),
    });
  }

  if (house.electricWaterHeater) {
    const breaker = waterHeaterBreaker(house.waterHeaterKw);
    const choice = select240Cable(breaker, false);
    if (breaker <= 30) breakers.p30 += 1;
    else if (breaker <= 40) breakers.p40 += 1;
    else if (breaker <= 50) breakers.p50 += 1;
    else breakers.p60 += 1;
    if (choice.cable) {
      addRun(runs, {
        id: "water-heater",
        cable: choice.cable,
        label: "Electric water heater",
        article: "NEC 422.13, 334.80",
        fieldNote: `Treated as a continuous load (125%). ${house.waterHeaterKw} kW lands on a ${breaker}A breaker. ${choice.note} No neutral — white reidentified as a hot.`,
        rawFt: branchRawFt({
          homerunFt: homerunFor(house, 1, house.panelInGarage),
          horizontalFt: 8,
          dropFt: receptacleDropFt(house.ceilingHeightFt),
          makeupFt: makeup,
          terminations: 2,
        }),
      });
    }
  }

  if (house.heatPump) {
    const choice = select240Cable(house.condenserAmps, false);
    if (house.condenserAmps <= 30) breakers.p30 += 1;
    else breakers.p40 += 1;
    if (choice.cable) {
      addRun(runs, {
        id: "condenser",
        cable: choice.cable,
        label: `Heat pump condenser (${house.condenserAmps}A allowance)`,
        article: "NEC 440.32, 440.22, 440.14, 210.8(F)",
        fieldNote: `${choice.note} Placeholder until the nameplate MCA and MOCP are in hand. A 60A non-fused disconnect goes within sight of the unit. Ask the AHJ whether 210.8(F) GFCI applies to this outdoor outlet.`,
        rawFt: branchRawFt({
          homerunFt: homerunFor(house, 1, house.panelInGarage),
          horizontalFt: 25,
          dropFt: 6,
          makeupFt: makeup,
          terminations: 2,
        }),
      });
    }
  }

  if (house.airHandler) {
    const choice = select240Cable(house.airHandlerAmps, false);
    if (house.airHandlerAmps <= 30) breakers.p30 += 1;
    else if (house.airHandlerAmps <= 40) breakers.p40 += 1;
    else if (house.airHandlerAmps <= 55) breakers.p50 += 1;
    else breakers.p60 += 1;
    if (choice.cable) {
      addRun(runs, {
        id: "air-handler",
        cable: choice.cable,
        label: `Air handler / heat kit (${house.airHandlerAmps}A allowance)`,
        article: "NEC 334.80, Table 310.16, 424.3",
        fieldNote: choice.note + " Size the real circuit from the heat-kit nameplate, not this allowance.",
        rawFt: branchRawFt({
          homerunFt: homerunFor(house, 1, false),
          horizontalFt: 10,
          dropFt: receptacleDropFt(house.ceilingHeightFt),
          makeupFt: makeup,
          terminations: 2,
        }),
      });
    } else {
      warnings.push(choice.note);
    }
  }

  if (house.evChargerRoughIn) {
    const choice = select240Cable(50, true);
    summary.r1450 += 1;
    breakers.p50 += 1;
    fourSquare += 1;
    if (choice.cable) {
      addRun(runs, {
        id: "ev",
        cable: choice.cable,
        label: "EV charger rough-in",
        article: "NEC 625.40, 625.41, 334.80",
        fieldNote:
          "Optional 50A 6/3 NM-B to a 14-50R box in the garage. Wire and breaker are rough-in; the receptacle is on the trim list. A hardwired EVSE later may not want the neutral — confirm before the drywall is on.",
        rawFt: branchRawFt({
          homerunFt: homerunFor(house, 1, true),
          horizontalFt: 12,
          dropFt: receptacleDropFt(house.ceilingHeightFt),
          makeupFt: makeup,
          terminations: 2,
        }),
      });
    }
  }

  for (let i = 0; i < pinCount("dedicated240"); i += 1) {
    summary.r1450 += 1;
    breakers.p50 += 1;
    fourSquare += 1;
    addRun(runs, {
      id: `extra-240-${i + 1}`,
      cable: "6/3",
      label: `Extra 240V circuit ${i + 1}`,
      article: "NEC 334.80, 210.8(A)",
      fieldNote: "Pinned dedicated 240V. Ordered as a 50A 6/3 NM-B and a 14-50R. Change the gauge if the nameplate is not a 50A receptacle.",
      rawFt: branchRawFt({
        homerunFt: homerunFor(house, 1, false),
        horizontalFt: 8,
        dropFt: receptacleDropFt(house.ceilingHeightFt),
        makeupFt: makeup,
        terminations: 2,
      }),
    });
  }

  const lightByFloor = new Map<number, number>();
  const addLight = (floor: number, raw: number) => {
    lightByFloor.set(floor, (lightByFloor.get(floor) ?? 0) + raw);
  };
  let light143 = 0;
  const lightNotes: string[] = [];
  const roomLight14 = (room: RoomInput): number => {
    const sw = switchDropFt(room.ceilingHeightFt);
    const switches = room.switches ?? 0;
    const recessedLights = room.recessedLights ?? 0;
    if (room.fanLight) {
      const extraLoads = Math.max(0, switches - 2);
      return sw + makeup + extraLoads * (CEILING_WHIP_FT + makeup) + recessedLights * (CEILING_WHIP_FT + makeup);
    }
    if (recessedLights > 0) {
      return recessedLights * (CEILING_WHIP_FT + makeup) + (switches > 0 ? sw + makeup : 0);
    }
    if (needsLightingOutlet(room.type)) {
      return CEILING_WHIP_FT + makeup + (switches > 0 ? sw + makeup : 0);
    }
    return 0;
  };

  house.rooms.forEach((room) => {
    const sw = switchDropFt(room.ceilingHeightFt);
    const pairs = room.threeWayPairs ?? 0;
    const switches = room.switches ?? 0;
    const recessedLights = room.recessedLights ?? 0;
    recessed += recessedLights;
    summary.recessed += recessedLights;
    const gang = gangsForSwitches(switches);
    gangs.g1 += gang.g1 + pairs * 2;
    gangs.g2 += gang.g2;
    gangs.g3 += gang.g3;
    summary.singlePole += switches;
    summary.threeWay += pairs * 2;
    addLight(room.floor, roomLight14(room));
    if (room.fanLight) {
      light143 += sw + FAN_HORIZONTAL_FT + makeup * 2;
      ceilingBoxes += 1;
      lightNotes.push(`${room.name} fan/light on 14/3`);
    } else if (recessedLights === 0 && needsLightingOutlet(room.type)) {
      ceilingBoxes += 1;
    }
    if (pairs > 0) {
      light143 += pairs * threeWayRawFt(room.isStair ? STAIR_TRAVEL_FT : THREE_WAY_TRAVEL_FT, room.ceilingHeightFt, makeup);
      lightNotes.push(`${room.name} ${pairs} three-way pair(s)`);
    }
  });

  const stairPairs = house.rooms.filter((room) => room.isStair).reduce((sum, room) => sum + (room.threeWayPairs ?? 0), 0);
  if (house.stories > 1 && stairPairs === 0) {
    light143 += threeWayRawFt(STAIR_TRAVEL_FT, house.ceilingHeightFt, makeup);
    summary.threeWay += 2;
    gangs.g1 += 2;
    lightNotes.push("Stair 3-way (added — no stair hall was marked)");
  }

  const porchDrop = switchDropFt(house.ceilingHeightFt);
  addLight(1, PORCH_LIGHTS * (PORCH_LIGHT_FT + porchDrop + makeup * 2));
  summary.singlePole += PORCH_LIGHTS;
  gangs.g1 += PORCH_LIGHTS;
  wpBoxes += PORCH_LIGHTS;
  lightNotes.push("Front and back porch lights");

  const extraSwitches = pinCount("switch");
  if (extraSwitches > 0) {
    addLight(1, extraSwitches * (porchDrop + CEILING_WHIP_FT + makeup * 2));
    summary.singlePole += extraSwitches;
    gangs.g1 += extraSwitches;
    lightNotes.push(`${extraSwitches} pinned switch(es)`);
  }
  const extraThree = pinCount("threeWay");
  if (extraThree > 0) {
    const pairs = Math.ceil(extraThree / 2);
    light143 += pairs * threeWayRawFt(THREE_WAY_TRAVEL_FT, house.ceilingHeightFt, makeup);
    summary.threeWay += extraThree;
    gangs.g1 += extraThree;
    if (extraThree % 2 === 1) {
      warnings.push("3-way pins are an odd number. Cable is rounded up to a full traveler pair; the device count matches the pins.");
    }
  }

  const alarms = alarmPlan(house);
  summary.smokeAlarms = alarms.smokeOnly;
  summary.comboAlarms = alarms.combo;
  const alarmTotal = alarms.smokeOnly + alarms.combo;
  if (alarmTotal > 0) {
    addLight(1, CEILING_WHIP_FT + makeup);
    ceilingBoxes += alarmTotal;
    addRun(runs, {
      id: "smokes",
      cable: "14/3",
      label: "Smoke/CO interconnect",
      article: "NC Residential Code R314, R315",
      fieldNote:
        "14/3 NM-B between alarms (power, neutral, interconnect). Bedroom alarms are smoke-only. Hall and story alarms are combination smoke/CO when the house has an attached garage, fuel-fired appliances, or you force CO. All-electric detached homes with no garage do not get CO by R315.",
      rawFt: (alarmTotal - 1) * SMOKE_LINK_FT + alarmTotal * SMOKE_DROP_FT + alarmTotal * makeup,
    });
  }
  if (light143 > 0) {
    addRun(runs, {
      id: "travelers",
      cable: "14/3",
      label: "3-way travelers and fan/light leads",
      article: "NEC 210.70, 404.2(C), 334.15",
      fieldNote:
        "14/3 between 3-way switches, and 14/3 from a bath switch box to a fan/light so both switched hots and the neutral are in one cable. " +
        (lightNotes.filter((note) => note.includes("14/3") || note.includes("three-way") || note.includes("Stair")).join("; ") || ""),
      rawFt: light143,
    });
  }

  const lightingFloors = Math.max(1, house.stories, ...house.rooms.map((room) => room.floor), ...lightByFloor.keys());
  for (let floor = 1; floor <= lightingFloors; floor += 1) {
    const share = lightByFloor.get(floor) ?? 0;
    if (floor > 1 && share <= 0) continue;
    breakers.afci15 += 1;
    addRun(runs, {
      id: `lighting-${floor}`,
      cable: "14/2",
      label: `Floor ${floor} lighting`,
      article: "NEC 210.70, 210.12(A), 334.15",
      fieldNote:
        floor === 1
          ? `Switched lighting outlets, porch lights, and the smoke-alarm power tap. ${lightNotes.join("; ") || "General lighting."}`
          : "Upstairs lighting homerun plus the whips on this floor. Traveler cable is in the 14/3 total.",
      rawFt: homerunFor(house, floor, false) + makeup + share,
    });
  }

  const roomArea = house.rooms.reduce((sum, room) => sum + (room.areaSqFt || 0), 0);
  if (house.statedSqFt > 0 && roomArea > 0 && Math.abs(roomArea - house.statedSqFt) / house.statedSqFt > 0.25) {
    warnings.push(
      `Room areas add up to ${Math.round(roomArea)} sq ft versus the stated ${house.statedSqFt} sq ft. Closets and walls explain a small gap; a large one means a room is missing or the stated size is wrong.`,
    );
  }

  const wires: WireTotal[] = CABLE_ORDER.map((cable) => {
    const cableRuns = runs.filter((run) => run.cable === cable);
    const raw = cableRuns.reduce((sum, run) => sum + run.rawFt, 0);
    const math = applyWaste(raw, wastePercent);
    if (math.netFt <= 0) return null;
    const heavy = ["10/2", "10/3", "8/2", "8/3", "6/2", "6/3", "4/2"].includes(cable);
    const orderNote =
      heavy && math.totalFt < COIL_FT
        ? `Ask for a ${math.totalFt} ft cut. A full ${COIL_FT} ft coil also covers it (${math.coilCount} coil) and usually costs more.`
        : `${math.coilCount} × ${COIL_FT} ft coil${math.coilCount === 1 ? "" : "s"}.`;
    return {
      cable,
      label: CABLE_LABEL[cable],
      netFt: math.netFt,
      wasteFt: math.wasteFt,
      totalFt: math.totalFt,
      wastePercent: math.wastePercent,
      coilSizeFt: COIL_FT,
      coilCount: math.coilCount,
      orderNote,
      uses: cableRuns.map((run) => run.label),
    };
  }).filter((row): row is WireTotal => row !== null);

  const netAll = wires.reduce((sum, wire) => sum + wire.netFt, 0);
  const stapleQty = ceilFt(netAll / STAPLE_SPACING_FT);
  const boxCount = g1Rec.n + gangs.g1 + gangs.g2 + gangs.g3 + ceilingBoxes + wpBoxes + fourSquare;
  summary.boxCount = boxCount;
  const nailPlates = Math.max(NAIL_PLATE_MIN, Math.ceil(boxCount * NAIL_PLATE_FACTOR));
  const wireNuts = Math.ceil(boxCount * WIRE_NUTS_PER_BOX);

  summary.poles =
    breakers.afci15 +
    breakers.afci20 +
    breakers.df20 +
    breakers.sp20 +
    breakers.p30 * 2 +
    breakers.p40 * 2 +
    breakers.p50 * 2 +
    breakers.p60 * 2;
  if (summary.poles > house.panelSpaces) {
    warnings.push(`Branch breakers need ${summary.poles} spaces and this panel has ${house.panelSpaces}. Step up the panel or split the gear.`);
  }
  if (pinCount("panel") > 1) {
    warnings.push("More than one panel pin is on the plan. The takeoff still assumes one service panel.");
  }

  const rough: MaterialLine[] = [];
  const pushRough = (line: MaterialLine) => {
    if (line.qty > 0) rough.push(line);
  };

  pushRough({
    id: "panel",
    phase: "rough-in",
    group: "Service",
    name: `${house.panelAmps}A main-breaker load center, ${house.panelSpaces} spaces, copper bus`,
    qty: 1,
    unit: "ea",
    article: "NEC 230.70, 408.36",
    fieldNote: "Confirm the brand before any breaker on this list is ordered. Indoor NEMA 1 is typical in a garage. Leave the directory blank until trim.",
  });
  pushRough({
    id: "emergency-disconnect",
    phase: "rough-in",
    group: "Service",
    name: `${house.panelAmps}A outdoor emergency disconnect (or a meter-main that qualifies)`,
    qty: 1,
    unit: "ea",
    article: "NEC 230.85",
    fieldNote:
      "One- and two-family dwellings need an outdoor emergency disconnect. The delayed 2023 NC amendment says a meter-panel with a main breaker can qualify. Ask Wake County (or the AHJ on this permit) before you skip a separate disconnect.",
    ahjVerify: true,
  });
  if (house.heatPump) {
    pushRough({
      id: "ac-disconnect",
      phase: "rough-in",
      group: "Mechanical",
      name: "60A non-fused AC disconnect, NEMA 3R",
      qty: 1,
      unit: "ea",
      article: "NEC 440.14",
      fieldNote: "Within sight of the condenser. A 60A switch is fine ahead of a 30A or 40A breaker. Fuse it only if the nameplate says so.",
    });
  }

  pushRough({
    id: "brk-afci-15",
    phase: "rough-in",
    group: "Breakers",
    name: "15A 1-pole AFCI breaker",
    qty: breakers.afci15,
    unit: "ea",
    article: "NEC 210.12(A)",
    fieldNote: "General receptacle and lighting circuits. Match the panel brand.",
  });
  pushRough({
    id: "brk-afci-20",
    phase: "rough-in",
    group: "Breakers",
    name: "20A 1-pole AFCI breaker",
    qty: breakers.afci20,
    unit: "ea",
    article: "NEC 210.12(A)",
    fieldNote: "Small-appliance, laundry, microwave, and refrigerator circuits. GFCI is at the receptacle where the reset is reachable.",
  });
  pushRough({
    id: "brk-df-20",
    phase: "rough-in",
    group: "Breakers",
    name: "20A 1-pole dual-function AFCI/GFCI breaker",
    qty: breakers.df20,
    unit: "ea",
    article: "NEC 210.12(A), 210.8(A)(7)",
    fieldNote: "Dishwasher and disposal. A GFCI receptacle under the sink is not readily accessible.",
  });
  pushRough({
    id: "brk-20",
    phase: "rough-in",
    group: "Breakers",
    name: "20A 1-pole standard breaker",
    qty: breakers.sp20,
    unit: "ea",
    article: "NEC 210.11(C)(3), 210.11(C)(4)",
    fieldNote: "Bathroom, garage, and exterior circuits. Those rooms are not on the 2020 AFCI list. GFCI is at the device.",
  });
  pushRough({
    id: "brk-30-2",
    phase: "rough-in",
    group: "Breakers",
    name: "30A 2-pole breaker",
    qty: breakers.p30,
    unit: "ea",
    article: "NEC 240.6, 422.13, 440.22",
    fieldNote: "Water heater, dryer, or a 30A condenser. Add a 2-pole GFCI only if the AHJ requires it for a 250V receptacle.",
    ahjVerify: summary.r1430 > 0,
  });
  pushRough({
    id: "brk-40-2",
    phase: "rough-in",
    group: "Breakers",
    name: "40A 2-pole breaker",
    qty: breakers.p40,
    unit: "ea",
    article: "NEC 440.22, 334.80",
    fieldNote: "40A condenser allowance uses 8/2 NM-B, not 10/2. 10 AWG NM-B stops at 30A.",
  });
  pushRough({
    id: "brk-50-2",
    phase: "rough-in",
    group: "Breakers",
    name: "50A 2-pole breaker",
    qty: breakers.p50,
    unit: "ea",
    article: "NEC 210.19, 625.41",
    fieldNote: "Range, EV rough-in, or a 50–55A air handler. 6 AWG NM-B is legal here (55A at 60°C).",
  });
  pushRough({
    id: "brk-60-2",
    phase: "rough-in",
    group: "Breakers",
    name: "60A 2-pole breaker",
    qty: breakers.p60,
    unit: "ea",
    article: "NEC 334.80, 424.3",
    fieldNote: "60A air-handler allowance. Pair it with 4/2 NM-B, not 6/2 NM-B.",
  });

  pushRough({
    id: "box-1",
    phase: "rough-in",
    group: "Boxes",
    name: "1-gang 22 cu. in. nail-on box",
    qty: g1Rec.n + gangs.g1,
    unit: "ea",
    article: "NEC 314.16",
    fieldNote: "22 cu. in. so a GFCI and a pigtail fit. Count is receptacles plus single-gang switch locations.",
  });
  pushRough({
    id: "box-2",
    phase: "rough-in",
    group: "Boxes",
    name: "2-gang nail-on box",
    qty: gangs.g2,
    unit: "ea",
    article: "NEC 314.16",
    fieldNote: "Bath fan/light pairs and any two switches that share a location.",
  });
  pushRough({
    id: "box-3",
    phase: "rough-in",
    group: "Boxes",
    name: "3-gang nail-on box",
    qty: gangs.g3,
    unit: "ea",
    article: "NEC 314.16",
    fieldNote: "Three switches at one location, typically the primary bath.",
  });
  pushRough({
    id: "box-ceiling",
    phase: "rough-in",
    group: "Boxes",
    name: "4 in. round ceiling box with bar hanger",
    qty: ceilingBoxes,
    unit: "ea",
    article: "NEC 314.27, 210.70",
    fieldNote: "Center lights, bath fans, and smoke boxes. Recessed housings are a separate line.",
  });
  pushRough({
    id: "box-wp",
    phase: "rough-in",
    group: "Boxes",
    name: "Weatherproof box (exterior receptacle or porch light)",
    qty: wpBoxes,
    unit: "ea",
    article: "NEC 314.15, 406.9",
    fieldNote: "Front/back receptacles and porch lights. Use extra-duty covers on the receptacles at trim.",
  });
  pushRough({
    id: "box-4sq",
    phase: "rough-in",
    group: "Boxes",
    name: "4 in. square box, 2-1/8 in. deep, with 1-gang mud ring (240V)",
    qty: fourSquare,
    unit: "ea",
    article: "NEC 314.16",
    fieldNote: "Range, dryer, EV, and any pinned 240V receptacle.",
  });
  pushRough({
    id: "housing",
    phase: "rough-in",
    group: "Boxes",
    name: "IC-rated new-construction recessed housing",
    qty: recessed,
    unit: "ea",
    article: "NEC 410.116",
    fieldNote: "Housings at rough. LED trims are on the trim-out list. Keep the can off the insulation.",
  });
  pushRough({
    id: "staples",
    phase: "rough-in",
    group: "Support",
    name: "NM cable staples",
    qty: stapleQty,
    unit: "ea",
    article: "NEC 334.30",
    fieldNote: `About one staple per ${STAPLE_SPACING_FT} ft of net cable, which also covers the staple within 12 in. of each box. Buy them by the box.`,
  });
  pushRough({
    id: "nail-plates",
    phase: "rough-in",
    group: "Support",
    name: "Nail plates",
    qty: nailPlates,
    unit: "ea",
    article: "NEC 300.4(A)",
    fieldNote: "Anywhere NM is closer than 1-1/4 in. to the face of a stud or plate. The count is a field allowance, not a stud-by-stud survey.",
  });
  pushRough({
    id: "wirenuts",
    phase: "rough-in",
    group: "Support",
    name: "Wire nuts, tan/red assortment",
    qty: wireNuts,
    unit: "ea",
    article: "NEC 110.14",
    fieldNote: "About three splices per box. Use the color the manufacturer lists for the wire combo.",
  });
  pushRough({
    id: "pigtails",
    phase: "rough-in",
    group: "Support",
    name: "Ground pigtails, 6 in. green #14",
    qty: boxCount,
    unit: "ea",
    article: "NEC 250.148",
    fieldNote: "One pigtail per box so the device ground comes off the splice, not the feed-through.",
  });

  const trim: MaterialLine[] = [];
  const pushTrim = (line: MaterialLine) => {
    if (line.qty > 0) trim.push(line);
  };
  pushTrim({
    id: "tr15",
    phase: "trim-out",
    group: "Receptacles",
    name: "15A tamper-resistant duplex receptacle",
    qty: summary.tr15,
    unit: "ea",
    article: "NEC 406.12, 210.52(A)",
    fieldNote: "Habitable rooms and halls. TR is required on dwelling receptacles below 5.5 ft.",
  });
  pushTrim({
    id: "tr20",
    phase: "trim-out",
    group: "Receptacles",
    name: "20A tamper-resistant duplex receptacle",
    qty: summary.tr20,
    unit: "ea",
    article: "NEC 406.12, 210.52(C)",
    fieldNote: "Downstream of a GFCI on small-appliance, bath, and garage circuits. Not a substitute for the GFCI device itself.",
  });
  pushTrim({
    id: "gfci20",
    phase: "trim-out",
    group: "Receptacles",
    name: "20A GFCI tamper-resistant receptacle",
    qty: summary.gfci20,
    unit: "ea",
    article: "NEC 210.8(A), 406.12",
    fieldNote: "One per small-appliance circuit, each bathroom, laundry, garage, HVAC service outlet, and any pinned GFCI. Put the kitchen GFCI on the wall, not under the island.",
  });
  pushTrim({
    id: "wr",
    phase: "trim-out",
    group: "Receptacles",
    name: "20A weather-resistant GFCI receptacle",
    qty: summary.wrGfci20,
    unit: "ea",
    article: "NEC 406.9(A), 210.8(A)(3), 210.52(E)",
    fieldNote: "Front and back, plus any extra outdoor pins. WR and GFCI are both required.",
  });
  pushTrim({
    id: "inuse",
    phase: "trim-out",
    group: "Covers",
    name: "Extra-duty while-in-use cover",
    qty: summary.inUseCovers,
    unit: "ea",
    article: "NEC 406.9(B)(1)",
    fieldNote: "Wet-location receptacle covers have to be extra-duty, not the thin bubble covers.",
  });
  pushTrim({
    id: "sp",
    phase: "trim-out",
    group: "Switches",
    name: "Single-pole switch",
    qty: summary.singlePole,
    unit: "ea",
    article: "NEC 210.70, 404.2(C)",
    fieldNote: "Includes porch lights and the disposal switch. Neutral stays in the box.",
  });
  pushTrim({
    id: "three",
    phase: "trim-out",
    group: "Switches",
    name: "3-way switch",
    qty: summary.threeWay,
    unit: "ea",
    article: "NEC 210.70, 404.2",
    fieldNote: "Two devices per pair. Traveler cable is the 14/3 on the rough-in list.",
  });
  pushTrim({
    id: "r1430",
    phase: "trim-out",
    group: "240V",
    name: "14-30R dryer receptacle",
    qty: summary.r1430,
    unit: "ea",
    article: "NEC 210.8(A)(10), 406.12",
    fieldNote: "Matches the 30A 10/3. Confirm whether this AHJ wants a 2-pole GFCI breaker on the 250V receptacle.",
    ahjVerify: true,
  });
  pushTrim({
    id: "r1450",
    phase: "trim-out",
    group: "240V",
    name: "14-50R receptacle",
    qty: summary.r1450,
    unit: "ea",
    article: "NEC 210.8(A), 406.12",
    fieldNote: "Range, EV rough-in finish, and pinned 240V circuits. Skip it and use a blank if the appliance is hardwired.",
    ahjVerify: true,
  });
  pushTrim({
    id: "plate-dup",
    phase: "trim-out",
    group: "Plates",
    name: "Duplex nylon wall plate",
    qty: summary.tr15 + summary.tr20 + summary.gfci20,
    unit: "ea",
    article: "NEC 406.6",
    fieldNote: "Interior receptacles. WR devices use the in-use cover instead of a nylon plate.",
  });
  pushTrim({
    id: "plate-1",
    phase: "trim-out",
    group: "Plates",
    name: "1-gang toggle plate",
    qty: gangs.g1,
    unit: "ea",
    article: "NEC 404.9",
    fieldNote: "Single-gang switch locations, including 3-ways and porch switches.",
  });
  pushTrim({
    id: "plate-2",
    phase: "trim-out",
    group: "Plates",
    name: "2-gang toggle plate",
    qty: gangs.g2,
    unit: "ea",
    article: "NEC 404.9",
    fieldNote: "Matches the 2-gang boxes.",
  });
  pushTrim({
    id: "plate-3",
    phase: "trim-out",
    group: "Plates",
    name: "3-gang toggle plate",
    qty: gangs.g3,
    unit: "ea",
    article: "NEC 404.9",
    fieldNote: "Matches the 3-gang boxes.",
  });
  pushTrim({
    id: "led-trim",
    phase: "trim-out",
    group: "Lighting",
    name: "LED recessed trim / module",
    qty: summary.recessed,
    unit: "ea",
    article: "NEC 410.10",
    fieldNote: "Use a wet-rated trim in any shower or tub zone. Standard trim everywhere else.",
  });
  pushTrim({
    id: "porch-fixture",
    phase: "trim-out",
    group: "Lighting",
    name: "Porch light fixture, damp location",
    qty: PORCH_LIGHTS,
    unit: "ea",
    article: "NEC 210.70(A)(2)",
    fieldNote: "A switched lighting outlet is required at outdoor entrances. These two cover front and back.",
  });
  pushTrim({
    id: "smoke",
    phase: "trim-out",
    group: "Life safety",
    name: "120V interconnected smoke alarm, battery backup",
    qty: summary.smokeAlarms,
    unit: "ea",
    article: "NC Residential Code R314",
    fieldNote: "One in each bedroom. Install at trim so paint does not kill the sensor.",
  });
  pushTrim({
    id: "combo",
    phase: "trim-out",
    group: "Life safety",
    name: "120V interconnected combination smoke/CO alarm, battery backup",
    qty: summary.comboAlarms,
    unit: "ea",
    article: "NC Residential Code R314, R315",
    fieldNote: "Outside each sleeping area and on stories that still need a detector. CO is included because of a garage, fuel-fired equipment, or the CO toggle.",
  });

  const flags: AhjFlag[] = [
    {
      id: "cycle",
      title: "Confirm the code cycle on the permit",
      detail:
        "Electrical contractors in North Carolina are on the 2020 NC Electrical Code. OSFM has said the 2017 code may be used for one- and two-family (and townhouse) dwellings because it is referenced from the 2020 code — confirm Section 10.2 with OSFM before you rely on that. The 2023 NEC, inside the 2024 NC State Building Code, is under an indefinite delay (S.L. 2025-2 / House Bill 47). A June 1, 2026 NCBEEC update put the earliest possible effective date at May 1, 2027, and that date is not set. The 2023 code can be used only as an alternate method for the whole dwelling, at the owner's request. Do not mix cycles in one house.",
      article: "2020 NC Electrical Code §10.2; S.L. 2025-2",
    },
    {
      id: "23085",
      title: "Outdoor emergency disconnect",
      detail:
        "NEC 230.85 requires an emergency disconnect for one- and two-family dwellings. The delayed 2023 NC amendment expressly treats a meter-panel combination with a main breaker as the emergency disconnect when it is the service disconnect. Wake County and other AHJs still differ on labeling and on whether a separate enclosure is required. Verify before you buy a second disconnect.",
      article: "NEC 230.85",
    },
  ];
  if (summary.r1430 > 0 || summary.r1450 > 0) {
    flags.push({
      id: "gfci-250",
      title: "250V receptacle GFCI",
      detail:
        "2020 NEC 210.8(A) covers 125V through 250V receptacles in kitchens, laundry areas, garages, and outdoors. That can put a 2-pole GFCI breaker on a 14-30R dryer and a 14-50R range or EV receptacle. Enforcement in North Carolina has not been uniform, and the delayed 2023 amendment package kept the 125–250V language. Ask the county inspector before spending on 2-pole GFCI breakers. This takeoff lists standard 2-pole breakers and flags them.",
      article: "NEC 210.8(A)",
    });
  }
  if (house.heatPump) {
    flags.push({
      id: "2108f",
      title: "Outdoor HVAC outlet GFCI",
      detail:
        "2020 NEC 210.8(F) requires GFCI on outdoor outlets of dwellings supplied by single-phase branch circuits 150V to ground and 50A or less, which includes many condenser circuits. NC amendments and the effective-date history of this section are AHJ-specific. Confirm before you order a 2-pole GFCI for the heat pump. The 60A disconnect stays either way.",
      article: "NEC 210.8(F), 440.14",
    });
  }
  if (house.airHandler && house.airHandlerAmps > 55) {
    flags.push({
      id: "nm-60",
      title: "Do not pull 6/2 NM-B for a 60A air handler",
      detail:
        "NM-B ampacity is the 60°C column. 6 AWG copper is 55A, so a 60A breaker on 6/2 NM-B is not compliant (NEC 334.80 and Table 310.16). This takeoff orders 4/2 NM-B (70A at 60°C). Many supply houses will offer 4 AWG or 6 AWG SER, which can use the 75°C column when the terminations are listed for it. Get that substitution approved before the pull.",
      article: "NEC 334.80, Table 310.16, 110.14(C)",
    });
  }
  if (kitchens.some((room) => islandReceptacleCount(room.islandSqFt ?? 0, room.islandLongIn ?? 0, room.islandShortIn ?? 0) > 0)) {
    flags.push({
      id: "island",
      title: "Island receptacles follow the 2020 rule",
      detail:
        "2020 NEC 210.52(C)(2) requires island and peninsula receptacles from the 9 sq ft / 18 sq ft table. The 2023 NEC removed that mandate and, if none is installed, requires a way to add one later. 2023 is not the enforced NC cycle. This takeoff counts the 2020 receptacles. If the permit is written as a 2023 alternate, recount the island with the inspector.",
      article: "NEC 210.52(C)(2)",
    });
  }
  flags.push({
    id: "utility",
    title: "Service lateral and the utility are not on this list",
    detail:
      "Meter, service entrance conductors, and the ground rods are outside this branch-circuit takeoff. In Wake County the serving utility is Duke Energy. Two ground rods are the usual dwelling electrode unless one rod tests 25 ohms or less (NEC 250.53).",
    article: "NEC 250.53, 230.70",
  });

  return {
    basis: CODE_BASIS,
    wastePercent,
    runs,
    wires,
    roughIn: rough,
    trimOut: trim,
    flags,
    warnings,
    summary,
  };
}
