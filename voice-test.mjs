import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = process.argv.includes("--live")
  ? null
  : await preview({ preview: { port: 4194, host: "127.0.0.1" } });
const base = server
  ? server.resolvedUrls.local[0]
  : "https://lalith-123.github.io/jarvis-toolkits/";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
let errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(10000);
await page.addInitScript(() => {
  window.starts = 0;
  window.SpeechRecognition = class {
    start() {
      window.latest = this;
      window.starts++;
      this.onstart();
    }
    abort() {
      if (window.latest === this) window.latest = null;
    }
  };
  window.say = (text) => {
    const r = [{ transcript: text }];
    r.isFinal = true;
    const results = (window.latest.results ??= []);
    results.push(r);
    window.latest.onresult({ resultIndex: results.length - 1, results });
  };
  Object.defineProperty(window, "speechSynthesis", {
    value: {
      speak(u) {
        window.spoken = u.text;
        setTimeout(() => u.onend?.(), 120);
      },
      cancel() {},
      speaking: false,
      pending: false,
    },
  });
});
const say = async (t) => {
  await page.waitForFunction(() => window.latest);
  await page.evaluate((t) => window.say(t), t);
};
const state = async (s) =>
  page.waitForFunction(
    (s) => document.querySelector("#voicePanel span")?.textContent.includes(s),
    s,
  );
try {
  await page.goto(base);
  assert.equal(await page.evaluate(() => window.starts), 0);
  await page.click("#voice");
  await page.getByText("Enable hands-free", { exact: true }).click();
  await state("Standby");
  await say("open calculator");
  assert.equal(page.url(), base);
  await say("Hi Jarvis");
  await state("Listening for commands");
  await say("add 2 and 3");
  await page.waitForSelector('output:text-is("5")');
  await state("Listening for commands");
  await say("add 6 and 7");
  await page.waitForSelector('output:text-is("13")');
  await say("go to sleep");
  await state("Standby");
  assert.match(await page.evaluate(() => window.spoken), /Hey Jarvis/);
  await say("add 7 and 9");
  assert.equal(await page.textContent("output"), "13");
  await page.evaluate(() => {
    window.latest.onend();
    window.latest = null;
  });
  await say("Hello Jarvis, add 7 and 9");
  await page.waitForSelector('output:text-is("16")');
  await page.waitForFunction(
    () => window.spoken?.includes("Hey Jarvis"),
    null,
    { timeout: 22000 },
  );
  await state("Standby");
  await say("Hey Jarvis, roll 3 dice");
  await page.waitForFunction(() =>
    document.querySelector(".big")?.textContent.includes("·"),
  );
  await page.click("#voicePanel button");
  await page.reload();
  await page.waitForSelector("#panel button");
  assert.equal(await page.evaluate(() => window.starts), 0);
  await page.click("#voice");
  await page.getByText("Speak once", { exact: true }).click();
  await say("open calculator");
  await page.waitForSelector("#expression");
  assert.equal(await page.evaluate(() => window.starts), 0);
  await page.click("#voice");
  await page.getByText("Enable hands-free", { exact: true }).click();
  await page.evaluate(() => window.latest.onerror({ error: "not-allowed" }));
  assert.equal(await page.isVisible("#voicePanel"), false);
  assert.deepEqual(errors, []);
  console.log(
    "Passed simulated voice lifecycle, navigation, sleep, timeout, recovery, one-shot and denial:",
    base,
  );
} finally {
  await browser.close();
  server?.httpServer.close();
}
