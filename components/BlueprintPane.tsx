"use client";

import { useEffect, useRef, useState } from "react";
import { optimizeBlueprintPhoto } from "@/lib/blueprint-photo";
import type { Takeoff } from "@/lib/ncec-engine";
import { publicPath } from "@/lib/public-path";
import { sampleAsset } from "@/lib/samples";
import { averageHomerunFt } from "@/lib/scale";
import { loadBlueprint, saveBlueprint } from "@/lib/storage";
import type { Job, PinSymbol, PlanPin } from "@/lib/types";
import { noKeyMessage, type VisionParse } from "@/lib/vision";

const SYMBOLS: { id: PinSymbol; label: string; mark: string }[] = [
  { id: "tr15", label: "15A TR", mark: "15" },
  { id: "gfci20", label: "20A GFCI", mark: "GFI" },
  { id: "wr", label: "WR Exterior", mark: "WR" },
  { id: "switch", label: "Switch", mark: "SW" },
  { id: "threeWay", label: "3-Way", mark: "3W" },
  { id: "dedicated240", label: "Dedicated 240V", mark: "240" },
  { id: "panel", label: "Panel", mark: "P" },
];

type PdfDoc = {
  numPages: number;
  getPage: (n: number) => Promise<{
    getViewport: (args: { scale: number }) => { width: number; height: number };
    render: (args: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }) => { promise: Promise<void> };
  }>;
};

export function BlueprintPane({
  job,
  takeoff,
  onChange,
  onLoadSample,
}: {
  job: Job;
  takeoff: Takeoff;
  onChange: (job: Job) => void;
  onLoadSample: (id: string) => void;
}) {
  const [symbol, setSymbol] = useState<PinSymbol>("tr15");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(job.blueprint.pageCount ?? 1);
  const [sheet, setSheet] = useState<"drawing" | "pdf">("drawing");
  const [uploadUrl, setUploadUrl] = useState<string | null>(null);
  const [uploadKind, setUploadKind] = useState<"image" | "pdf" | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [knownFt, setKnownFt] = useState(job.calibration?.knownFt ?? 10);
  const [calibrating, setCalibrating] = useState(false);
  const [calA, setCalA] = useState<{ x: number; y: number } | null>(null);
  const [imageSize, setImageSize] = useState({ w: 1000, h: 780 });
  const sheetRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; px: number; py: number; moved: boolean } | null>(null);
  const localPreview = useRef<{ jobId: string; mime: string; url: string } | null>(null);

  function rememberPreview(url: string, mime: string) {
    if (localPreview.current && localPreview.current.url !== url) URL.revokeObjectURL(localPreview.current.url);
    localPreview.current = { jobId: job.id, mime, url };
    setUploadUrl(url);
  }

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setPage(1);
    setSheet("drawing");
    setPdfError(null);
    setCalA(null);
    let cancelled = false;
    let effectUrl: string | null = null;
    (async () => {
      if (job.blueprint.source !== "upload") {
        setUploadUrl(null);
        setUploadKind(null);
        setPdfBytes(null);
        return;
      }
      const mime = job.blueprint.mime || "";
      const preview = localPreview.current;
      if (preview && preview.jobId === job.id && preview.mime === mime) {
        const isPdf = mime.includes("pdf");
        setUploadKind(isPdf ? "pdf" : "image");
        setUploadUrl(preview.url);
        return;
      }
      const blob = await loadBlueprint(job.id);
      if (cancelled || !blob) return;
      effectUrl = URL.createObjectURL(blob);
      if (cancelled) {
        URL.revokeObjectURL(effectUrl);
        return;
      }
      const isPdf = (mime || blob.type).includes("pdf");
      setUploadKind(isPdf ? "pdf" : "image");
      setUploadUrl(effectUrl);
      if (isPdf) setPdfBytes(new Uint8Array(await blob.arrayBuffer()));
    })().catch(() => setPdfError("The saved plan could not be opened on this phone."));
    return () => {
      cancelled = true;
      if (effectUrl) URL.revokeObjectURL(effectUrl);
    };
  }, [job.id, job.blueprint.source, job.blueprint.mime, job.blueprint.fileName]);

  useEffect(() => {
    if (job.blueprint.source !== "upload") setNotice(null);
  }, [job.id, job.blueprint.source]);

  useEffect(() => {
    const showPdf = sheet === "pdf" || uploadKind === "pdf";
    if (!showPdf) return;
    let cancelled = false;
    (async () => {
      let data = pdfBytes;
      if (!data && job.blueprint.sampleId === "wake-ranch" && sheet === "pdf") {
        const response = await fetch(publicPath("/samples/wake-ranch.pdf"));
        if (!response.ok) throw new Error("Sample PDF missing");
        data = new Uint8Array(await response.arrayBuffer());
      }
      if (!data) return;
      const pdfjs = (await import("pdfjs-dist")) as unknown as {
        GlobalWorkerOptions: { workerSrc: string };
        getDocument: (src: { data: Uint8Array }) => { promise: Promise<PdfDoc> };
      };
      pdfjs.GlobalWorkerOptions.workerSrc = publicPath("/pdf.worker.min.mjs");
      const doc = await pdfjs.getDocument({ data }).promise;
      if (cancelled) return;
      setPageCount(doc.numPages);
      const pdfPage = await doc.getPage(Math.min(page, doc.numPages));
      const viewport = pdfPage.getViewport({ scale: 1.5 });
      const canvas = canvasRef.current;
      const context = canvas?.getContext("2d");
      if (!canvas || !context) return;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      setImageSize({ w: viewport.width, h: viewport.height });
      await pdfPage.render({ canvasContext: context, viewport }).promise;
      setPdfError(null);
    })().catch(() => setPdfError("This PDF could not be drawn. Use the room list, or upload a PNG or JPG of the sheet."));
    return () => {
      cancelled = true;
    };
  }, [sheet, uploadKind, pdfBytes, page, job.blueprint.sampleId]);

  const asset = job.blueprint.sampleId ? sampleAsset(job.blueprint.sampleId) : null;
  const showPdf = sheet === "pdf" || uploadKind === "pdf";
  const imageSrc = uploadKind === "image" ? uploadUrl : asset?.svg ?? null;

  function addPin(x: number, y: number) {
    const pin: PlanPin = { id: crypto.randomUUID(), symbol, page: page - 1, x, y };
    onChange({ ...job, pins: [...job.pins, pin] });
  }

  function pointerDown(event: React.PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, px: pan.x, py: pan.y, moved: false };
  }

  function pointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    const dx = event.clientX - drag.current.x;
    const dy = event.clientY - drag.current.y;
    if (Math.hypot(dx, dy) > 8) drag.current.moved = true;
    if (drag.current.moved) setPan({ x: drag.current.px + dx, y: drag.current.py + dy });
  }

  function pointerUp(event: React.PointerEvent<HTMLDivElement>) {
    const info = drag.current;
    drag.current = null;
    if (!info || info.moved || !sheetRef.current) return;
    const rect = sheetRef.current.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    if (calibrating) {
      if (!calA) {
        setCalA({ x, y });
        return;
      }
      onChange({ ...job, calibration: { x1: calA.x, y1: calA.y, x2: x, y2: y, knownFt } });
      setCalA(null);
      setCalibrating(false);
      setNotice(`Scale set at ${knownFt} ft. Drop a panel pin and device pins, then use pin distances.`);
      return;
    }
    addPin(x, y);
  }

  function revealSheet() {
    document.getElementById("blueprint-stage")?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  async function openPlanFile(file: File | undefined, kind: "upload" | "camera") {
    if (!file) return;
    const namedPdf = file.name.toLowerCase().endsWith(".pdf");
    const isPdf = kind === "upload" && (file.type === "application/pdf" || namedPdf);
    const isImage = file.type.startsWith("image/") || /\.(png|jpe?g|webp|heic|heif)$/i.test(file.name);
    if (kind === "camera" && !isImage) {
      setNotice("The camera button takes a photo. Use Upload plan for a PDF.");
      return;
    }
    if (!isPdf && !isImage) {
      setNotice("Use a PDF, PNG, JPG, or WebP of the plan.");
      return;
    }

    setPdfError(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setPage(1);
    revealSheet();

    let ready = file;
    if (kind === "camera") {
      setOptimizing(true);
      setNotice("Optimizing the photo for this phone…");
      try {
        ready = await optimizeBlueprintPhoto(file);
      } catch {
        ready = file;
      }
    }

    const mime = ready.type || (isPdf ? "application/pdf" : "image/jpeg");
    let saved = true;
    try {
      await saveBlueprint(job.id, ready);
    } catch {
      saved = false;
    }

    if (isPdf) {
      setPdfBytes(new Uint8Array(await ready.arrayBuffer()));
      setUploadKind("pdf");
      setSheet("pdf");
    } else {
      rememberPreview(URL.createObjectURL(ready), mime);
      setPdfBytes(null);
      setUploadKind("image");
      setSheet("drawing");
    }
    onChange({
      ...job,
      blueprint: { source: "upload", fileName: ready.name, mime, pageCount: 1 },
    });
    setOptimizing(false);
    if (!saved) {
      setNotice("This phone blocked saving the plan. It stays open for now, but it may be gone after a reload.");
    } else if (kind === "camera") {
      setNotice("Photo is on the sheet. Tap to drop a pin, or start a scale line to measure.");
      revealSheet();
    } else {
      setNotice(null);
    }
  }

  async function analyze() {
    setBusy(true);
    setNotice(null);
    try {
      const dataUrl = await snapshot();
      const response = await fetch(publicPath("/api/analyze-blueprint"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: dataUrl, mime: "image/jpeg" }),
      });
      const contentType = response.headers.get("content-type") || "";
      if (response.status === 404 || response.status === 405 || !contentType.includes("json")) {
        setNotice(noKeyMessage());
        return;
      }
      const payload = (await response.json()) as { ok: boolean; message?: string; code?: string; plan?: VisionParse };
      if (!payload.ok || !payload.plan) {
        setNotice(payload.code === "NO_API_KEY" ? noKeyMessage() : payload.message || noKeyMessage());
        return;
      }
      onChange(mergePlan(job, payload.plan));
      setNotice(`Loaded ${payload.plan.rooms.length} rooms from the sheet. Check them on the Rooms tab before you order.`);
    } catch {
      setNotice(noKeyMessage());
    } finally {
      setBusy(false);
    }
  }

  async function snapshot(): Promise<string> {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No canvas");
    if (showPdf && canvasRef.current) {
      return canvasRef.current.toDataURL("image/jpeg", 0.7);
    }
    const source = sheetRef.current?.querySelector("img");
    if (!source) throw new Error("Open a drawing first.");
    const scale = Math.min(1, 1400 / source.naturalWidth);
    canvas.width = Math.max(1, Math.round(source.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(source.naturalHeight * scale));
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.7);
  }

  function applyScale() {
    if (!job.calibration) return;
    const feet = averageHomerunFt(job.pins, job.calibration, imageSize.w, imageSize.h);
    if (!feet) {
      setNotice("Drop a panel pin and at least one device pin, then set the scale line.");
      return;
    }
    onChange({ ...job, homerunFt: feet });
    setNotice(`Homerun set to ${feet} ft from the pins.`);
  }

  const visiblePins = job.pins.filter((pin) => pin.page === page - 1);
  const counts = [
    ["15A TR", takeoff.summary.tr15, "tr15"],
    ["20A GFCI", takeoff.summary.gfci20, "gfci20"],
    ["WR", takeoff.summary.wrGfci20, "wr"],
    ["Switch", takeoff.summary.singlePole, "switch"],
    ["3-way", takeoff.summary.threeWay, "threeWay"],
    ["240V", takeoff.summary.r1450, "dedicated240"],
  ] as const;

  return (
    <div className="space-y-4">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amberjob">Plan</p>
        <h2 className="text-2xl font-bold">Blueprint</h2>
        <p className="mt-1 text-sm text-slate-300">
          Open a sample, or upload a PDF or photo. Pins add devices on top of the room-spec count.
        </p>
      </header>

      <div className="grid grid-cols-3 gap-2">
        {[
          ["wake-ranch", "Ranch"],
          ["two-story", "Two-story"],
          ["townhome", "Townhome"],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            data-testid={`sample-${id}`}
            onClick={() => onLoadSample(id)}
            className={`min-h-tap rounded-xl px-2 text-sm font-bold ${job.id === id ? "bg-amberjob text-slate-950" : "bg-slate-800 text-slate-100"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="flex min-h-tap cursor-pointer items-center justify-center rounded-xl bg-amberjob px-3 text-center font-bold text-slate-950">
          Upload plan
          <input
            className="sr-only"
            type="file"
            accept="application/pdf,image/png,image/jpeg,image/webp"
            data-testid="upload-plan"
            onChange={(event) => {
              void openPlanFile(event.target.files?.[0], "upload");
              event.target.value = "";
            }}
          />
        </label>
        <label
          className={`flex min-h-tap cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl bg-amberjob px-2 py-2 text-center text-sm font-bold leading-tight text-slate-950 ${optimizing ? "pointer-events-none opacity-70" : ""}`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 8h3l2-2h6l2 2h3v11H4V8z" strokeLinejoin="round" />
            <circle cx="12" cy="13" r="3" />
          </svg>
          <span>{optimizing ? "Optimizing…" : "Take Photo of Blueprint"}</span>
          <input
            className="sr-only"
            type="file"
            accept="image/*"
            capture="environment"
            disabled={optimizing}
            aria-label="Take Photo of Blueprint"
            data-testid="snap-blueprint"
            onChange={(event) => {
              void openPlanFile(event.target.files?.[0], "camera");
              event.target.value = "";
            }}
          />
        </label>
      </div>
      <button type="button" data-testid="analyze-plan" disabled={busy} onClick={() => void analyze()} className="min-h-tap w-full rounded-xl border border-amberjob font-bold text-amberjob disabled:opacity-60">
        {busy ? "Reading…" : "Analyze sheet"}
      </button>
      {asset?.pdf ? (
        <button type="button" data-testid="open-sample-pdf" onClick={() => setSheet(sheet === "pdf" ? "drawing" : "pdf")} className="min-h-tap w-full rounded-xl bg-slate-800 font-bold">
          {sheet === "pdf" ? "Show schematic drawing" : "Open ranch PDF sheet"}
        </button>
      ) : null}
      {notice ? (
        <p data-testid="ai-notice" className="rounded-xl border border-amber-700/60 bg-amber-950/40 p-3 text-sm leading-relaxed text-amber-50">
          {notice}
        </p>
      ) : null}
      {pdfError ? <p className="rounded-xl border border-red-900 bg-red-950/50 p-3 text-sm text-red-100">{pdfError}</p> : null}

      <div id="blueprint-stage" className="overflow-hidden rounded-2xl border border-line bg-[#d7d1c4]">
        <div className="flex items-center justify-between gap-2 bg-slate-950 px-2 py-2">
          <button type="button" className="min-h-tap min-w-tap rounded-xl bg-slate-800 text-xl font-bold" onClick={() => setZoom((value) => Math.max(1, Number((value - 0.25).toFixed(2))))} aria-label="Zoom out">
            −
          </button>
          <span className="text-sm font-bold text-slate-200">{Math.round(zoom * 100)}%</span>
          <button type="button" className="min-h-tap min-w-tap rounded-xl bg-slate-800 text-xl font-bold" onClick={() => setZoom((value) => Math.min(4, Number((value + 0.25).toFixed(2))))} aria-label="Zoom in">
            +
          </button>
          <button type="button" className="min-h-tap rounded-xl bg-slate-800 px-3 text-sm font-bold" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}>
            Fit
          </button>
          {showPdf && pageCount > 1 ? (
            <>
              <button type="button" className="min-h-tap rounded-xl bg-slate-800 px-3 font-bold" onClick={() => setPage((value) => Math.max(1, value - 1))} aria-label="Previous page">
                Prev
              </button>
              <span className="text-sm font-bold">{page}/{pageCount}</span>
              <button type="button" className="min-h-tap rounded-xl bg-slate-800 px-3 font-bold" onClick={() => setPage((value) => Math.min(pageCount, value + 1))} aria-label="Next page">
                Next
              </button>
            </>
          ) : null}
        </div>
        <div className="sheet-scroll relative h-[420px] overflow-hidden touch-none md:h-[640px]">
          <div
            ref={sheetRef}
            data-testid="plan-sheet"
            className="relative origin-top-left"
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
            onPointerDown={pointerDown}
            onPointerMove={pointerMove}
            onPointerUp={pointerUp}
          >
            {optimizing ? (
              <div data-testid="photo-optimizing" className="flex h-64 items-center justify-center bg-slate-200 p-6 text-center text-lg font-bold text-slate-800">
                Optimizing photo…
              </div>
            ) : showPdf ? (
              <canvas ref={canvasRef} className="block max-w-none bg-white" />
            ) : imageSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageSrc}
                alt={`${job.name} plan`}
                className="block h-auto w-full max-w-none select-none"
                draggable={false}
                onLoad={(event) => setImageSize({ w: event.currentTarget.naturalWidth, h: event.currentTarget.naturalHeight })}
              />
            ) : (
              <div className="flex h-64 items-center justify-center bg-slate-200 p-6 text-center text-slate-800">
                Upload a plan or load a sample. Room specs still produce a takeoff.
              </div>
            )}
            {visiblePins.map((pin) => {
              const meta = SYMBOLS.find((item) => item.id === pin.symbol);
              return (
                <button
                  key={pin.id}
                  type="button"
                  className="absolute flex min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-slate-950 bg-amberjob px-1 text-[10px] font-black text-slate-950"
                  style={{ left: `${pin.x * 100}%`, top: `${pin.y * 100}%` }}
                  aria-label={`Remove ${meta?.label ?? "pin"}`}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation();
                    onChange({ ...job, pins: job.pins.filter((item) => item.id !== pin.id) });
                  }}
                >
                  {meta?.mark}
                </button>
              );
            })}
            {job.calibration ? (
              <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                <line x1={job.calibration.x1 * 100} y1={job.calibration.y1 * 100} x2={job.calibration.x2 * 100} y2={job.calibration.y2 * 100} stroke="#9a3412" strokeWidth="1.5" />
              </svg>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {SYMBOLS.map((item) => (
          <button
            key={item.id}
            type="button"
            data-testid={`symbol-${item.id}`}
            aria-pressed={symbol === item.id}
            onClick={() => setSymbol(item.id)}
            className={`min-h-tap rounded-xl px-2 text-sm font-bold ${symbol === item.id ? "bg-amberjob text-slate-950" : "bg-slate-800 text-slate-100"}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <p className="text-sm text-slate-400">Selected: {SYMBOLS.find((item) => item.id === symbol)?.label}. Tap the sheet to drop it. Tap a pin to remove it. Drag to pan.</p>

      <section className="rounded-2xl border border-line bg-panel p-4">
        <h3 className="font-bold">Scale</h3>
        <p className="mt-1 text-sm text-slate-400">Tap one end of a known wall, tap the other end, enter the feet, then apply.</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="min-h-tap rounded-xl bg-slate-800 px-4 font-bold"
            onClick={() => {
              setCalibrating(true);
              setCalA(null);
              setNotice("Tap one end of a wall you know, then the other end.");
            }}
          >
            {calibrating ? "Tap the two ends" : "Start scale line"}
          </button>
          <label className="flex items-center gap-2 text-sm font-semibold">
            Feet
            <input
              inputMode="decimal"
              className="min-h-tap w-24 rounded-xl border border-line bg-slate-950 px-3"
              value={knownFt}
              onChange={(event) => setKnownFt(Number(event.target.value) || 0)}
            />
          </label>
          <button type="button" className="min-h-tap rounded-xl bg-amberjob px-4 font-bold text-slate-950" onClick={applyScale}>
            Use pin distances
          </button>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-2">
        {counts.map(([label, total, id]) => {
          const extra = job.pins.filter((pin) => pin.symbol === id).length;
          return (
            <div key={id} className="rounded-xl border border-line bg-panel px-3 py-3">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-400">{label}</p>
              <p className="qty text-3xl font-bold text-amberjob" data-testid={`count-${id}`}>
                {total}
              </p>
              <p className="text-xs text-slate-400">{extra > 0 ? `${extra} pinned extra` : "From rooms"}</p>
            </div>
          );
        })}
      </section>
    </div>
  );
}

function mergePlan(job: Job, plan: VisionParse): Job {
  return {
    ...job,
    name: plan.name || job.name,
    statedSqFt: plan.statedSqFt || job.statedSqFt,
    stories: plan.stories || job.stories,
    bedrooms: plan.bedrooms ?? job.bedrooms,
    bathrooms: plan.bathrooms ?? job.bathrooms,
    rooms: plan.rooms.map((room: VisionParse["rooms"][number]) => ({
      id: crypto.randomUUID(),
      name: room.name,
      type: room.type,
      floor: room.floor,
      areaSqFt: room.areaSqFt || 100,
      ceilingHeightFt: job.ceilingHeightFt,
      wallSegmentsFt:
        room.wallSegmentsFt.length > 0
          ? room.wallSegmentsFt
          : room.type === "kitchen" || room.type === "bathroom" || room.type === "powder" || room.type === "laundry" || room.type === "garage"
            ? []
            : [12, 10, 12, 8],
      hallwayLengthFt: room.hallwayLengthFt,
      counterSegmentsIn: room.counterSegmentsIn,
      islandSqFt: room.islandSqFt,
      islandLongIn: room.islandLongIn,
      islandShortIn: room.islandShortIn,
      basins: room.basins ?? (room.type === "bathroom" || room.type === "powder" ? 1 : undefined),
      bays: room.bays ?? (room.type === "garage" ? 2 : undefined),
      hasDishwasher: room.type === "kitchen",
      hasDisposal: room.type === "kitchen",
      hasMicrowave: room.type === "kitchen",
      hasElectricRange: room.type === "kitchen",
      hasRefrigerator: room.type === "kitchen",
      hasElectricDryer: room.type === "laundry",
      switches: room.type === "bathroom" ? 2 : room.type === "hallway" ? 0 : 1,
      threeWayPairs: 0,
      recessedLights: 0,
      fanLight: room.type === "bathroom",
    })),
  };
}
