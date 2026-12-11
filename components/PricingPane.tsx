"use client";

import { buildClientQuote, smsHref } from "@/lib/sms";
import {
  bookNote,
  bookTitle,
  clampMargin,
  formatMoney,
  formatPercent,
  marginCeiling,
  type MarginMode,
  type PriceBookId,
  type PriceBookState,
  type PricedQuote,
} from "@/lib/supplier-pricing";
import type { Job, JobQuote } from "@/lib/types";
import { Stepper, ToggleRow } from "./ui";

const BOOKS: { id: PriceBookId; short: string }[] = [
  { id: "ces", short: "CES Ref" },
  { id: "nc-avg", short: "NC Avg" },
  { id: "custom", short: "Custom" },
];

const PRESETS = [20, 32, 50, 75, 100];

export function PricingPane({
  job,
  quote,
  priced,
  book,
  onQuote,
  onBook,
  onReset,
}: {
  job: Job;
  quote: JobQuote;
  priced: PricedQuote;
  book: PriceBookState;
  onQuote: (quote: JobQuote) => void;
  onBook: (book: PriceBookId) => void;
  onReset: () => void;
}) {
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
  const mode: MarginMode = quote.marginMode;
  const ceiling = marginCeiling(mode);

  function setMargin(percent: number, marginMode: MarginMode = mode) {
    onQuote({ ...quote, marginMode, marginPercent: clampMargin(percent, marginMode) });
  }

  function presetPressed(preset: number): boolean {
    const applied = clampMargin(preset, mode);
    if (quote.marginPercent !== applied) return false;
    return !PRESETS.some((earlier) => earlier < preset && clampMargin(earlier, mode) === applied);
  }

  async function copyQuote() {
    try {
      await navigator.clipboard.writeText(clientText);
    } catch {
      const node = document.getElementById("client-quote");
      if (!node) return;
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(node);
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  }

  return (
    <div className="space-y-4">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amberjob">Quote</p>
        <h2 className="text-2xl font-bold">Pricing & Quote</h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-300" data-testid="price-book-note">
          {bookNote(book.book)}
        </p>
      </header>

      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Supplier price book">
        {BOOKS.map((item) => (
          <button
            key={item.id}
            type="button"
            data-testid={`book-${item.id}`}
            aria-pressed={book.book === item.id}
            onClick={() => onBook(item.id)}
            className={`min-h-tap rounded-xl px-2 text-sm font-bold ${book.book === item.id ? "bg-amberjob text-slate-950" : "bg-slate-800 text-slate-100"}`}
          >
            {item.short}
          </button>
        ))}
      </div>
      <p className="text-sm font-semibold text-slate-300">{bookTitle(book.book)}</p>

      <section className="rounded-2xl border border-line bg-panel p-4">
        <div className="flex items-end justify-between gap-3">
          <p className="text-sm font-bold uppercase tracking-wide text-slate-400">
            {mode === "markup" ? "Markup" : "Gross margin"}
          </p>
          <p className="qty text-5xl font-bold text-amberjob" data-testid="margin-readout">
            {quote.marginPercent}%
          </p>
        </div>
        <label className="mt-2 block">
          <span className="sr-only">{mode === "markup" ? "Markup percent" : "Gross margin percent"}</span>
          <input
            data-testid="margin-slider"
            className="margin-slider"
            type="range"
            min={0}
            max={ceiling}
            step={1}
            value={Math.min(quote.marginPercent, ceiling)}
            onChange={(event) => setMargin(Number(event.target.value))}
          />
        </label>
        <div className="mt-2 grid grid-cols-5 gap-1.5">
          {PRESETS.map((preset) => {
            const pressed = presetPressed(preset);
            return (
              <button
                key={preset}
                type="button"
                data-testid={`preset-${preset}`}
                aria-pressed={pressed}
                onClick={() => setMargin(preset)}
                className={`min-h-tap rounded-xl px-1 text-sm font-bold ${pressed ? "bg-amberjob text-slate-950" : "bg-slate-800"}`}
              >
                {preset}%
              </button>
            );
          })}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="mode-markup"
            aria-pressed={mode === "markup"}
            onClick={() => setMargin(quote.marginPercent, "markup")}
            className={`min-h-tap rounded-xl font-bold ${mode === "markup" ? "bg-amberjob text-slate-950" : "bg-slate-800"}`}
          >
            Markup
          </button>
          <button
            type="button"
            data-testid="mode-gross"
            aria-pressed={mode === "gross"}
            onClick={() => setMargin(quote.marginPercent, "gross")}
            className={`min-h-tap rounded-xl font-bold ${mode === "gross" ? "bg-amberjob text-slate-950" : "bg-slate-800"}`}
          >
            Gross margin
          </button>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-300" data-testid="margin-note">
          {mode === "markup"
            ? "Sliding to 32% adds 32% on top of the material total. 100% doubles the cost."
            : "Gross margin prices the job at cost divided by (1 − margin). Capped at 95% so the price stays a real number. 100% would divide by zero."}
        </p>
      </section>

      <section className="rounded-2xl border border-amberjob bg-[#241c0d] p-4">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-amberjob">Total sale price</p>
        <p className="qty text-5xl font-bold text-amber-50" data-testid="sale-price">
          {formatMoney(priced.salePrice)}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-slate-950 px-3 py-3">
            <p className="text-xs uppercase tracking-wide text-slate-400">Gross margin</p>
            <p className="qty text-2xl font-bold" data-testid="gross-margin">
              {formatPercent(priced.grossMarginPercent)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-950 px-3 py-3">
            <p className="text-xs uppercase tracking-wide text-slate-400">Profit</p>
            <p className="qty text-2xl font-bold" data-testid="profit">
              {formatMoney(priced.profit)}
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-2">
        <CostRow label="Rough-in material" testId="rough-cost" value={priced.roughCost} />
        <CostRow label="Trim-out material" testId="trim-cost" value={priced.trimCost} />
        <CostRow label="Total material cost" testId="material-cost" value={priced.materialCost} strong />
      </section>

      <details className="rounded-2xl border border-line bg-panel p-4">
        <summary className="min-h-tap cursor-pointer text-base font-bold">Labor & permits · {formatMoney(priced.labor)}</summary>
        <p className="mt-2 text-sm text-slate-400">Starts at $0 so the material price stays clear. Hours use your rate. Permits are a flat fee.</p>
        <div className="mt-2">
          <Stepper label="Rough hours" value={quote.roughHours} min={0} max={400} onChange={(roughHours) => onQuote({ ...quote, roughHours })} />
          <MoneyField label="Rough rate" value={quote.roughRate} onChange={(roughRate) => onQuote({ ...quote, roughRate })} />
          <Stepper label="Trim hours" value={quote.trimHours} min={0} max={400} onChange={(trimHours) => onQuote({ ...quote, trimHours })} />
          <MoneyField label="Trim rate" value={quote.trimRate} onChange={(trimRate) => onQuote({ ...quote, trimRate })} />
          <MoneyField label="Permit fee" value={quote.permitFee} onChange={(permitFee) => onQuote({ ...quote, permitFee })} />
        </div>
      </details>

      <ToggleRow
        label="Phase split on the client text"
        detail="Rough-in and trim-out sale amounts. No wholesale figures."
        pressed={quote.includePhaseSplit}
        onClick={() => onQuote({ ...quote, includePhaseSplit: !quote.includePhaseSplit })}
      />

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button type="button" data-testid="copy-client-quote" onClick={() => void copyQuote()} className="min-h-tap rounded-xl bg-amberjob font-bold text-slate-950">
          Copy client quote
        </button>
        <a href={smsHref(clientText)} className="flex min-h-tap items-center justify-center rounded-xl border border-amberjob font-bold text-amberjob">
          Text client quote
        </a>
      </div>
      <pre
        id="client-quote"
        data-testid="client-quote"
        className="whitespace-pre-wrap rounded-2xl border border-line bg-slate-950 p-4 text-sm leading-relaxed"
      >
        {clientText}
      </pre>

      <button type="button" data-testid="reset-ces" onClick={onReset} className="min-h-tap w-full rounded-xl bg-slate-800 font-bold">
        Reset to CES Ref
      </button>
      <p className="text-xs leading-relaxed text-slate-500">
        Profit is on materials only. Labor and permits are added after that. The supply-house text on the SMS tab stays quantities only.
      </p>
    </div>
  );
}

function CostRow({ label, value, testId, strong }: { label: string; value: number; testId: string; strong?: boolean }) {
  return (
    <div className={`flex min-h-tap items-center justify-between gap-3 rounded-xl border border-line px-4 ${strong ? "bg-panel" : "bg-slate-950"}`}>
      <span className={strong ? "font-bold" : "text-slate-300"}>{label}</span>
      <span className={`qty font-bold ${strong ? "text-xl text-amberjob" : "text-lg"}`} data-testid={testId}>
        {formatMoney(value)}
      </span>
    </div>
  );
}

function MoneyField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="mt-2 flex items-center justify-between gap-3">
      <span className="text-sm font-semibold">{label}</span>
      <input
        inputMode="decimal"
        className="min-h-tap w-32 rounded-xl border border-line bg-slate-950 px-3 text-right"
        value={Number.isFinite(value) ? String(value) : "0"}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next) && next >= 0) onChange(next);
          if (event.target.value === "") onChange(0);
        }}
      />
    </label>
  );
}
