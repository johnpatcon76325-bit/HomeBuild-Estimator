import type { MaterialLine, Takeoff, WireTotal } from "@/lib/ncec-engine";
import { formatMoney, type PricedItem, type PricedQuote, type PricedWire } from "@/lib/supplier-pricing";
import { PriceButton } from "./PriceButton";

function WireCard({
  wire,
  priced,
  onOverride,
}: {
  wire: WireTotal;
  priced?: PricedWire;
  onOverride: (sku: string, price: number) => void;
}) {
  const id = wire.cable.replace("/", "-");
  return (
    <article className="rounded-2xl border border-line bg-panel p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">{wire.label}</h3>
          <p className="text-sm text-slate-400">{wire.orderNote}</p>
        </div>
        <p className="qty text-right text-4xl font-bold text-amberjob" data-testid={`wire-${id}-total`}>
          {wire.totalFt}
          <span className="block text-sm font-semibold text-slate-400">ft</span>
        </p>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-slate-950 px-2 py-2">
          <dt className="text-xs uppercase tracking-wide text-slate-400">Net</dt>
          <dd className="qty text-xl font-bold">{wire.netFt}</dd>
        </div>
        <div className="rounded-xl bg-slate-950 px-2 py-2">
          <dt className="text-xs uppercase tracking-wide text-slate-400">Waste</dt>
          <dd className="qty text-xl font-bold">+{wire.wasteFt}</dd>
        </div>
        <div className="rounded-xl bg-slate-950 px-2 py-2">
          <dt className="text-xs uppercase tracking-wide text-slate-400">Coils</dt>
          <dd className="qty text-xl font-bold" data-testid={`wire-${id}-coils`}>
            {wire.coilCount}
            <span className="text-sm text-slate-400"> ×250</span>
          </dd>
        </div>
      </dl>
      <details className="mt-3 text-sm text-slate-300">
        <summary className="min-h-tap cursor-pointer font-semibold text-amberjob">Where this cable goes</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {wire.uses.map((use) => (
            <li key={use}>{use}</li>
          ))}
        </ul>
      </details>
      {priced ? (
        <div className="mt-3 grid gap-2">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-slate-300">
              Billed {priced.billedQty} {priced.billedUnit === "coil" ? "× 250 ft" : "ft"}
            </p>
            <p className="qty text-xl font-bold text-amberjob" data-testid={`ext-${wire.cable.replace("/", "-")}`}>
              {formatMoney(priced.extended)}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <PriceButton sku={priced.coil.sku} price={priced.coil.unitPrice} unit="coil" overridden={priced.coil.overridden} onCommit={onOverride} />
            <PriceButton sku={priced.perFt.sku} price={priced.perFt.unitPrice} unit="ft" overridden={priced.perFt.overridden} onCommit={onOverride} />
          </div>
        </div>
      ) : null}
    </article>
  );
}

function MaterialCard({
  line,
  priced,
  onOverride,
}: {
  line: MaterialLine;
  priced?: PricedItem;
  onOverride: (sku: string, price: number) => void;
}) {
  return (
    <article className="rounded-2xl border border-line bg-panel p-4" data-testid={`mat-${line.id}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">{line.group}</p>
          <h3 className="text-base font-bold leading-snug">{line.name}</h3>
          <p className="mt-1 text-xs font-semibold text-amberjob">{line.article}</p>
          {line.ahjVerify ? (
            <p className="mt-1 text-xs font-bold uppercase tracking-wide text-amber-200">AHJ verify</p>
          ) : null}
        </div>
        <div className="text-right">
          <p className="qty text-4xl font-bold text-amberjob">{line.qty}</p>
          {priced ? <p className="qty text-sm font-bold text-amber-100">{formatMoney(priced.extended)}</p> : null}
        </div>
      </div>
      {priced ? (
        <div className="mt-3">
          <PriceButton sku={priced.sku} price={priced.unitPrice} unit={priced.unit} overridden={priced.overridden} onCommit={onOverride} />
        </div>
      ) : null}
      <p className="mt-2 text-sm leading-relaxed text-slate-300">{line.fieldNote}</p>
    </article>
  );
}

export function PhasePane({
  phase,
  takeoff,
  priced,
  onOverride,
  dimmers,
  onDimmers,
  priceNote,
}: {
  phase: "rough-in" | "trim-out";
  takeoff: Takeoff;
  priced: PricedQuote;
  onOverride: (sku: string, price: number) => void;
  dimmers: number;
  onDimmers: (count: number) => void;
  priceNote: string;
}) {
  const rough = phase === "rough-in";
  return (
    <div className="space-y-4">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amberjob">{rough ? "Phase 1" : "Phase 2"}</p>
        <h2 className="text-2xl font-bold">{rough ? "Rough-In" : "Trim-Out"}</h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-300">
          {rough
            ? `Cable includes homeruns, drops, and ${takeoff.wastePercent}% waste. Devices stay on Trim-Out. General lighting load is an informational ${takeoff.summary.lightingVa.toLocaleString()} VA at 3 VA per sq ft.`
            : "Devices, plates, trims, and alarms. Cable stays on the rough-in list."}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">{priceNote} Tap a unit price to use your branch quote.</p>
      </header>

      {rough ? (
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-400">Wire</h3>
          {takeoff.wires.map((wire) => (
            <WireCard key={wire.cable} wire={wire} priced={priced.wires.find((item) => item.cable === wire.cable)} onOverride={onOverride} />
          ))}
        </section>
      ) : null}

      <section className="space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-wide text-slate-400">{rough ? "Boxes, breakers, support" : "Devices"}</h3>
        {(rough ? takeoff.roughIn : takeoff.trimOut).map((line) => (
          <MaterialCard key={line.id} line={line} priced={priced.items.find((item) => item.id === line.id)} onOverride={onOverride} />
        ))}
        {rough ? null : (
          <article className="rounded-2xl border border-line bg-panel p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Devices</p>
                <h3 className="text-base font-bold">LED dimmer, no-neutral</h3>
                <p className="mt-1 text-sm text-slate-400">Not required by the code count. Add the number this house actually gets.</p>
              </div>
              <p className="qty text-right text-sm font-bold text-amber-100">{formatMoney(priced.dimmers.extended)}</p>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <button type="button" className="min-h-tap min-w-tap rounded-xl bg-slate-800 text-xl font-bold" aria-label="Fewer dimmers" onClick={() => onDimmers(Math.max(0, dimmers - 1))}>
                −
              </button>
              <span className="qty text-2xl font-bold" data-testid="dimmer-count">
                {dimmers}
              </span>
              <button type="button" className="min-h-tap min-w-tap rounded-xl bg-slate-800 text-xl font-bold" aria-label="More dimmers" onClick={() => onDimmers(dimmers + 1)}>
                +
              </button>
            </div>
            <div className="mt-3">
              <PriceButton
                sku={priced.dimmers.sku}
                price={priced.dimmers.unitPrice}
                unit={priced.dimmers.unit}
                overridden={priced.dimmers.overridden}
                onCommit={onOverride}
              />
            </div>
          </article>
        )}
      </section>

      {rough && takeoff.warnings.length > 0 ? (
        <section className="space-y-2">
          {takeoff.warnings.map((warning) => (
            <p key={warning} className="rounded-xl border border-amber-700/60 bg-amber-950/40 p-3 text-sm text-amber-100">
              {warning}
            </p>
          ))}
        </section>
      ) : null}

      {rough ? (
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-400">AHJ checks</h3>
          {takeoff.flags.map((flag) => (
            <article key={flag.id} className="rounded-2xl border border-amber-700/50 bg-[#241c0d] p-4">
              <h3 className="font-bold text-amber-100">{flag.title}</h3>
              <p className="mt-1 text-xs font-semibold text-amberjob">{flag.article}</p>
              <p className="mt-2 text-sm leading-relaxed text-amber-50/90">{flag.detail}</p>
            </article>
          ))}
        </section>
      ) : null}

      <p className="text-xs leading-relaxed text-slate-500">
        {takeoff.basis} Branch spaces used: {takeoff.summary.poles} of {takeoff.summary.panelSpaces}. This is a field takeoff, not a stamped design.
      </p>
    </div>
  );
}
