export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
  suffix,
  testId,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  suffix?: string;
  testId?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <span className="text-sm font-semibold text-slate-200">{label}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="min-h-tap min-w-tap rounded-xl bg-slate-800 text-xl font-bold text-amberjob"
          onClick={() => onChange(Math.max(min, value - 1))}
          aria-label={`Decrease ${label}`}
        >
          −
        </button>
        <span className="qty min-w-[4.5rem] text-center text-lg font-bold" data-testid={testId}>
          {value}
          {suffix ? <span className="ml-1 text-sm font-semibold text-slate-400">{suffix}</span> : null}
        </span>
        <button
          type="button"
          className="min-h-tap min-w-tap rounded-xl bg-slate-800 text-xl font-bold text-amberjob"
          onClick={() => onChange(Math.min(max, value + 1))}
          aria-label={`Increase ${label}`}
        >
          +
        </button>
      </div>
    </div>
  );
}

export function ToggleRow({
  label,
  detail,
  pressed,
  onClick,
}: {
  label: string;
  detail?: string;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className="flex min-h-tap w-full items-center justify-between gap-3 rounded-xl border border-line bg-panel px-3 py-2 text-left"
    >
      <span>
        <span className="block font-semibold">{label}</span>
        {detail ? <span className="block text-sm text-slate-400">{detail}</span> : null}
      </span>
      <span className={`rounded-full px-3 py-1 text-sm font-bold ${pressed ? "bg-amberjob text-slate-950" : "bg-slate-800 text-slate-300"}`}>
        {pressed ? "On" : "Off"}
      </span>
    </button>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-slate-300">{label}</span>
      {children}
    </label>
  );
}

export const fieldClass =
  "min-h-tap w-full rounded-xl border border-line bg-slate-950 px-3 text-base text-slate-50 outline-none focus:border-amberjob";
