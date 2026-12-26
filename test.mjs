import { chromium } from "playwright";
import { preview } from "vite";
import { list } from "./catalog.js";
import { disabled } from "./settings.js";
import assert from "node:assert/strict";
import fs from "node:fs";
let server = await preview({ preview: { port: 4190, host: "127.0.0.1" } });
let browser = await chromium.launch({ channel: "chrome", headless: true }),
  page = await browser.newPage({ viewport: { width: 1440, height: 970 } });
let errors = [];
page.on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(0, 150));
});
page.on("pageerror", (e) => errors.push([page.url(), e.message]));
page.on("response", (r) => {
  if (r.status() >= 400) errors.push([r.url(), r.status()]);
});
let go = async (id = "") => {
  await page.goto(server.resolvedUrls.local[0] + (id ? id + "/" : ""));
  if (id) await page.waitForSelector("#panel > *", { timeout: 4500 });
};
let check = async () => {
  if (
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 1,
    )
  )
    errors.push([page.url(), "overflow"]);
};
try {
  await go();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "desktop.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "mobile.png" });
  if (process.argv.includes("--shots")) process.exit(0);
  for (let t of list.filter((x) => !disabled.includes(x.id))) {
    try {
      await go(t.id);
      await check();
    } catch (e) {
      errors.push([t.id, e.message.slice(0, 90)]);
    }
  }
  page.setDefaultTimeout(6000);
  await go();
  for (let [q, path] of [
    ["compress pdf", "pdf/?mode=13"],
    ["compress image", "image/?mode=1"],
    ["word counter", "text/"],
    ["mp4 to mp3", "video/?mode=11"],
    ["attendance calculator", "academic/"],
  ]) {
    await page.fill("#search", q);
    let href = await page
      .locator("article:visible a")
      .first()
      .getAttribute("href");
    assert.equal(href, "./" + path);
  }
  await page.fill("#search", "add 2 and 3");
  await page.press("#search", "Enter");
  await page.waitForTimeout(1800);
  console.log(
    "calc",
    await page.inputValue("#expression"),
    await page.textContent("output"),
    await page.textContent("#error"),
  );
  if ((await page.textContent("output")) !== "5") errors.push("math failed");
  await go("text");
  await page.fill("#input", "Hello Jarvis");
  await page.click(".primary");
  assert.equal(await page.inputValue("#input"), "HELLO JARVIS");
  await go("geometry");
  await page.fill("#a0", "3");
  assert.match(await page.textContent("output"), /28.274/);
  await go("units");
  await page.fill("#amount", "1000");
  assert.equal(await page.textContent("output"), "1 km");
  await go("image");
  await page.setInputFiles("#files", "mobile.png");
  await page.click(".primary");
  await page.waitForSelector("#downloads a");
  await go("pdf");
  await page.selectOption("#mode", "Images to PDF");
  await page.setInputFiles("#files", "mobile.png");
  await page.click(".primary");
  await page.waitForSelector("#downloads a");
  let data = await page.evaluate(async () =>
    Array.from(
      new Uint8Array(
        await (
          await fetch(document.querySelector("#downloads a").href)
        ).arrayBuffer(),
      ),
    ),
  );
  await page.selectOption("#mode", "PDF to PNG");
  await page.setInputFiles("#files", {
    name: "demo.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(data),
  });
  await page.click(".primary");
  await page.waitForSelector("#downloads a");
  await go("annotate");
  await page.setInputFiles("#files", {
    name: "demo.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(data),
  });
  await page.waitForSelector("canvas:nth-of-type(2)");
  await page.click(".primary");
  await page.waitForSelector("#downloads a");
  await go("science");
  assert.match(await page.textContent("output"), /18.01/);
  await go("qr");
  await page.click(".primary");
  await page.waitForSelector("#downloads a");
  await go("audio");
  let wav = Buffer.alloc(16044);
  wav.write("RIFF");
  wav.writeUInt32LE(16036, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(16000, 40);
  await page.setInputFiles("#files", {
    name: "sound.wav",
    mimeType: "audio/wav",
    buffer: wav,
  });
  await page.click(".primary");
  await page.waitForSelector("#downloads a", { timeout: 18000 });
} catch (e) {
  console.log(
    "Failed",
    page.url(),
    e.message.slice(0, 240),
    await page.locator("#error").allTextContents(),
  );
  process.exitCode = 1;
} finally {
  console.log("Errors", errors);
  if (errors.length) process.exitCode = 1;
  await browser.close();
  server.httpServer.close();
}
