import { describe, expect, it } from "vitest";
import { calculateTakeoff } from "../lib/ncec-engine";
import { wakeRanch } from "../lib/samples";
import { buildSms, smsHref } from "../lib/sms";

describe("supply-house SMS", () => {
  const takeoff = calculateTakeoff(wakeRanch);

  it("writes a plain-text rough and trim list with waste footage", () => {
    const text = buildSms(wakeRanch, takeoff, "both");
    expect(text.startsWith("JOBLOCK+ TAKEOFF")).toBe(true);
    expect(text).toContain("Wake County Ranch");
    expect(text).toContain("Waste 15%");
    expect(text).toContain("ROUGH-IN WIRE");
    expect(text).toContain("14/2 NM-B");
    expect(text).toContain("TRIM-OUT");
    expect(text).toContain("15A tamper-resistant duplex receptacle");
    expect(text).toContain("AHJ — CONFIRM BEFORE ORDER");
    expect(text).not.toContain("<");
    expect(text).not.toContain("**");
    expect(text).not.toContain("$");
    expect(text.toLowerCase()).not.toMatch(/margin|wholesale|profit/);
  });

  it("can emit one phase at a time", () => {
    const rough = buildSms(wakeRanch, takeoff, "rough-in");
    const trim = buildSms(wakeRanch, takeoff, "trim-out");
    expect(rough).toContain("ROUGH-IN WIRE");
    expect(rough).not.toContain("TRIM-OUT");
    expect(trim).toContain("TRIM-OUT");
    expect(trim).not.toContain("ROUGH-IN WIRE");
  });

  it("builds an sms: link", () => {
    const href = smsHref("14/2 NM-B: 10");
    expect(href.startsWith("sms:?&body=")).toBe(true);
    expect(decodeURIComponent(href.replace("sms:?&body=", ""))).toBe("14/2 NM-B: 10");
  });
});
