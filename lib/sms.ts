import type { Takeoff } from "./ncec-engine";
import type { HouseInput } from "./types";

export type SmsPhase = "rough-in" | "trim-out" | "both";

export function buildSms(house: HouseInput, takeoff: Takeoff, phase: SmsPhase): string {
  const lines: string[] = [
    "JOBLOCK+ TAKEOFF",
    `${house.name} | ${house.statedSqFt} sf | Waste ${takeoff.wastePercent}%`,
    house.jurisdiction,
    "2020 NC Electrical Code",
    "",
  ];

  if (phase === "rough-in" || phase === "both") {
    lines.push("ROUGH-IN WIRE");
    if (takeoff.wires.length === 0) lines.push("No cable on this job.");
    for (const wire of takeoff.wires) {
      lines.push(
        `${wire.label}: TOTAL ${wire.totalFt} ft (net ${wire.netFt} + ${wire.wasteFt} waste) | ${wire.coilCount}x ${wire.coilSizeFt}ft coils`,
      );
    }
    lines.push("");
    lines.push("ROUGH-IN GEAR");
    for (const line of takeoff.roughIn) {
      const flag = line.ahjVerify ? " [AHJ VERIFY]" : "";
      lines.push(`${line.name}: ${line.qty}${flag}`);
    }
    lines.push("");
  }

  if (phase === "trim-out" || phase === "both") {
    lines.push("TRIM-OUT");
    for (const line of takeoff.trimOut) {
      const flag = line.ahjVerify ? " [AHJ VERIFY]" : "";
      lines.push(`${line.name}: ${line.qty}${flag}`);
    }
    lines.push("");
  }

  if (takeoff.flags.length > 0 && phase === "both") {
    lines.push("AHJ — CONFIRM BEFORE ORDER");
    for (const flag of takeoff.flags) {
      lines.push(`- ${flag.title} (${flag.article})`);
    }
    lines.push("");
  }

  lines.push("Confirm panel brand before breakers.");
  lines.push("Field aid only. Inspector has the last word.");
  return lines.join("\n");
}

export function smsHref(body: string): string {
  return `sms:?&body=${encodeURIComponent(body)}`;
}
