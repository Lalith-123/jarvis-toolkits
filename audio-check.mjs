// Windows test fixture generation is separate. Microphone access is stubbed, recognition is real.
import { chromium } from "playwright";
import { preview } from "vite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
let server = process.argv.includes("--live")
  ? null
  : await preview({ preview: { port: 4196, host: "127.0.0.1" } });
let base = server
  ? server.resolvedUrls.local[0]
  : "https://lalith-123.github.io/jarvis-toolkits/";
let browser = await chromium.launch({ channel: "chrome" }),
  page = await browser.newPage();
let errors = [];
page.on("pageerror", (e) => {
  console.log(e.message);
  errors.push(e.message);
});
page.on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(0, 200));
});
page.setDefaultTimeout(12000);
await page.addInitScript(() => {
  navigator.mediaDevices.getUserMedia = async () => {
    const ctx = new AudioContext(),
      dest = ctx.createMediaStreamDestination();
    window.playVoice = async (b64) => {
      await ctx.resume();
      let src = ctx.createBufferSource();
      src.buffer = await ctx.decodeAudioData(
        Uint8Array.from(atob(b64), (x) => x.charCodeAt(0)).buffer,
      );
      src.connect(dest);
      src.start();
    };
    return dest.stream;
  };
});
const ready = () =>
  page.waitForFunction(
    () =>
      document
        .querySelector("#voicePanel span")
        ?.textContent.match(/Standby|Listening for commands/),
    null,
    { timeout: 135000 },
  );
async function say(id) {
  await ready();
  console.log("Audio", id, page.url());
  await page.evaluate(
    (s) => window.playVoice(s),
    readFileSync("release/" + id + ".wav").toString("base64"),
  );
}
async function status(text) {
  await page.waitForFunction(
    (x) => document.querySelector("#voicePanel span")?.textContent.includes(x),
    text,
  );
}
try {
  await page.goto(base);
  await page.click("#voiceSettings");
  await page.selectOption("#speechEngine", "local");
  await page.getByText("Save voice settings", { exact: true }).click();
  await page.click("#voice");
  await page.click("#message .primary");
  await say("wake");
  await status("Listening for commands");
  await say("save");
  await page.waitForSelector('[data-id="calculator"] .star.saved');
  await say("favorites");
  await page.waitForFunction(() => location.hash === "#favorites");
  assert.equal(await page.locator("article:visible").count(), 1);
  await say("sleep");
  await status("Standby");
  await say("all");
  await page.waitForFunction(() => location.hash === "");
  await say("timer");
  await page.waitForURL("**/clock/**");
  await ready();
  await say("start");
  await page.getByText("Running", { exact: true }).waitFor();
  await say("pause");
  await page.getByText("Paused", { exact: true }).waitFor();
  let val = await page.textContent(".big");
  await page.waitForTimeout(1100);
  assert.equal(await page.textContent(".big"), val);
  await say("resume");
  await page.getByText("Running", { exact: true }).waitFor();
  await say("reset");
  await page.getByText("Ready", { exact: true }).waitFor();
  assert.equal(await page.textContent(".big"), "00:05:00");
  assert.deepEqual(errors, []);
  console.log("Real Vosk audio test passed");
} catch (e) {
  console.log(
    "Last status",
    await page.locator("#voicePanel,#toast,#panel p").allTextContents(),
  );
  throw e;
} finally {
  await browser.close();
  server?.httpServer.close();
}
