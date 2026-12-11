import { NextResponse } from "next/server";
import { noKeyMessage, parseModelJson, resolveVisionProvider, VISION_PROMPT, type VisionProvider } from "@/lib/vision";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export async function POST(request: Request) {
  const provider = resolveVisionProvider(process.env);
  if (!provider) {
    return NextResponse.json({ ok: false, code: "NO_API_KEY", message: noKeyMessage() }, { status: 503 });
  }

  let body: { imageBase64?: string; mime?: string };
  try {
    body = (await request.json()) as { imageBase64?: string; mime?: string };
  } catch {
    return NextResponse.json(
      { ok: false, code: "BAD_REQUEST", message: "Send JSON with an imageBase64 field. You can keep using Tap-to-Pin or the Rooms tab." },
      { status: 400 },
    );
  }

  const image = body.imageBase64?.replace(/^data:[^;]+;base64,/, "").trim() ?? "";
  const mime = ALLOWED_MIME.has(body.mime ?? "") ? (body.mime as string) : "image/jpeg";
  if (image.length < 100) {
    return NextResponse.json(
      { ok: false, code: "BAD_REQUEST", message: "The plan image was empty. Render a page, then try again — or pin the plan by hand." },
      { status: 400 },
    );
  }
  if (image.length > 6_000_000) {
    return NextResponse.json(
      { ok: false, code: "TOO_LARGE", message: "That sheet is too large to send. Zoom to one floor and try again, or build the rooms by hand." },
      { status: 413 },
    );
  }

  try {
    const text = provider.name === "openai" ? await callOpenAI(provider, image, mime) : await callAnthropic(provider, image, mime);
    const plan = parseModelJson(text);
    return NextResponse.json({ ok: true, plan });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The vision request failed.";
    return NextResponse.json(
      {
        ok: false,
        code: "VISION_FAILED",
        message: `${message} Tap-to-Pin and the Room Builder are still available.`,
      },
      { status: 502 },
    );
  }
}

async function callOpenAI(provider: VisionProvider, image: string, mime: string): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(30000),
    headers: {
      Authorization: `Bearer ${provider.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: provider.model,
      temperature: 0,
      max_tokens: 4000,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: VISION_PROMPT },
            { type: "image_url", image_url: { url: `data:${mime};base64,${image}` } },
          ],
        },
      ],
    }),
  });
  const payload = (await response.json()) as {
    error?: { message?: string };
    choices?: { message?: { content?: string } }[];
  };
  if (!response.ok) {
    throw new Error(payload.error?.message || `OpenAI returned ${response.status}.`);
  }
  const text = payload.choices?.[0]?.message?.content;
  if (!text) throw new Error("OpenAI returned an empty reading.");
  return text;
}

async function callAnthropic(provider: VisionProvider, image: string, mime: string): Promise<string> {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    signal: AbortSignal.timeout(30000),
    headers: {
      "x-api-key": provider.apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: provider.model,
      max_tokens: 4000,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mime, data: image } },
            { type: "text", text: VISION_PROMPT },
          ],
        },
      ],
    }),
  });
  const payload = (await response.json()) as {
    error?: { message?: string };
    content?: { type: string; text?: string }[];
  };
  if (!response.ok) {
    throw new Error(payload.error?.message || `Anthropic returned ${response.status}.`);
  }
  const text = payload.content?.find((block) => block.type === "text")?.text;
  if (!text) throw new Error("Anthropic returned an empty reading.");
  return text;
}
