import { chromium } from "playwright";
import { site } from "./settings.js";
import assert from "node:assert/strict";
let browser = await chromium.launch({ channel: "chrome", headless: true }),
  page = await browser.newPage({ viewport: { width: 390, height: 844 } });
let errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("response", (r) => {
  if (r.status() >= 400) errors.push([r.url(), r.status()]);
});
try {
  page.setDefaultTimeout(14000);
  let response = await page.goto(site);
  console.log("Live status", response.status());
  assert.equal(response.status(), 200);
  console.log("Tools", await page.locator("article").count());
  await page.fill("#search", "word counter");
  await page.locator("article:visible a").first().click();
  await page.fill("#input", "Hello from Jarvis");
  assert.match(await page.textContent("#out"), /3 words/);
  await page.goto(site);
  await page.fill("#search", "add 2 and 3");
  await page.press("#search", "Enter");
  await page.waitForSelector('output:text-is("5")');
  await page.goto(site + "random/");
  await page.click("#example");
  await page.waitForFunction(() =>
    document.querySelector(".big")?.textContent?.includes("·"),
  );
  await page.goto(site + "units/");
  await page.click("#example");
  await page.waitForSelector('output:has-text("6.213")');
  console.log("Live word count, math, random dice and conversion passed");
  console.log(
    "Live sitemap",
    (await page.request.get(site + "sitemap.xml")).status(),
  );
  console.log("Browser errors", errors);
  assert.equal(errors.length, 0);
} finally {
  await browser.close();
}
