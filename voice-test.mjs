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
  await page.goto(base + "text/");
  await page.click(".dictateButton");
  await state("Dictating");
  assert.equal(await page.textContent("#voice #voicePanel b"), "Dictating");
  await say("Hello world");
  await say("Open calculator");
  await say("new line");
  await say("More text");
  await say("Stop dictation");
  assert.equal(
    await page.inputValue("#input"),
    "Hello world Open calculator\nMore text",
  );
  assert.ok((await page.textContent("#out")).includes("6 words"));
  assert.equal(await page.evaluate(() => window.latest), null);
  await page.goto(base + "notes/");
  await page.click("#voice");
  await page.getByText("Enable hands-free", { exact: true }).click();
  await say("Hey Jarvis, start dictation");
  await state("Dictating");
  await say("Buy milk");
  await say("Hey Jarvis stop dictation");
  assert.equal(await page.inputValue("#entry"), "Buy milk");
  await state("Listening for commands");
  await say("Mic off");
  await page.goto(base);
  assert.equal(await page.evaluate(() => window.starts), 0);
  await page.click("#voiceSettings");
  assert.equal(await page.inputValue("#speechEngine"), "browser");
  await page.selectOption("#englishVariant", "en-IN");
  await page.click("#testSpeech");
  await page.evaluate(() => window.latest.onerror({ error: "no-speech" }));
  await page.waitForSelector('#speechPreview:has-text("No speech")');
  await page.click("#testSpeech");
  await say("open calculator");
  await page.waitForSelector('#speechPreview:has-text("open calculator")');
  assert.equal(page.url(), base);
  assert.equal(await page.evaluate(() => window.latest), null);
  await page.selectOption("#speechEngine", "local");
  assert.equal(await page.isVisible("#englishVariant"), false);
  await page.selectOption("#speechEngine", "browser");
  await page.getByText("Save voice settings", { exact: true }).click();
  await page.click("#voice");
  await page.getByText("Enable hands-free", { exact: true }).click();
  await state("Standby");
  assert.equal(await page.textContent("#voice #voicePanel b"), "Standby");
  await say("open calculator");
  assert.equal(page.url(), base);
  await say("Hi Jarvis");
  await state("Listening for commands");
  await say("add 2 and 3");
  await page.waitForSelector('output:text-is("5")');
  await state("Listening for commands");
  assert.equal(await page.evaluate(() => window.latest.lang), "en-IN");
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
  await say("Open all tools");
  await page.waitForSelector("#search");
  await say("Search for PDF");
  assert.equal(await page.inputValue("#search"), "PDF");
  assert.ok((await page.locator("article:visible").count()) > 0);
  await say("Clear search");
  assert.equal(await page.inputValue("#search"), "");
  await say("Search for word counter");
  await say("Open the first result");
  await page.waitForSelector("#input");
  await say("Type Hello world");
  assert.equal(await page.inputValue("#input"), "Hello world");
  await say("Uppercase");
  await page.waitForFunction(
    () => document.querySelector("#input").value === "HELLO WORLD",
  );
  await say("Add this tool to my favorites");
  await say("Open my favorites");
  await page.waitForSelector("#search");
  await say("Search for geometry calculator");
  await say("Open result one");
  await page.waitForSelector("#a0");
  await say("Set radius to ten");
  assert.equal(await page.inputValue("#a0"), "10");
  await say("Show numbers");
  assert.ok((await page.locator(".voice-number").count()) > 0);
  const fieldNo = await page.evaluate(
    () =>
      [...document.querySelectorAll("a,button,summary,input,select,textarea")]
        .filter(
          (e) =>
            e.getClientRects().length &&
            !e.disabled &&
            !e.closest("[hidden],#voicePanel,.ad") &&
            !["file", "password"].includes(e.type) &&
            !e.readOnly &&
            e.getBoundingClientRect().width > 0,
        )
        .indexOf(document.querySelector("#a0")) + 1,
  );
  await say("Set " + fieldNo + " to 23");
  assert.equal(await page.inputValue("#a0"), "23");
  await say("Hide numbers");
  await say("Hey Jarvis, go to sleep");
  await state("Standby");
  await page.evaluate(() => window.latest.onerror({ error: "network" }));
  await state("Standby");
  await say("Hey Jarvis, search for image studio");
  await page.waitForSelector("#search");
  assert.equal(await page.inputValue("#search"), "image studio");
  await say("open image studio");
  await page.waitForSelector("#format");
  assert.equal(await page.textContent("nav #example"), "“Compress to 200 KB”");
  await page.keyboard.press("Escape");
  assert.equal(await page.isVisible(".jarvisBubble"), true);
  await page.click("#voice");
  await page.getByText("Commands", { exact: true }).click();
  await page.waitForSelector(
    "dialog[open]:has-text('Control Jarvis by voice')",
  );
  await page.fill(".commandGuide input", "dictation");
  assert.equal(await page.locator(".commandGroups li:visible").count(), 2);
  await page.screenshot({ path: "release/help-filter.png" });
  await page.fill(".commandGuide input", "");
  await page.waitForTimeout(250);
  await page.screenshot({ path: "release/help-default.png" });
  await page.click("#close");
  await say("set width to 800");
  assert.equal(await page.inputValue("#w"), "800");
  await say("choose PNG");
  assert.equal(await page.inputValue("#format"), "png");
  await page.click("#voice");
  await page.getByText("Mic off", { exact: true }).click();
  await page.reload();
  await page.waitForSelector("#modes.studioTabs button");
  assert.equal(await page.evaluate(() => window.starts), 0);
  await page.click("#voiceSettings");
  await page.selectOption("#speechEngine", "browser");
  await page.getByText("Speak once", { exact: true }).click();
  await say("open calculator");
  await page.waitForSelector("#expression");
  assert.equal(await page.evaluate(() => window.starts), 0);
  await page.click("#voiceSettings");
  await page.selectOption("#speechEngine", "browser");
  await page.getByText("Save voice settings", { exact: true }).click();
  await page.click("#voice");
  await page.getByText("Enable hands-free", { exact: true }).click();
  // Jump the page clock through both the longer inactivity period and a silent tab.
  await page.clock.install();
  await page.reload();
  await state("Standby");
  await say("Hey Jarvis, set standby timeout to 15 minutes");
  await state("Listening for commands");
  await page.clock.fastForward(901000);
  await state("Standby");
  assert.match(await page.evaluate(() => window.spoken), /Hey Jarvis/);
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => {
      let rec = window.latest;
      window.latest = null;
      rec.onend();
    });
    await page.clock.fastForward(8500);
    await state("Standby");
  }
  const before = await page.evaluate(() => window.starts);
  await page.clock.fastForward(910000);
  await page.clock.fastForward(8500);
  await state("Standby");
  assert.ok((await page.evaluate(() => window.starts)) > before);
  await say("Hey Jarvis, add 2 and 7");
  await page.waitForSelector('output:text-is("9")');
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
