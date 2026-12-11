"use client";

import { useMemo, useState } from "react";
import type { Takeoff } from "@/lib/ncec-engine";
import { buildClientQuote, buildSms, smsHref, type SmsPhase } from "@/lib/sms";
import type { PricedQuote } from "@/lib/supplier-pricing";
import type { Job, JobQuote } from "@/lib/types";

const PHASES: { id: SmsPhase; label: string }[] = [
  { id: "rough-in", label: "Rough-In" },
  { id: "trim-out", label: "Trim-Out" },
  { id: "both", label: "Both" },
];

export function SmsPane({
  job,
  takeoff,
  quote,
  priced,
}: {
  job: Job;
  takeoff: Takeoff;
  quote: JobQuote;
  priced: PricedQuote;
}) {
  const [phase, setPhase] = useState<SmsPhase>("both");
  const [copied, setCopied] = useState<"supply" | "client" | null>(null);
  const text = useMemo(() => buildSms(job, takeoff, phase, quote.dimmers), [job, takeoff, phase, quote.dimmers]);
  const clientText = buildClientQuote({
    name: job.name,
    statedSqFt: job.statedSqFt,
    jurisdiction: job.jurisdiction,
    roughSale: priced.roughSale,
    trimSale: priced.trimSale,
    labor: priced.labor,
    salePrice: priced.salePrice,
    includePhaseSplit: quote.includePhaseSplit,
  });

  async function copy(value: string, which: "supply" | "client", nodeId: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(which);
    } catch {
      setCopied(null);
      const node = document.getElementById(nodeId);
      if (node) {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(node);
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
    }
  }

  return (
    <div className="space-y-4">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amberjob">Supply house</p>
        <h2 className="text-2xl font-bold">SMS Export</h2>
        <p className="mt-1 text-sm text-slate-300">
          The supply-house text is quantities only. It does not include your cost or the client sale price.
        </p>
      </header>
      <div className="grid grid-cols-3 gap-2">
        {PHASES.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={phase === item.id}
            onClick={() => {
              setPhase(item.id);
              setCopied(null);
            }}
            className={`min-h-tap rounded-xl font-bold ${phase === item.id ? "bg-amberjob text-slate-950" : "bg-slate-800 text-slate-100"}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button type="button" data-testid="copy-sms" onClick={() => void copy(text, "supply", "sms-body")} className="min-h-tap rounded-xl bg-amberjob font-bold text-slate-950">
          {copied === "supply" ? "Copied" : "Copy list"}
        </button>
        <a
          data-testid="sms-link"
          href={smsHref(text)}
          className="flex min-h-tap items-center justify-center rounded-xl border border-amberjob font-bold text-amberjob"
        >
          Text supply house
        </a>
      </div>
      <pre
        id="sms-body"
        data-testid="sms-body"
        className="max-h-[28rem] overflow-auto whitespace-pre-wrap rounded-2xl border border-line bg-slate-950 p-4 text-sm leading-relaxed text-slate-100"
      >
        {text}
      </pre>
      <button
        type="button"
        data-testid="copy-client-quote-sms"
        onClick={() => void copy(clientText, "client", "client-quote-sms")}
        className="min-h-tap w-full rounded-xl border border-amberjob font-bold text-amberjob"
      >
        {copied === "client" ? "Client quote copied" : "Copy client quote"}
      </button>
      <pre id="client-quote-sms" className="sr-only">
        {clientText}
      </pre>
    </div>
  );
}
