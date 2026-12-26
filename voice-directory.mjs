import { list } from "./catalog.js";
import { disabled } from "./settings.js";
import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = process.argv.includes("--live")
  ? null
  : await preview({ preview: { port: 4199, host: "127.0.0.1" } });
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
      getVoices() {
        return [];
      },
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
  await page.click("#voiceSettings");
  await page.selectOption("#speechEngine", "browser");
  await page.getByText("Save voice settings", { exact: true }).click();
  await page.click("#voice");
  await page.click("#message .primary");
  let checked = 0,
    total = 0;
  for (const t of list.filter((x) => !disabled.includes(x.id))) {
    await say("Hey Jarvis open " + t.name.replaceAll("&", "and"));
    await page.waitForURL((u) => u.pathname.endsWith("/" + t.id + "/"), {
      timeout: 5000,
    });
    await page.waitForSelector("#panel>*");
    await say("Hey Jarvis show numbers");
    const coverage = await page.evaluate(() => {
      const elements = [
        ...document.querySelectorAll("a,button,summary,input,select,textarea"),
      ].filter(
        (e) =>
          e.getClientRects().length &&
          !e.disabled &&
          !e.closest("[hidden],#voicePanel,.ad") &&
          !["file", "password"].includes(e.type) &&
          !e.readOnly &&
          e.getBoundingClientRect().width > 0,
      );
      return [
        elements.length,
        document.querySelectorAll(".voice-number").length,
      ];
    });
    assert.equal(coverage[0], coverage[1], t.name);
    total += coverage[1];
    checked++;
    await say("hide numbers");
    await say("mark this tool as a favorite");
    await page.waitForSelector(".intro .star.saved", { timeout: 1200 });
    await say("remove this tool from favorites");
    await page.waitForSelector(".intro .star:not(.saved)", { timeout: 1200 });
  }
  console.log(
    checked,
    "workspaces opened, starred and unstarred by voice.",
    total,
    "numbered UI targets across default views",
  );
  assert.deepEqual(errors, []);
} catch (e) {
  console.log(page.url(), await page.locator("#toast").textContent(), errors);
  throw e;
} finally {
  await browser.close();
  server?.httpServer.close();
}
