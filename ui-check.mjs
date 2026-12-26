import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = process.argv.includes("--live")
  ? null
  : await preview({ preview: { port: 4192, host: "127.0.0.1" } });
const base = server
  ? server.resolvedUrls.local[0]
  : "https://lalith-123.github.io/jarvis-toolkits/";
const browser = await chromium.launch({ channel: "chrome" });
let errors = [];
try {
  for (const width of [1440, 390, 320, 860]) {
    const page = await browser.newPage({
      viewport: { width, height: width > 900 ? 980 : 834 },
    });
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(5500);
    await page.goto(base);
    await page.evaluate(() => document.fonts.ready);
    const top = async () => {
      await page.waitForTimeout(200);
      assert.equal(await page.evaluate(() => scrollY), 0);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    };
    await top();
    assert.equal(await page.locator(".badge,kbd").count(), 0);
    for (let [sel, title] of [
      ["#talk", "Search by voice"],
      ["#voice", "Voice Assistant"],
    ]) {
      await page.hover(sel);
      await page.locator("#controlHint").waitFor();
      assert.equal(await page.textContent("#controlHint"), title);
      assert.ok(
        await page
          .locator("#controlHint")
          .evaluate((t) => t.getBoundingClientRect().right <= innerWidth),
      );
    }
    if (!process.argv.includes("--live"))
      await page.screenshot({ path: "release/home" + width + ".png" });
    await page.click("#voice");
    assert.equal(await page.locator("dialog select").count(), 1);
    await page.selectOption("#quietTime", "60000");
    assert.equal(
      await page
        .locator(
          "dialog #speechEngine,dialog #englishVariant,dialog #testSpeech",
        )
        .count(),
      0,
    );
    if (!process.argv.includes("--live"))
      await page.screenshot({ path: "release/modal" + width + ".png" });
    await page.click("#close");
    for (let i of [1, 2, 0]) {
      await page.locator(".navlink").nth(i).click();
      await top();
    }
    await page.click("#theme");
    await page.hover("article .star");
    await page.locator("#controlHint").waitFor();
    if (!process.argv.includes("--live") && width === 1440)
      await page.screenshot({ path: "release/dark.png" });
    await page.click("article[data-id=clock] a");
    await page.locator("#panel button").first().waitFor();
    await top();
    await page.locator(".navlink").nth(1).click();
    await page.waitForURL("**/#favorites");
    await top();
    await page.locator(".navlink").nth(0).click();
    await page.click("#voiceSettings");
    await page.locator("#speechEngine").waitFor();
    await page.close();
    console.log("Passed", width);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server?.httpServer.close();
}
