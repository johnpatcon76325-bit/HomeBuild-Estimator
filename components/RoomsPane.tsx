"use client";

import { useEffect, useState } from "react";
import { describeRoom } from "@/lib/ncec-engine";
import type { Job, RoomInput, RoomType } from "@/lib/types";
import { Field, fieldClass, Stepper, ToggleRow } from "./ui";

const TYPES: { id: RoomType; label: string }[] = [
  { id: "living", label: "Living" },
  { id: "dining", label: "Dining" },
  { id: "bedroom", label: "Bedroom" },
  { id: "bonus", label: "Bonus" },
  { id: "office", label: "Office" },
  { id: "hallway", label: "Hall" },
  { id: "kitchen", label: "Kitchen" },
  { id: "bathroom", label: "Bath" },
  { id: "powder", label: "Powder" },
  { id: "laundry", label: "Laundry" },
  { id: "garage", label: "Garage" },
  { id: "utility", label: "Utility" },
];

function NumberList({
  label,
  value,
  onCommit,
  hint,
}: {
  label: string;
  value: number[];
  onCommit: (value: number[]) => void;
  hint: string;
}) {
  const [text, setText] = useState(value.join(", "));
  useEffect(() => setText(value.join(", ")), [value.join(", ")]);
  return (
    <Field label={label}>
      <input
        className={fieldClass}
        value={text}
        inputMode="decimal"
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          const parts = text
            .split(/[^0-9.]+/)
            .map((part) => Number(part))
            .filter((part) => Number.isFinite(part) && part > 0);
          onCommit(parts);
        }}
      />
      <span className="mt-1 block text-xs text-slate-400">{hint}</span>
    </Field>
  );
}

export function RoomsPane({ job, onChange }: { job: Job; onChange: (job: Job) => void }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [addType, setAddType] = useState<RoomType>("bedroom");

  function patch(partial: Partial<Job>) {
    onChange({ ...job, ...partial });
  }

  function updateRoom(id: string, partial: Partial<RoomInput>) {
    onChange({
      ...job,
      rooms: job.rooms.map((room) => (room.id === id ? { ...room, ...partial } : room)),
    });
  }

  function addRoom() {
    const id = crypto.randomUUID();
    const bare = addType === "kitchen" || addType === "bathroom" || addType === "powder" || addType === "laundry" || addType === "garage" || addType === "utility";
    const room: RoomInput = {
      id,
      name: TYPES.find((type) => type.id === addType)?.label ?? "Room",
      type: addType,
      floor: 1,
      areaSqFt: addType === "bathroom" ? 40 : 120,
      ceilingHeightFt: job.ceilingHeightFt,
      wallSegmentsFt: bare || addType === "hallway" ? [] : [12, 10, 12, 8],
      hallwayLengthFt: addType === "hallway" ? 12 : undefined,
      counterSegmentsIn: addType === "kitchen" ? [72, 48] : undefined,
      islandSqFt: addType === "kitchen" ? 0 : undefined,
      islandLongIn: 0,
      islandShortIn: 0,
      basins: addType === "bathroom" || addType === "powder" ? 1 : undefined,
      bays: addType === "garage" ? 2 : undefined,
      hasDishwasher: addType === "kitchen",
      hasDisposal: addType === "kitchen",
      hasMicrowave: addType === "kitchen",
      hasElectricRange: addType === "kitchen",
      hasRefrigerator: addType === "kitchen",
      hasElectricDryer: addType === "laundry",
      switches: addType === "hallway" ? 0 : addType === "bathroom" ? 2 : 1,
      threeWayPairs: addType === "hallway" ? 1 : 0,
      recessedLights: 0,
      fanLight: addType === "bathroom",
    };
    onChange({ ...job, rooms: [...job.rooms, room] });
    setOpenId(id);
  }

  return (
    <div className="space-y-4">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amberjob">Specs</p>
        <h2 className="text-2xl font-bold">Rooms</h2>
        <p className="mt-1 text-sm text-slate-300">Wall segments drive the 6 ft / 12 ft receptacle count. Appliances add their own circuits.</p>
      </header>

      <section className="space-y-3 rounded-2xl border border-line bg-panel p-4">
        <h3 className="font-bold">Job</h3>
        <Field label="Job name">
          <input className={fieldClass} value={job.name} onChange={(event) => patch({ name: event.target.value })} />
        </Field>
        <Field label="Jurisdiction">
          <input className={fieldClass} value={job.jurisdiction} onChange={(event) => patch({ jurisdiction: event.target.value })} />
        </Field>
        <Stepper label="Stated sq ft" value={job.statedSqFt} min={0} max={20000} onChange={(statedSqFt) => patch({ statedSqFt })} />
        <Stepper label="Stories" value={job.stories} min={1} max={4} onChange={(stories) => patch({ stories })} />
        <Stepper label="Bedrooms" value={job.bedrooms} min={0} max={12} onChange={(bedrooms) => patch({ bedrooms })} />
        <Stepper label="Homerun" value={job.homerunFt} min={8} max={150} suffix="ft" onChange={(homerunFt) => patch({ homerunFt })} />
        <Stepper label="Upstairs extra" value={job.upstairsHomerunExtraFt} min={0} max={80} suffix="ft" onChange={(upstairsHomerunExtraFt) => patch({ upstairsHomerunExtraFt })} />
        <Stepper label="Ceiling" value={job.ceilingHeightFt} min={7} max={14} suffix="ft" onChange={(ceilingHeightFt) => patch({ ceilingHeightFt })} />
        <Stepper label="Water heater" value={job.waterHeaterKw} min={0} max={12} suffix="kW" onChange={(waterHeaterKw) => patch({ waterHeaterKw })} />
        <div className="flex gap-2">
          {([30, 40] as const).map((amps) => (
            <button
              key={amps}
              type="button"
              aria-pressed={job.condenserAmps === amps}
              onClick={() => patch({ condenserAmps: amps })}
              className={`min-h-tap flex-1 rounded-xl font-bold ${job.condenserAmps === amps ? "bg-amberjob text-slate-950" : "bg-slate-800"}`}
            >
              Condenser {amps}A
            </button>
          ))}
        </div>
        <Stepper label="Air handler" value={job.airHandlerAmps} min={30} max={70} suffix="A" onChange={(airHandlerAmps) => patch({ airHandlerAmps })} />
        <div className="grid gap-2">
          <ToggleRow label="Electric water heater" pressed={job.electricWaterHeater} onClick={() => patch({ electricWaterHeater: !job.electricWaterHeater })} />
          <ToggleRow label="Heat pump condenser" pressed={job.heatPump} onClick={() => patch({ heatPump: !job.heatPump })} />
          <ToggleRow label="Air handler / heat kit" detail="60A uses 4/2 NM-B, not 6/2" pressed={job.airHandler} onClick={() => patch({ airHandler: !job.airHandler })} />
          <ToggleRow label="EV charger rough-in" detail="50A 6/3 to a 14-50R" pressed={job.evChargerRoughIn} onClick={() => patch({ evChargerRoughIn: !job.evChargerRoughIn })} />
          <ToggleRow label="Attached garage" detail="Triggers CO alarms under R315" pressed={job.attachedGarage} onClick={() => patch({ attachedGarage: !job.attachedGarage })} />
          <ToggleRow label="Fuel-fired appliances" pressed={job.fuelFiredAppliances} onClick={() => patch({ fuelFiredAppliances: !job.fuelFiredAppliances })} />
          <ToggleRow label="Force CO alarms" pressed={job.forceCo} onClick={() => patch({ forceCo: !job.forceCo })} />
          <ToggleRow label="Panel in the garage" detail="Shortens garage and exterior homeruns" pressed={job.panelInGarage} onClick={() => patch({ panelInGarage: !job.panelInGarage })} />
          <ToggleRow label="Primary suite is separate" detail="Adds a second smoke outside the bedrooms" pressed={job.primarySleepingAreaSeparate} onClick={() => patch({ primarySleepingAreaSeparate: !job.primarySleepingAreaSeparate })} />
          <ToggleRow label="Share one bathroom circuit" detail="Code allows it. Default is one 20A per bath." pressed={job.combineBathroomCircuits} onClick={() => patch({ combineBathroomCircuits: !job.combineBathroomCircuits })} />
        </div>
      </section>

      <section className="space-y-3">
        {job.rooms.map((room) => {
          const open = openId === room.id;
          return (
            <article key={room.id} className="rounded-2xl border border-line bg-panel p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold">{room.name}</h3>
                  <p className="text-sm text-slate-400">{describeRoom(room)}</p>
                </div>
                <button type="button" className="min-h-tap rounded-xl bg-slate-800 px-4 font-bold" onClick={() => setOpenId(open ? null : room.id)}>
                  {open ? "Close" : "Edit"}
                </button>
              </div>
              {open ? (
                <div className="mt-4 space-y-3">
                  <Field label="Name">
                    <input className={fieldClass} value={room.name} onChange={(event) => updateRoom(room.id, { name: event.target.value })} />
                  </Field>
                  <Field label="Type">
                    <select className={fieldClass} value={room.type} onChange={(event) => updateRoom(room.id, { type: event.target.value as RoomType })}>
                      {TYPES.map((type) => (
                        <option key={type.id} value={type.id}>
                          {type.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Stepper label="Floor" value={room.floor} min={1} max={4} onChange={(floor) => updateRoom(room.id, { floor })} />
                  <Stepper label="Area" value={room.areaSqFt} min={0} max={2000} suffix="sf" onChange={(areaSqFt) => updateRoom(room.id, { areaSqFt })} />
                  <Stepper label="Ceiling" value={room.ceilingHeightFt} min={7} max={14} suffix="ft" onChange={(ceilingHeightFt) => updateRoom(room.id, { ceilingHeightFt })} />
                  <Stepper label="Switches" value={room.switches ?? 0} min={0} max={6} onChange={(switches) => updateRoom(room.id, { switches })} />
                  <Stepper label="3-way pairs" value={room.threeWayPairs ?? 0} min={0} max={4} onChange={(threeWayPairs) => updateRoom(room.id, { threeWayPairs })} />
                  <Stepper label="Recessed" value={room.recessedLights ?? 0} min={0} max={24} onChange={(recessedLights) => updateRoom(room.id, { recessedLights })} />
                  {(room.type === "living" || room.type === "dining" || room.type === "bedroom" || room.type === "bonus" || room.type === "office") && (
                    <NumberList
                      label="Wall segments, feet"
                      value={room.wallSegmentsFt}
                      hint="One number per usable wall, doors already removed. Example: 12, 11, 10, 8"
                      onCommit={(wallSegmentsFt) => updateRoom(room.id, { wallSegmentsFt })}
                    />
                  )}
                  {room.type === "hallway" ? (
                    <Stepper label="Hall length" value={room.hallwayLengthFt ?? 0} min={0} max={80} suffix="ft" onChange={(hallwayLengthFt) => updateRoom(room.id, { hallwayLengthFt })} />
                  ) : null}
                  {room.type === "kitchen" ? (
                    <>
                      <NumberList
                        label="Counter segments, inches"
                        value={room.counterSegmentsIn ?? []}
                        hint="Split at the sink and the range. 48 in. of counter is one receptacle."
                        onCommit={(counterSegmentsIn) => updateRoom(room.id, { counterSegmentsIn })}
                      />
                      <Stepper label="Island sq ft" value={room.islandSqFt ?? 0} min={0} max={80} onChange={(islandSqFt) => updateRoom(room.id, { islandSqFt })} />
                      <Stepper label="Island long side" value={room.islandLongIn ?? 0} min={0} max={180} suffix="in" onChange={(islandLongIn) => updateRoom(room.id, { islandLongIn })} />
                      <Stepper label="Island short side" value={room.islandShortIn ?? 0} min={0} max={80} suffix="in" onChange={(islandShortIn) => updateRoom(room.id, { islandShortIn })} />
                      <ToggleRow label="Dishwasher" pressed={!!room.hasDishwasher} onClick={() => updateRoom(room.id, { hasDishwasher: !room.hasDishwasher })} />
                      <ToggleRow label="Disposal" pressed={!!room.hasDisposal} onClick={() => updateRoom(room.id, { hasDisposal: !room.hasDisposal })} />
                      <ToggleRow label="Microwave" pressed={!!room.hasMicrowave} onClick={() => updateRoom(room.id, { hasMicrowave: !room.hasMicrowave })} />
                      <ToggleRow label="Electric range" pressed={!!room.hasElectricRange} onClick={() => updateRoom(room.id, { hasElectricRange: !room.hasElectricRange })} />
                      <ToggleRow label="Refrigerator" pressed={!!room.hasRefrigerator} onClick={() => updateRoom(room.id, { hasRefrigerator: !room.hasRefrigerator })} />
                    </>
                  ) : null}
                  {room.type === "bathroom" || room.type === "powder" ? (
                    <>
                      <Stepper label="Basins" value={room.basins ?? 1} min={1} max={3} onChange={(basins) => updateRoom(room.id, { basins })} />
                      {room.type === "bathroom" ? (
                        <ToggleRow label="Fan / light on 14/3" pressed={!!room.fanLight} onClick={() => updateRoom(room.id, { fanLight: !room.fanLight })} />
                      ) : null}
                    </>
                  ) : null}
                  {room.type === "laundry" ? (
                    <ToggleRow label="Electric dryer" pressed={!!room.hasElectricDryer} onClick={() => updateRoom(room.id, { hasElectricDryer: !room.hasElectricDryer })} />
                  ) : null}
                  {room.type === "garage" ? <Stepper label="Bays" value={room.bays ?? 1} min={1} max={4} onChange={(bays) => updateRoom(room.id, { bays })} /> : null}
                  {room.type === "hallway" ? (
                    <ToggleRow label="This hall is the stair" pressed={!!room.isStair} onClick={() => updateRoom(room.id, { isStair: !room.isStair })} />
                  ) : null}
                  <button
                    type="button"
                    className="min-h-tap w-full rounded-xl border border-red-800 font-bold text-red-200"
                    onClick={() => onChange({ ...job, rooms: job.rooms.filter((item) => item.id !== room.id) })}
                  >
                    Delete room
                  </button>
                </div>
              ) : null}
            </article>
          );
        })}
      </section>

      <section className="rounded-2xl border border-line bg-panel p-4">
        <h3 className="font-bold">Add a room</h3>
        <div className="mt-3 flex gap-2">
          <select className={fieldClass} value={addType} onChange={(event) => setAddType(event.target.value as RoomType)} aria-label="Room type to add">
            {TYPES.map((type) => (
              <option key={type.id} value={type.id}>
                {type.label}
              </option>
            ))}
          </select>
          <button type="button" onClick={addRoom} className="min-h-tap shrink-0 rounded-xl bg-amberjob px-4 font-bold text-slate-950">
            Add
          </button>
        </div>
      </section>
    </div>
  );
}
