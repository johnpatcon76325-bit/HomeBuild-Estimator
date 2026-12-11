import type { Takeoff } from "./ncec-engine";
import { formatMoney } from "./supplier-pricing";
import type { HouseInput } from "./types";

export type SmsPhase = "rough-in" | "trim-out" | "both";

export function buildSms(house: HouseInput, takeoff: Takeoff, phase: SmsPhase, dimmers = 0): string {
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
    if (dimmers > 0) lines.push(`LED dimmer, no-neutral: ${dimmers}`);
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

/** Homeowner / GC text. Sale figures only — no wholesale cost and no margin percent. */
export function buildClientQuote(input: {
  name: string;
  statedSqFt: number;
  jurisdiction: string;
  roughSale: number;
  trimSale: number;
  labor: number;
  salePrice: number;
  includePhaseSplit: boolean;
}): string {
  const lines = [
    "JOBLOCK+ QUOTE",
    `${input.name} | ${input.statedSqFt} sf`,
    input.jurisdiction,
    "",
  ];
  if (input.includePhaseSplit) {
    lines.push(`Rough-in: ${formatMoney(input.roughSale)}`);
    lines.push(`Trim-out: ${formatMoney(input.trimSale)}`);
  }
  if (input.labor > 0) lines.push(`Labor and permits: ${formatMoney(input.labor)}`);
  lines.push(`Total: ${formatMoney(input.salePrice)}`);
  lines.push("");
  lines.push("Sale price for this takeoff. Supplier pricing is not included.");
  lines.push("Not a contract until you accept it in writing.");
  return lines.join("\n");
}
