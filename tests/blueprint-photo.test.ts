import { describe, expect, it } from "vitest";
import { BLUEPRINT_PHOTO_MAX_EDGE, scaledPhotoSize } from "../lib/blueprint-photo";

describe("blueprint photo scale", () => {
  it("shrinks 12MP and 48MP phone photos to a 2400px long edge", () => {
    expect(BLUEPRINT_PHOTO_MAX_EDGE).toBe(2400);
    expect(scaledPhotoSize(4032, 3024)).toEqual({ width: 2400, height: 1800 });
    expect(scaledPhotoSize(8000, 6000)).toEqual({ width: 2400, height: 1800 });
    expect(scaledPhotoSize(3024, 4032)).toEqual({ width: 1800, height: 2400 });
  });

  it("leaves a sheet that already fits the cap at its own size", () => {
    expect(scaledPhotoSize(1600, 1200)).toEqual({ width: 1600, height: 1200 });
    expect(scaledPhotoSize(2400, 1800)).toEqual({ width: 2400, height: 1800 });
    expect(scaledPhotoSize(0, 0)).toEqual({ width: 1, height: 1 });
  });
});
