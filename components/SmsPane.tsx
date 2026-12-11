"use client";

import { useMemo, useState } from "react";
import type { Takeoff } from "@/lib/ncec-engine";
import { buildSms, smsHref, type SmsPhase } from "@/lib/sms";
import type { Job } from "@/lib/types";

const PHASES: { id: SmsPhase; label: string }[] = [
  { id: "rough-in", label: "Rough-In" },
  { id: "trim-out", label: "Trim-Out" },
  { id: "both", label: "Both" },
];

export function SmsPane({ job, takeoff }: { job: Job; takeoff: Takeoff }) {
  const [phase, setPhase] = useState<SmsPhase>("both");
  const [copied, setCopied] = useState(false);
  const text = useMemo(() => buildSms(job, takeoff, phase), [job, takeoff, phase]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
      const node = document.getElementById("sms-body");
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
        <p className="mt-1 text-sm text-slate-300">Copy the list or open a text. Rough-in, trim-out, or both.</p>
      </header>
      <div className="grid grid-cols-3 gap-2">
        {PHASES.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={phase === item.id}
            onClick={() => {
              setPhase(item.id);
              setCopied(false);
            }}
            className={`min-h-tap rounded-xl font-bold ${phase === item.id ? "bg-amberjob text-slate-950" : "bg-slate-800 text-slate-100"}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button type="button" data-testid="copy-sms" onClick={copy} className="min-h-tap rounded-xl bg-amberjob font-bold text-slate-950">
          {copied ? "Copied" : "Copy list"}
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
    </div>
  );
}
