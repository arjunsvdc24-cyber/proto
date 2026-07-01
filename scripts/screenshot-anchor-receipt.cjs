// scripts/screenshot-anchor-receipt.cjs
// Opens .hardhat-anchor-receipt.html and screenshots it.
// Output: docs/screenshots/t2-anchor-receipt.png

const { chromium } = require("@playwright/test");
const path = require("node:path");
const fs = require("node:fs");

const SRC = path.resolve(".hardhat-anchor-receipt.html");
const OUT_DIR = path.resolve("docs/screenshots");
const OUT = path.join(OUT_DIR, "t2-anchor-receipt.png");

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  if (!fs.existsSync(SRC)) {
    console.error("Missing", SRC, "— run scripts/render-anchor-receipt.cjs first.");
    process.exit(1);
  }
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 1600 } });
  await page.goto("file:///" + SRC.replace(/\\/g, "/"));
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: OUT, fullPage: true });
  console.log("Wrote", OUT);
  await browser.close();
})();
