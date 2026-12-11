import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";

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
  if (name === "mobile") {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 2) failures.push(`mobile quote page overflowed by ${overflow}px`);
    await page.screenshot({ path: `${out}/${name}-quote.png`, fullPage: true });
  }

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
  await run("mobile", 390, 844);
  await run("desktop", 1280, 800);
} finally {
  await browser.close();
}

if (failures.length) {
  console.error(failures.join("\n\n"));
  process.exit(1);
}
console.log("browser verification passed");
