import puppeteer from "puppeteer-core";
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const base = process.env.BASE_URL || "http://127.0.0.1:3456";
const out = "/tmp/joblock-shots";
mkdirSync(out, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: "/usr/local/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const failures = [];

async function run(name, width, height) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console: ${msg.text()}`);
  });
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  await page.goto(base, { waitUntil: "networkidle0" });
  await page.waitForSelector('[data-testid="tab-rough"]', { timeout: 10000 });
  await page.screenshot({ path: `${out}/${name}-blueprint.png` });

  const waste = await page.$eval('[data-testid="waste-value"]', (node) => node.textContent);
  if (!waste?.includes("15%")) failures.push(`${name}: waste did not start at 15% (${waste})`);

  await page.click('[data-testid="tab-rough"]');
  await page.waitForSelector('[data-testid="wire-14-2-total"]');
  const before = await page.$eval('[data-testid="wire-14-2-total"]', (node) => node.textContent);
  await page.screenshot({ path: `${out}/${name}-rough.png` });

  await page.click('[data-testid="waste-inc"]');
  await page.waitForFunction(
    (previous) => document.querySelector('[data-testid="wire-14-2-total"]')?.textContent !== previous,
    {},
    before,
  );
  const after = await page.$eval('[data-testid="wire-14-2-total"]', (node) => node.textContent);
  if (before === after) failures.push(`${name}: waste change did not change 14/2 total`);

  await page.click('[data-testid="tab-trim"]');
  await page.waitForSelector('[data-testid="mat-tr15"]');
  const trimText = await page.$eval('[data-testid="mat-tr15"]', (node) => node.textContent || "");
  if (!trimText.includes("15A")) failures.push(`${name}: trim tab missing 15A receptacles`);
  await page.screenshot({ path: `${out}/${name}-trim.png` });

  await page.click('[data-testid="tab-sms"]');
  await page.waitForSelector('[data-testid="sms-body"]');
  const sms = await page.$eval('[data-testid="sms-body"]', (node) => node.textContent || "");
  if (!sms.includes("JOBLOCK+") || !sms.includes("ROUGH-IN WIRE") || !sms.includes("TRIM-OUT")) {
    failures.push(`${name}: SMS export missing sections`);
  }
  if (sms.includes("$") || /margin|wholesale|profit/i.test(sms)) {
    failures.push(`${name}: supply SMS leaked price or margin`);
  }
  await page.screenshot({ path: `${out}/${name}-sms.png` });

  await page.click('[data-testid="tab-quote"]');
  await page.waitForSelector('[data-testid="sale-price"]');
  const materialAtZero = await page.$eval('[data-testid="material-cost"]', (node) => node.textContent);
  const saleAtZero = await page.$eval('[data-testid="sale-price"]', (node) => node.textContent);
  if (saleAtZero !== materialAtZero) failures.push(`${name}: 0% markup sale ${saleAtZero} != material ${materialAtZero}`);
  await page.$eval('[data-testid="margin-slider"]', (el) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    setter?.call(el, "20");
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForFunction(() => document.querySelector('[data-testid="margin-readout"]')?.textContent?.includes("20"));
  await page.click('[data-testid="preset-32"]');
  await page.waitForFunction(() => document.querySelector('[data-testid="margin-readout"]')?.textContent?.trim() === "32%");
  const saleMarkup = await page.$eval('[data-testid="sale-price"]', (node) => node.textContent);
  if (saleMarkup === materialAtZero) failures.push(`${name}: 32% markup did not change the sale price`);
  await page.click('[data-testid="mode-gross"]');
  const saleGross = await page.$eval('[data-testid="sale-price"]', (node) => node.textContent);
  if (saleGross === saleMarkup) failures.push(`${name}: gross margin did not change the sale price`);
  await page.click('[data-testid="mode-markup"]');
  await page.click('[data-testid="book-nc-avg"]');
  await page.waitForFunction(
    (previous) => document.querySelector('[data-testid="material-cost"]')?.textContent !== previous,
    {},
    materialAtZero,
  );
  await page.click('[data-testid="book-ces"]');
  await page.click('[data-testid="preset-50"]');
  const client = await page.$eval('[data-testid="client-quote"]', (node) => node.textContent || "");
  if (!client.includes("Total:") || /margin|wholesale|profit/i.test(client)) {
    failures.push(`${name}: client quote leaked internals`);
  }
  if (client.includes(materialAtZero || "___none___")) {
    failures.push(`${name}: client quote included the wholesale material total`);
  }

  await page.click('[data-testid="preset-100"]');
  await page.waitForFunction(() => document.querySelector('[data-testid="margin-readout"]')?.textContent?.trim() === "100%");
  const slider = await page.$eval('[data-testid="margin-slider"]', (el) => ({ max: el.max, min: el.min, step: el.step }));
  if (slider.max !== "100" || slider.min !== "0" || Number(slider.step) !== 1) {
    failures.push(`${name}: markup slider range ${JSON.stringify(slider)}`);
  }
  const presets = await page.$$eval("[data-testid^='preset-']", (nodes) => nodes.map((node) => node.getAttribute("data-testid")));
  for (const id of ["preset-20", "preset-32", "preset-50", "preset-75", "preset-100"]) {
    if (!presets.includes(id)) failures.push(`${name}: missing ${id}`);
  }
  const sale100 = await page.$eval('[data-testid="sale-price"]', (node) => node.textContent || "");
  const material100 = await page.$eval('[data-testid="material-cost"]', (node) => node.textContent || "");
  const parsedSale = Number(sale100.replace(/[^0-9.]/g, ""));
  const parsedMaterial = Number(material100.replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(parsedSale) || /infinity|nan/i.test(sale100) || Math.abs(parsedSale - parsedMaterial * 2) > 0.02) {
    failures.push(`${name}: 100% markup should double material (${material100} -> ${sale100})`);
  }
  if (name === "mobile") {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 2) failures.push(`mobile quote page overflowed by ${overflow}px`);
    await page.screenshot({ path: `${out}/${name}-quote.png`, fullPage: true });
  }

  await page.click('[data-testid="mode-gross"]');
  await page.waitForFunction(() => document.querySelector('[data-testid="margin-readout"]')?.textContent?.trim() === "95%");
  const grossMax = await page.$eval('[data-testid="margin-slider"]', (el) => el.max);
  if (grossMax !== "95") failures.push(`${name}: gross margin slider max is ${grossMax}`);
  const grossNote = await page.$eval('[data-testid="margin-note"]', (node) => node.textContent || "");
  if (!/95%/.test(grossNote)) failures.push(`${name}: gross margin note missing the 95% cap (${grossNote})`);
  const saleGrossCap = await page.$eval('[data-testid="sale-price"]', (node) => node.textContent || "");
  if (/infinity|nan/i.test(saleGrossCap)) failures.push(`${name}: gross margin cap produced ${saleGrossCap}`);
  await page.click('[data-testid="mode-markup"]');
  await page.waitForFunction(() => document.querySelector('[data-testid="margin-readout"]')?.textContent?.trim() === "95%");

  await page.click('[data-testid="tab-blueprint"]');
  await page.click('[data-testid="sample-two-story"]');
  await page.waitForFunction(() => {
    const select = document.querySelector("#job-select");
    return select && select.value === "two-story";
  });
  await page.click('[data-testid="symbol-tr15"]');
  const beforePins = await page.$eval('[data-testid="count-tr15"]', (node) => node.textContent);
  const frame = await page.$(".sheet-scroll");
  await frame.evaluate((element) => element.scrollIntoView({ block: "center" }));
  const box = await frame.boundingBox();
  if (!box) failures.push(`${name}: plan sheet has no box`);
  else {
    await page.mouse.click(box.x + box.width * 0.42, box.y + box.height * 0.45);
    await page.waitForFunction(
      (previous) => document.querySelector('[data-testid="count-tr15"]')?.textContent !== previous,
      { timeout: 5000 },
      beforePins,
    );
  }

  await page.click('[data-testid="analyze-plan"]');
  await page.waitForSelector('[data-testid="ai-notice"]');
  const notice = await page.$eval('[data-testid="ai-notice"]', (node) => node.textContent || "");
  if (!/OPENAI_API_KEY|ANTHROPIC_API_KEY|Tap-to-Pin|key/i.test(notice)) {
    failures.push(`${name}: analyze notice was not the missing-key message (${notice})`);
  }

  if (name === "mobile") {
    await page.click('[data-testid="sample-wake-ranch"]');
    await page.click('[data-testid="open-sample-pdf"]');
    await page.waitForFunction(() => {
      const canvas = document.querySelector('[data-testid="plan-sheet"] canvas');
      return canvas && canvas.width > 100;
    }, { timeout: 10000 }).catch((error) => failures.push(`mobile: PDF did not render (${error.message})`));
    await page.screenshot({ path: `${out}/${name}-pdf.png` });
  }

  const api = await page.evaluate(async () => {
    const response = await fetch("/api/analyze-blueprint", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageBase64: "aaaa", mime: "image/jpeg" }),
    });
    return { status: response.status, body: await response.json() };
  });
  if (api.status !== 503 || api.body.code !== "NO_API_KEY") {
    failures.push(`${name}: API expected 503 NO_API_KEY, got ${api.status} ${api.body.code}`);
  }

  const camera = await page.$eval('[data-testid="snap-blueprint"]', (el) => ({
    type: el.getAttribute("type"),
    accept: el.getAttribute("accept"),
    capture: el.getAttribute("capture"),
    label: el.closest("label")?.textContent || "",
  }));
  if (camera.type !== "file" || camera.accept !== "image/*" || camera.capture !== "environment") {
    failures.push(`${name}: camera input ${JSON.stringify(camera)}`);
  }
  if (!/Take Photo of Blueprint/i.test(camera.label)) {
    failures.push(`${name}: camera button label was ${camera.label}`);
  }
  const cameraBox = await page.$eval('[data-testid="snap-blueprint"]', (el) => {
    const label = el.closest("label");
    const rect = label?.getBoundingClientRect();
    return rect ? { width: rect.width, height: rect.height } : null;
  });
  if (!cameraBox || cameraBox.height < 48 || cameraBox.width < 120) {
    failures.push(`${name}: camera button is not thumb-sized ${JSON.stringify(cameraBox)}`);
  }

  if (name === "mobile") {
    await page.screenshot({ path: `${out}/${name}-camera-button.png` });
    const input = await page.$('[data-testid="snap-blueprint"]');
    await input.uploadFile("/tmp/joblock-shots/blueprint-photo.png");
    await input.evaluate((el) => el.dispatchEvent(new Event("change", { bubbles: true })));
    await page.waitForFunction(() => {
      const img = document.querySelector('[data-testid="plan-sheet"] img');
      const note = document.querySelector('[data-testid="ai-notice"]')?.textContent || "";
      return Boolean(img && img.complete && img.src.startsWith("blob:") && img.naturalWidth === 2400 && img.naturalHeight === 1662 && /Photo is on the sheet/.test(note));
    }, { timeout: 20000 }).catch((error) => failures.push(`mobile: snapped blueprint did not open (${error.message})`));
    const stage = await page.$("#blueprint-stage");
    await stage?.evaluate((element) => element.scrollIntoView({ block: "center" }));
    await page.screenshot({ path: `${out}/${name}-snapped-blueprint.png` });
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (mobileOverflow > 2) failures.push(`mobile blueprint page overflowed by ${mobileOverflow}px`);
  }

  const realErrors = errors.filter((line) => {
    if (/favicon|Download the React DevTools/i.test(line)) return false;
    // The analyzer answers 503 when no vision key is set. Chrome logs that fetch.
    if (/status of 503/.test(line)) return false;
    return true;
  });
  if (realErrors.length) failures.push(`${name} console:\n${realErrors.join("\n")}`);
  await page.close();
}

try {
  writeSolidPng("/tmp/joblock-shots/blueprint-photo.png", 2600, 1800);
  await run("mobile", 390, 844);
  await run("desktop", 1280, 800);
} finally {
  await browser.close();
}

function writeSolidPng(filePath, width, height) {
  const row = Buffer.alloc(1 + width * 3);
  for (let x = 0; x < width; x += 1) {
    row[1 + x * 3] = 215;
    row[1 + x * 3 + 1] = 209;
    row[1 + x * 3 + 2] = 196;
  }
  const raw = Buffer.alloc(row.length * height);
  for (let y = 0; y < height; y += 1) row.copy(raw, y * row.length);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
  writeFileSync(filePath, png);
}

function pngChunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(pngCrc(body), 0);
  return Buffer.concat([length, body, crc]);
}

function pngCrc(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return ~c >>> 0;
}

if (failures.length) {
  console.error(failures.join("\n\n"));
  process.exit(1);
}
console.log("browser verification passed");
