import { existsSync, readFileSync } from "node:fs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import Zip from "jszip";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1280, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.setDefaultTimeout(5500);
    page.on("pageerror", (e) => console.log("pageerror", e.message));
    const l = (s) => page.locator(s),
      click = (name) =>
        page.getByRole("button", { name, exact: true }).first().click();
    const ready = async () => {
      await page.waitForFunction(
        () => !document.querySelector(".imWorkspace").inert,
      );
    };
    const shot = async (name) => {
      await page.waitForTimeout(300);
      await l("#work").screenshot({ path: "release/" + name + width + ".png" });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    };
    await page.goto("http://127.0.0.1:4173/image/");
    await l("#files").waitFor({ state: "attached" });
    await shot("studio");
    const files = await page.evaluate(() =>
      [0, 1].map((i) => {
        let c = document.createElement("canvas");
        c.width = i ? 400 : 600;
        c.height = i ? 300 : 400;
        const ctx = c.getContext("2d");
        ctx.fillStyle = i ? "#008090" : "#7751e5";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.fillStyle = "orange";
        ctx.fillRect(60, 40, 300, 200);
        return c.toDataURL().split(",")[1];
      }),
    );
    await page.setInputFiles(
      "#files",
      files.map((s, i) => ({
        name: "photo" + i + ".png",
        mimeType: "image/png",
        buffer: Buffer.from(s, "base64"),
      })),
    );
    await ready();
    assert.equal(await l(".imStrip button").count(), 2);
    assert.equal(await page.inputValue("#quality"), "100");
    const row = await l(".convertActions").boundingBox(),
      fmt = await l("#format").boundingBox();
    assert.ok(fmt.y > row.y + row.height && fmt.y - row.y - row.height < 85);
    await page.selectOption("#format", "jpeg");
    const proof = async (fmt) =>
      page.waitForFunction((f) => {
        const status = document.querySelector(".imLive");
        return (
          !status.hidden &&
          status.dataset.ready === "true" &&
          status.textContent.startsWith(f)
        );
      }, fmt);
    await proof("JPEG");
    const pixels = () => l(".imSurface canvas").evaluate((c) => c.toDataURL());
    const original = await pixels();
    await l("#quality").fill("15");
    await proof("JPEG");
    assert.notEqual(original, await pixels());
    await l(".imActions .primary").click();
    await ready();
    assert.equal(await l(".imResult").count(), 1);
    await l(".imStrip button").nth(1).click();
    await page.selectOption("#format", "tiff");
    await page.fill("#w", "200");
    await proof("TIFF");
    assert.equal(await l(".imSurface canvas").evaluate((c) => c.width), 200);
    await l(".imStrip button").first().click();
    await proof("JPEG");
    assert.equal(await page.inputValue("#quality"), "15");
    assert.equal(await page.inputValue("#w"), "");
    await shot("custom");
    await click("Convert all (2)");
    await ready();
    assert.equal(await l(".imResult").count(), 2);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      click("Download ZIP (2)"),
    ]);
    const fs = await import("node:fs/promises");
    const zip = await Zip.loadAsync(await fs.readFile(await download.path()));
    assert.equal(Object.keys(zip.files).length, 2);
    assert.deepEqual(Object.keys(zip.files), ["1-photo0.jpg", "2-photo1.tiff"]);
    console.log(width, "live preview, per-image settings and mixed ZIP passed");
    await click("Compress");
    await click("Compress selected");
    await ready();
    assert.equal(await l(".imResult").count(), 1);
    await click("Compress all (2)");
    await ready();
    assert.equal(await l(".imResult").count(), 2);
    await shot("auto");
    assert.equal(
      await page
        .getByRole("button", { name: "Auto", exact: true })
        .getAttribute("aria-pressed"),
      "true",
    );
    const same = await page.evaluate(async () => {
      const files = document.querySelector("#files");
      const links = [...document.querySelectorAll(".imResult a")];
      return Promise.all(
        links.map(async (a, i) => {
          const b = await createImageBitmap(await (await fetch(a.href)).blob());
          const c = document.createElement("canvas");
          c.width = b.width;
          c.height = b.height;
          const ctx = c.getContext("2d");
          ctx.drawImage(b, 0, 0);
          return [c.width, c.height, c.toDataURL().split(",")[1], a.download];
        }),
      );
    });
    for (const [idx, r] of same.entries()) {
      assert.ok(r[2] === files[idx]);
      console.log(r[3]);
    }
    await click("Compare");
    await page.waitForSelector(".imCompare[open]");
    await page.locator(".imCompare button").click();
    await click("Smaller file");
    await page.selectOption("#format", "png");
    await click("Compress all (2)");
    await ready();
    console.log(
      "PNG",
      await l(".imResult").count(),
      await l(".imIssues").allTextContents(),
    );
    assert.equal(await l(".imResult").count(), 2);
    await click("Edit");
    await l(".imRect").waitFor();
    const drag = async () => {
      await l(".imSurface").scrollIntoViewIfNeeded();
      const r = await l(".imSurface").boundingBox();
      await page.mouse.move(r.x + r.width * 0.1, r.y + r.height * 0.1);
      await page.mouse.down();
      await page.mouse.move(r.x + r.width * 0.6, r.y + r.height * 0.6, {
        steps: 10,
      });
      await page.mouse.up();
    };
    await click("1:1");
    await click("Undo");
    await click("Redo");
    await click("Crop");
    await click("Reset crop");
    await drag();
    await shot("crop");
    await click("Apply crop");
    await l(".imStrip button").nth(1).click();
    await l(".imRect").waitFor();
    await click("Rotate right");
    await click("Export all (2)");
    await ready();
    const sizes = await l(".imResult img").evaluateAll(async (imgs) =>
      Promise.all(
        imgs.map(async (im) => {
          await im.decode();
          return [im.naturalWidth, im.naturalHeight];
        }),
      ),
    );
    console.log("Edited dimensions", sizes);
    assert.ok(
      Math.abs(sizes[0][0] - 300) < 4 && Math.abs(sizes[0][1] - 200) < 4,
    );
    assert.deepEqual(sizes[1], [300, 400]);
    await page
      .getByText("Remove background & blur faces", { exact: true })
      .click();
    await click("Blur face");
    await drag();
    await click("Export selected");
    await ready();
    assert.equal(await l(".imResult").count(), 2);
    await click("Convert");
    await page.getByText("Animated GIF", { exact: true }).click();
    await click("Create GIF");
    await ready();
    assert.equal(await l(".specialDownload").count(), 1);
    await page.getByText("HTML to image", { exact: true }).click();
    await page.fill("#markup", "<h1 style='color:orange'>Jarvis</h1>");
    await click("Render HTML");
    await page.waitForTimeout(600);
    console.log(
      "HTML",
      await l(".specialDownload").allTextContents(),
      "errors",
      await l("#error").textContent(),
    );
    assert.ok((await l(".specialDownload").innerText()).includes("page."));
    if (width === 1280) {
      await click("Clear all");
      const tiny = await page.evaluate(() => {
        const c = document.createElement("canvas");
        c.width = 3;
        c.height = 2;
        return c.toDataURL("image/webp").split(",")[1];
      });
      await page.setInputFiles("#files", [
        {
          name: "bad.png",
          mimeType: "image/png",
          buffer: Buffer.from("invalid"),
        },
        {
          name: "tiny.webp",
          mimeType: "image/webp",
          buffer: Buffer.from(tiny, "base64"),
        },
      ]);
      await ready();
      assert.equal(await l(".imStrip button").count(), 1);
      assert.ok((await l(".imIssues").textContent()).includes("bad.png"));
      await click("Compress");
      await click("Auto");
      await click("Compress image");
      await ready();
      console.log("Small file", await l(".imInfo").allTextContents());
      const last = await l(".imResult a").evaluate(async (a) => {
        const blob = await (await fetch(a.href)).blob();
        return blob.size;
      });
      assert.ok(last <= Buffer.from(tiny, "base64").length);
    }
    if (existsSync("release/test.heic")) {
      await page.goto("http://127.0.0.1:4173/image/");
      page.setDefaultTimeout(20000);
      await l(".studioTabs button").first().click();
      await page.setInputFiles(
        "#files",
        ["test.heic", "photo.heif", "phone.bin"].map((name) => ({
          name,
          mimeType: "application/octet-stream",
          buffer: readFileSync("release/test.heic"),
        })),
      );
      await ready();
      assert.equal(
        await l(".imStrip button").count(),
        3,
        await l(".imIssues").innerText(),
      );
      await page.selectOption("#format", "jpeg");
      await proof("JPEG");
      await l(".convertActions .primary").click();
      await ready();
      assert.equal(await l(".imResult").count(), 1);
      console.log("HEIC to JPEG passed", width);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
