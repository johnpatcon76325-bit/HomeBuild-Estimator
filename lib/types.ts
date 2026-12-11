export type RoomType =
  | "living"
  | "dining"
  | "bedroom"
  | "bonus"
  | "office"
  | "hallway"
  | "kitchen"
  | "bathroom"
  | "powder"
  | "laundry"
  | "garage"
  | "utility";

export type PinSymbol =
  | "tr15"
  | "gfci20"
  | "wr"
  | "switch"
  | "threeWay"
  | "dedicated240"
  | "panel";

export type CableKey =
  | "14/2"
  | "14/3"
  | "12/2"
  | "12/3"
  | "10/2"
  | "10/3"
  | "8/2"
  | "8/3"
  | "6/2"
  | "6/3"
  | "4/2";

export interface RoomInput {
  id: string;
  name: string;
  type: RoomType;
  floor: number;
  areaSqFt: number;
  ceilingHeightFt: number;
  /** Usable wall segments, feet. Breaks under 2 ft are ignored. */
  wallSegmentsFt: number[];
  hallwayLengthFt?: number;
  /** Counter segments in inches. */
  counterSegmentsIn?: number[];
  islandSqFt?: number;
  islandLongIn?: number;
  islandShortIn?: number;
  basins?: number;
  bays?: number;
  hasDishwasher?: boolean;
  hasDisposal?: boolean;
  hasMicrowave?: boolean;
  hasElectricRange?: boolean;
  hasRefrigerator?: boolean;
  hasElectricDryer?: boolean;
  /** Single-pole switch count in this room. */
  switches?: number;
  threeWayPairs?: number;
  recessedLights?: number;
  /** Fan and light on one ceiling box, fed with 14/3. */
  fanLight?: boolean;
  /** Marks the stair hall so a two-story house is not given a second stair 3-way. */
  isStair?: boolean;
}

export interface PlanPin {
  id: string;
  symbol: PinSymbol;
  page: number;
  x: number;
  y: number;
}

export interface HouseInput {
  id: string;
  name: string;
  jurisdiction: string;
  statedSqFt: number;
  stories: number;
  bedrooms: number;
  bathrooms: number;
  /** 5–30. Values outside the range are clamped. */
  wastePercent: number;
  panelAmps: 150 | 200 | 400;
  panelSpaces: number;
  panelInGarage: boolean;
  homerunFt: number;
  upstairsHomerunExtraFt: number;
  boxMakeupFt: number;
  ceilingHeightFt: number;
  electricWaterHeater: boolean;
  waterHeaterKw: number;
  heatPump: boolean;
  condenserAmps: 30 | 40;
  airHandler: boolean;
  airHandlerAmps: number;
  evChargerRoughIn: boolean;
  attachedGarage: boolean;
  fuelFiredAppliances: boolean;
  forceCo: boolean;
  combineBathroomCircuits: boolean;
  primarySleepingAreaSeparate: boolean;
  rooms: RoomInput[];
  pins: PlanPin[];
}

export interface Calibration {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  knownFt: number;
}

export interface BlueprintRef {
  source: "sample" | "upload" | "none";
  sampleId?: string;
  fileName?: string;
  mime?: string;
  pageCount?: number;
}

export interface JobQuote {
  /** 0–100 in markup mode. Gross margin clamps to 0–95 so cost / (1 − margin) stays finite. */
  marginPercent: number;
  /** Markup adds the percent on top of cost. Gross margin prices at cost / (1 − margin). */
  marginMode: "markup" | "gross";
  roughHours: number;
  roughRate: number;
  trimHours: number;
  trimRate: number;
  permitFee: number;
  dimmers: number;
  /** Client text can list rough-in and trim-out sale amounts. It never lists cost. */
  includePhaseSplit: boolean;
}

export interface Job extends HouseInput {
  blueprint: BlueprintRef;
  calibration: Calibration | null;
  updatedAt: string;
  quote?: JobQuote;
}
