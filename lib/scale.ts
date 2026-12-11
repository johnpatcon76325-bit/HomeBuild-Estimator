import type { Calibration, PlanPin } from "./types";

export function feetBetween(
  a: { x: number; y: number },
  b: { x: number; y: number },
  calibration: Calibration,
  imageWidth: number,
  imageHeight: number,
): number | null {
  if (calibration.knownFt <= 0 || imageWidth <= 0 || imageHeight <= 0) return null;
  const px = (point: { x: number; y: number }) => ({
    x: point.x * imageWidth,
    y: point.y * imageHeight,
  });
  const start = px({ x: calibration.x1, y: calibration.y1 });
  const end = px({ x: calibration.x2, y: calibration.y2 });
  const knownPx = Math.hypot(end.x - start.x, end.y - start.y);
  if (knownPx < 1) return null;
  const distancePx = Math.hypot((b.x - a.x) * imageWidth, (b.y - a.y) * imageHeight);
  return (distancePx / knownPx) * calibration.knownFt;
}

/** Average device-to-panel distance, rounded to the nearest foot. */
export function averageHomerunFt(
  pins: PlanPin[],
  calibration: Calibration,
  imageWidth: number,
  imageHeight: number,
): number | null {
  const panel = pins.find((pin) => pin.symbol === "panel");
  const devices = pins.filter((pin) => pin.symbol !== "panel");
  if (!panel || devices.length === 0) return null;
  const distances = devices
    .map((pin) => feetBetween(panel, pin, calibration, imageWidth, imageHeight))
    .filter((value): value is number => value !== null && Number.isFinite(value));
  if (distances.length === 0) return null;
  const average = distances.reduce((sum, value) => sum + value, 0) / distances.length;
  return Math.max(8, Math.round(average));
}
