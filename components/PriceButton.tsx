"use client";

import { useState } from "react";
import { formatMoney } from "@/lib/supplier-pricing";

export function PriceButton({
  sku,
  price,
  unit,
  overridden,
  onCommit,
}: {
  sku: string;
  price: number;
  unit: string;
  overridden: boolean;
  onCommit: (sku: string, price: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(price.toFixed(2));

  if (editing) {
    return (
      <input
        autoFocus
        inputMode="decimal"
        aria-label={`Unit price for ${sku}`}
        className="min-h-tap w-full rounded-xl border border-amberjob bg-slate-950 px-3 text-base"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          const next = Number(text);
          if (Number.isFinite(next) && next >= 0) onCommit(sku, next);
          setEditing(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") (event.target as HTMLInputElement).blur();
        }}
      />
    );
  }

  return (
    <button
      type="button"
      data-testid={`price-${sku.replace("/", "-").replace(":", "-")}`}
      onClick={() => {
        setText(price.toFixed(2));
        setEditing(true);
      }}
      className="min-h-tap rounded-xl border border-line bg-slate-950 px-3 text-left text-sm font-bold"
    >
      {formatMoney(price)}/{unit}
      {overridden ? <span className="ml-2 text-amberjob">Yours</span> : null}
    </button>
  );
}
