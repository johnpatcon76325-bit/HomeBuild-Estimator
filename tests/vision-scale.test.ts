import { describe, expect, it } from "vitest";
import { averageHomerunFt, feetBetween } from "../lib/scale";
import { noKeyMessage, parseModelJson, resolveVisionProvider } from "../lib/vision";

describe("vision provider", () => {
  it("stays off until a key is set and prefers OpenAI when both exist", () => {
    expect(resolveVisionProvider({})).toBeNull();
    expect(resolveVisionProvider({ OPENAI_API_KEY: "  " })).toBeNull();
    expect(resolveVisionProvider({ OPENAI_API_KEY: "sk-test" })).toMatchObject({
      name: "openai",
      model: "gpt-4o-mini",
    });
    expect(resolveVisionProvider({ ANTHROPIC_API_KEY: "ak" })).toMatchObject({ name: "anthropic" });
    expect(resolveVisionProvider({ OPENAI_API_KEY: "sk", ANTHROPIC_API_KEY: "ak" })?.name).toBe("openai");
    expect(noKeyMessage()).toContain("Tap-to-Pin");
  });

  it("parses fenced model JSON and drops unknown room types", () => {
    const parsed = parseModelJson(
      "```json\n{\"name\":\"Plan A\",\"statedSqFt\":1800,\"stories\":1,\"bedrooms\":3,\"rooms\":[{\"name\":\"Bed\",\"type\":\"bedroom\",\"floor\":1,\"areaSqFt\":140,\"wallSegmentsFt\":[12,10]},{\"name\":\"Nope\",\"type\":\"attic\",\"floor\":1}]}\n```",
    );
    expect(parsed.name).toBe("Plan A");
    expect(parsed.rooms).toHaveLength(1);
    expect(parsed.rooms[0].type).toBe("bedroom");
    expect(parsed.rooms[0].wallSegmentsFt).toEqual([12, 10]);
  });
});

describe("plan scale", () => {
  it("converts a calibrated pixel line into feet and averages homeruns", () => {
    const calibration = { x1: 0, y1: 0, x2: 1, y2: 0, knownFt: 10 };
    expect(feetBetween({ x: 0, y: 0 }, { x: 0.5, y: 0 }, calibration, 100, 100)).toBeCloseTo(5, 5);
    const average = averageHomerunFt(
      [
        { id: "panel", symbol: "panel", page: 0, x: 0, y: 0 },
        { id: "a", symbol: "tr15", page: 0, x: 0.5, y: 0 },
        { id: "b", symbol: "tr15", page: 0, x: 1, y: 0 },
      ],
      calibration,
      100,
      100,
    );
    expect(average).toBe(8);
  });
});
