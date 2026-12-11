import type { RoomType } from "./types";

export type VisionProviderName = "openai" | "anthropic";

export interface VisionProvider {
  name: VisionProviderName;
  model: string;
  apiKey: string;
}

export interface VisionRoom {
  name: string;
  type: RoomType;
  floor: number;
  areaSqFt: number;
  wallSegmentsFt: number[];
  hallwayLengthFt?: number;
  counterSegmentsIn?: number[];
  islandSqFt?: number;
  islandLongIn?: number;
  islandShortIn?: number;
  basins?: number;
  bays?: number;
}

export interface VisionParse {
  name?: string;
  statedSqFt?: number;
  stories?: number;
  bedrooms?: number;
  bathrooms?: number;
  rooms: VisionRoom[];
  notes?: string[];
}

const ROOM_TYPES = new Set<RoomType>([
  "living",
  "dining",
  "bedroom",
  "bonus",
  "office",
  "hallway",
  "kitchen",
  "bathroom",
  "powder",
  "laundry",
  "garage",
  "utility",
]);

export function resolveVisionProvider(env: Record<string, string | undefined>): VisionProvider | null {
  const openai = env.OPENAI_API_KEY?.trim();
  const anthropic = env.ANTHROPIC_API_KEY?.trim();
  if (openai) {
    return { name: "openai", model: env.OPENAI_VISION_MODEL?.trim() || "gpt-4o-mini", apiKey: openai };
  }
  if (anthropic) {
    return {
      name: "anthropic",
      model: env.ANTHROPIC_VISION_MODEL?.trim() || "claude-sonnet-4-5",
      apiKey: anthropic,
    };
  }
  return null;
}

export const VISION_PROMPT = `You are reading a residential electrical blueprint for a North Carolina new-build house.
Return JSON only, no markdown, with this shape:
{"name":"string","statedSqFt":number,"stories":number,"bedrooms":number,"bathrooms":number,"rooms":[{"name":"string","type":"living|dining|bedroom|bonus|office|hallway|kitchen|bathroom|powder|laundry|garage|utility","floor":1,"areaSqFt":number,"wallSegmentsFt":[number],"hallwayLengthFt":number,"counterSegmentsIn":[number],"islandSqFt":number,"islandLongIn":number,"islandShortIn":number,"basins":number,"bays":number}],"notes":["string"]}
wallSegmentsFt is usable wall in feet, already excluding doors and segments under 2 feet.
counterSegmentsIn is countertop length in inches, split at sinks and ranges.
If a value is not visible, omit it. Do not invent circuits.`;

export function parseModelJson(text: string): VisionParse {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = (fenced?.[1] ?? text).trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The model did not return JSON.");
  const data = JSON.parse(raw.slice(start, end + 1)) as Partial<VisionParse>;
  const rooms = Array.isArray(data.rooms) ? data.rooms : [];
  const parsedRooms: VisionRoom[] = [];
  for (const room of rooms) {
    if (!room || typeof room !== "object") continue;
    const type = String((room as VisionRoom).type || "") as RoomType;
    if (!ROOM_TYPES.has(type)) continue;
    const name = String((room as VisionRoom).name || type).slice(0, 80);
    parsedRooms.push({
      name,
      type,
      floor: Math.max(1, Number((room as VisionRoom).floor) || 1),
      areaSqFt: Math.max(0, Number((room as VisionRoom).areaSqFt) || 0),
      wallSegmentsFt: numberArray((room as VisionRoom).wallSegmentsFt),
      hallwayLengthFt: optionalNumber((room as VisionRoom).hallwayLengthFt),
      counterSegmentsIn: numberArray((room as VisionRoom).counterSegmentsIn),
      islandSqFt: optionalNumber((room as VisionRoom).islandSqFt),
      islandLongIn: optionalNumber((room as VisionRoom).islandLongIn),
      islandShortIn: optionalNumber((room as VisionRoom).islandShortIn),
      basins: optionalNumber((room as VisionRoom).basins),
      bays: optionalNumber((room as VisionRoom).bays),
    });
  }
  if (parsedRooms.length === 0) throw new Error("The model returned no recognizable rooms.");
  return {
    name: typeof data.name === "string" ? data.name.slice(0, 120) : undefined,
    statedSqFt: optionalNumber(data.statedSqFt),
    stories: optionalNumber(data.stories),
    bedrooms: optionalNumber(data.bedrooms),
    bathrooms: optionalNumber(data.bathrooms),
    rooms: parsedRooms,
    notes: Array.isArray(data.notes) ? data.notes.map((note) => String(note)).slice(0, 8) : [],
  };
}

function numberArray(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => Number(item)).filter((item) => Number.isFinite(item) && item > 0);
}

function optionalNumber(value: unknown): number | undefined {
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

export function noKeyMessage(): string {
  return "No AI vision key is configured on this server. Set OPENAI_API_KEY or ANTHROPIC_API_KEY to parse a blueprint into rooms. Tap-to-Pin and the Room Builder work without a key.";
}
