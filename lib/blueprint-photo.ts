/**
 * Phone cameras shoot 12–48MP stills. Those files are slow to draw and easy
 * to blow an IndexedDB quota. Scale the long edge to 2400px and re-encode
 * as WebP (JPEG if the browser cannot), which stays readable in the pin sheet.
 */

export const BLUEPRINT_PHOTO_MAX_EDGE = 2400;
export const BLUEPRINT_PHOTO_QUALITY = 0.84;

export function scaledPhotoSize(
  width: number,
  height: number,
  maxEdge = BLUEPRINT_PHOTO_MAX_EDGE,
): { width: number; height: number } {
  const safeWidth = Number.isFinite(width) ? Math.max(0, width) : 0;
  const safeHeight = Number.isFinite(height) ? Math.max(0, height) : 0;
  const edge = Math.max(safeWidth, safeHeight);
  if (edge === 0) return { width: 1, height: 1 };
  if (edge <= maxEdge) {
    return { width: Math.max(1, Math.round(safeWidth)), height: Math.max(1, Math.round(safeHeight)) };
  }
  const scale = maxEdge / edge;
  return {
    width: Math.max(1, Math.round(safeWidth * scale)),
    height: Math.max(1, Math.round(safeHeight * scale)),
  };
}

export async function optimizeBlueprintPhoto(file: File): Promise<File> {
  if (typeof createImageBitmap !== "function") return file;
  const bitmap = await decodePhoto(file);
  if (!bitmap) return file;
  try {
    const size = scaledPhotoSize(bitmap.width, bitmap.height);
    const shrunk = size.width < bitmap.width || size.height < bitmap.height;
    const alreadyEfficient =
      !shrunk && file.size < 1_500_000 && (file.type === "image/jpeg" || file.type === "image/webp");
    if (alreadyEfficient) return file;

    const encoded = await encodeScaled(bitmap, size.width, size.height);
    if (!encoded) return file;
    if (!shrunk && encoded.size >= file.size && (file.type === "image/jpeg" || file.type === "image/webp")) return file;

    const extension = encoded.type === "image/webp" ? "webp" : "jpg";
    const base = file.name.replace(/\.[^.]+$/, "") || "blueprint-photo";
    return new File([encoded], `${base}.${extension}`, { type: encoded.type || "image/jpeg", lastModified: Date.now() });
  } finally {
    bitmap.close();
  }
}

async function decodePhoto(file: File): Promise<ImageBitmap | null> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    try {
      return await createImageBitmap(file);
    } catch {
      return null;
    }
  }
}

async function encodeScaled(bitmap: ImageBitmap, width: number, height: number): Promise<Blob | null> {
  if (typeof OffscreenCanvas !== "undefined") {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d");
    if (!context) return null;
    paint(context, bitmap, width, height);
    return (await canvasBlob(canvas, "image/webp")) ?? (await canvasBlob(canvas, "image/jpeg"));
  }
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return null;
  paint(context, bitmap, width, height);
  return (await elementBlob(canvas, "image/webp")) ?? (await elementBlob(canvas, "image/jpeg"));
}

function paint(
  context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  bitmap: ImageBitmap,
  width: number,
  height: number,
) {
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
}

async function canvasBlob(canvas: OffscreenCanvas, type: string): Promise<Blob | null> {
  try {
    const blob = await canvas.convertToBlob({ type, quality: BLUEPRINT_PHOTO_QUALITY });
    if (!blob || blob.size === 0) return null;
    if (blob.type && blob.type !== type) return null;
    return blob;
  } catch {
    return null;
  }
}

function elementBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => {
        if (!blob || blob.size === 0) {
          resolve(null);
          return;
        }
        if (blob.type && blob.type !== type) {
          resolve(null);
          return;
        }
        resolve(blob);
      },
      type,
      BLUEPRINT_PHOTO_QUALITY,
    );
  });
}
