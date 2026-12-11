"use client";

import { useEffect, useMemo, useState } from "react";
import { calculateTakeoff, clampWaste } from "@/lib/ncec-engine";
import { blankJob, SAMPLE_HOUSES, toJob } from "@/lib/samples";
import { loadStore, saveStore } from "@/lib/storage";
import type { Job } from "@/lib/types";
import { BlueprintPane } from "./BlueprintPane";
import { PhasePane } from "./PhasePane";
import { RoomsPane } from "./RoomsPane";
import { SmsPane } from "./SmsPane";

type Tab = "blueprint" | "rooms" | "rough" | "trim" | "sms";

const TABS: { id: Tab; label: string; full: string }[] = [
  { id: "blueprint", label: "Plan", full: "Blueprint" },
  { id: "rooms", label: "Rooms", full: "Rooms" },
  { id: "rough", label: "Rough", full: "Rough-In" },
  { id: "trim", label: "Trim", full: "Trim-Out" },
  { id: "sms", label: "SMS", full: "SMS Export" },
];

export function JobLockApp() {
  const [hydrated, setHydrated] = useState(false);
  const [jobs, setJobs] = useState<Job[]>(() => SAMPLE_HOUSES.map(toJob));
  const [activeId, setActiveId] = useState(SAMPLE_HOUSES[0].id);
  const [tab, setTab] = useState<Tab>("blueprint");
  const [saved, setSaved] = useState<"phone" | "unsaved">("unsaved");

  useEffect(() => {
    const stored = loadStore();
    if (stored?.jobs?.length) {
      setJobs(stored.jobs);
      setActiveId(stored.jobs.some((job) => job.id === stored.activeId) ? stored.activeId : stored.jobs[0].id);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    setSaved(saveStore({ jobs, activeId }) ? "phone" : "unsaved");
  }, [jobs, activeId, hydrated]);

  const job = jobs.find((item) => item.id === activeId) ?? jobs[0];
  const takeoff = useMemo(() => (job ? calculateTakeoff(job) : null), [job]);

  function replace(next: Job) {
    setJobs((list) => list.map((item) => (item.id === next.id ? { ...next, updatedAt: new Date().toISOString() } : item)));
  }

  function loadSample(id: string) {
    const sample = SAMPLE_HOUSES.find((item) => item.id === id);
    if (!sample) return;
    const fresh = toJob(sample);
    setJobs((list) => {
      const exists = list.some((item) => item.id === id);
      return exists ? list.map((item) => (item.id === id ? fresh : item)) : [fresh, ...list];
    });
    setActiveId(id);
    setTab("blueprint");
  }

  if (!hydrated || !job || !takeoff) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-ink px-6 text-center">
        <p className="text-sm font-bold uppercase tracking-[0.25em] text-amberjob">JobLock+</p>
        <h1 className="text-3xl font-bold">Electro Takeoff</h1>
        <p className="max-w-xs text-slate-400">Opening the job saved on this phone.</p>
      </main>
    );
  }

  return (
    <div className="min-h-dvh bg-ink text-slate-50">
      <header className="sticky top-0 z-20 border-b border-line bg-ink/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amberjob text-xl font-black text-slate-950" aria-hidden>
                ⚡
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-amberjob">JobLock+</p>
                <h1 className="text-lg font-bold leading-none">Electro Takeoff</h1>
              </div>
            </div>
            <p className="text-right text-xs font-semibold text-slate-400" data-testid="save-state">
              {saved === "phone" ? "Saved on this phone" : "Storage blocked"}
            </p>
          </div>
          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            <label className="sr-only" htmlFor="job-select">
              Active job
            </label>
            <select
              id="job-select"
              className="min-h-tap w-full rounded-xl border border-line bg-panel px-3 font-semibold md:flex-1"
              value={job.id}
              onChange={(event) => setActiveId(event.target.value)}
            >
              {jobs.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-panel px-2">
              <button
                type="button"
                data-testid="waste-dec"
                className="min-h-tap min-w-tap text-2xl font-bold text-amberjob"
                aria-label="Decrease waste percent"
                onClick={() => replace({ ...job, wastePercent: clampWaste(job.wastePercent - 1) })}
              >
                −
              </button>
              <span className="qty text-center text-lg font-bold" data-testid="waste-value">
                {takeoff.wastePercent}% waste
              </span>
              <button
                type="button"
                data-testid="waste-inc"
                className="min-h-tap min-w-tap text-2xl font-bold text-amberjob"
                aria-label="Increase waste percent"
                onClick={() => replace({ ...job, wastePercent: clampWaste(job.wastePercent + 1) })}
              >
                +
              </button>
            </div>
            <button
              type="button"
              className="min-h-tap rounded-xl bg-slate-800 px-4 font-bold"
              onClick={() => {
                const created = blankJob();
                setJobs((list) => [created, ...list]);
                setActiveId(created.id);
                setTab("rooms");
              }}
            >
              New job
            </button>
          </div>
        </div>
      </header>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ink/95 px-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-1 backdrop-blur md:static md:z-auto md:border-b md:border-t-0 md:px-4"
        aria-label="Sections"
      >
        <div className="mx-auto grid max-w-5xl grid-cols-5 gap-1">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={`tab-${item.id}`}
              aria-label={item.full}
              aria-current={tab === item.id ? "page" : undefined}
              onClick={() => setTab(item.id)}
              className={`flex min-h-tap flex-col items-center justify-center rounded-xl text-xs font-bold md:text-sm ${tab === item.id ? "bg-slate-900 text-amberjob md:bg-amberjob md:text-slate-950" : "text-slate-300"}`}
            >
              <span className="text-base leading-none md:hidden" aria-hidden>
                {item.id === "blueprint" ? "▣" : item.id === "rooms" ? "▢" : item.id === "rough" ? "≡" : item.id === "trim" ? "⌁" : "✉"}
              </span>
              <span className="md:hidden">{item.label}</span>
              <span className="hidden md:inline">{item.full}</span>
            </button>
          ))}
        </div>
      </nav>

      <main className="mx-auto max-w-5xl px-4 pb-28 pt-4 md:pb-10">
        {tab === "blueprint" ? <BlueprintPane job={job} takeoff={takeoff} onChange={replace} onLoadSample={loadSample} /> : null}
        {tab === "rooms" ? <RoomsPane job={job} onChange={replace} /> : null}
        {tab === "rough" ? <PhasePane phase="rough-in" takeoff={takeoff} /> : null}
        {tab === "trim" ? <PhasePane phase="trim-out" takeoff={takeoff} /> : null}
        {tab === "sms" ? <SmsPane job={job} takeoff={takeoff} /> : null}
      </main>

    </div>
  );
}
