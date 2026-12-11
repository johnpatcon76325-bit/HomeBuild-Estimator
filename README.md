# JobLock+ Electro Takeoff

Mobile-first takeoff for residential new-build electrical techs working rough-in and trim-out in North Carolina. Open a sample plan or upload a PDF/image, adjust rooms, and get wire, devices, a waste buffer, and a text you can send to the supply house.

This is a field-ordering aid. It is not a stamped design. The inspector and the code cycle on the permit decide.

## Code basis

The calculator uses the **2020 North Carolina Electrical Code** (2020 NEC plus NC amendments), which is the cycle contractors are enforcing while the 2023 NEC / 2024 NC State Building Code is delayed (S.L. 2025-2). Notes in the app call out outdoor emergency disconnects (230.85), 250V GFCI, NM-B at the 60°C column, and the island-receptacle difference in the delayed 2023 text.

## Run

```bash
npm install
npm test
npm run dev
```

`npm run dev` and `npm run build` keep the Node server, including `POST /api/analyze-blueprint`. `GITHUB_PAGES=true npm run build` writes a static site to `out/` for GitHub Pages. That export has no API route; Analyze sheet shows the same no-key notice, and plans, pins, rooms, the code engine, waste, pricing, and SMS still run in the browser.

The Pages URL is [https://johnpatcon76325-bit.github.io/HomeBuild-Estimator/](https://johnpatcon76325-bit.github.io/HomeBuild-Estimator/). The first Actions run can fail until the repo’s Pages source is set to GitHub Actions (Settings → Pages). `GITHUB_TOKEN` cannot create that site by itself.

With Chrome installed, `node scripts/verify-browser.mjs` checks the running app at mobile (390×844) and desktop (1280×800): sample plans, waste percent, rough-in, trim-out, SMS text, tap-to-pin, the 0–100% markup slider, the 95% gross-margin cap, the blueprint camera button, and the no-key analyzer notice. Set `BASE_URL` if the server is not on port 3456.

## Blueprint reading

`POST /api/analyze-blueprint` with `{ "imageBase64", "mime" }` calls a vision model when `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` is set (`OPENAI_VISION_MODEL` / `ANTHROPIC_VISION_MODEL` optional). With no key the route returns `503` and `code: "NO_API_KEY"`. Tap-to-pin and the room builder keep working.

## Samples

Three schematic plans load with the app: a 1,850 sq ft Wake County ranch, a 2,650 sq ft two-story, and a 1,350 sq ft townhome. They are original diagrams, not construction documents.

## Pricing

The Quote tab prices the takeoff from a Dec 1, 2026 contractor benchmark: a City Electric Supply reference (set from published wholesale counters, not a CES account login), an NC distributor average for CED / Graybar / Rexel, or your own overrides. Overrides stay in `localStorage`. The margin slider runs from 0% to 100% as markup (percent added on top of material cost; 100% doubles the cost). Gross margin uses `cost / (1 − margin)` and stops at 95% so 100% cannot divide by zero. The supply-house text stays quantities only. Copy client quote sends the sale price without wholesale cost or margin.

On the Blueprint tab, Upload plan picks a PDF or image. Take Photo of Blueprint uses the phone’s rear camera (`capture="environment"`), then shrinks the shot to a 2400px WebP or JPEG before it is pinned and saved in IndexedDB.
