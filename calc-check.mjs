import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (let width of [390, 1440, 320, 768]) {
    const p = await b.newPage({ viewport: { width, height: 920 } });
    p.setDefaultTimeout(6500);
    p.on("pageerror", (e) => console.log(e.message));
    await p.goto("http://127.0.0.1:4173/");
    if (width <= 720) await p.click("#categoryPicker");
    assert.equal(await p.locator("#categoryGrid button:visible").count(), 12);
    await p
      .locator("#categoryGrid")
      .screenshot({ path: "release/grid" + width + ".png" });
    await p.click('[data-filter="1"]');
    await p.click("article[data-id=calculator] a");
    await p.waitForSelector("#expression");
    assert.equal(await p.isVisible(".science"), false);
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    await p.keyboard.type("abc?!@3*3x3");
    assert.equal(await p.inputValue("#expression"), "3×3×3");
    await p.keyboard.press("Enter");
    await p.waitForFunction(
      () => document.querySelector("#out").textContent === "27",
    );
    assert.equal(await p.textContent(".historyEntry span"), "3×3×3");
    if (width > 850)
      assert.ok(
        await p.evaluate(
          () =>
            document.querySelector(".calcHistory").getBoundingClientRect()
              .left >
            document.querySelector("#panel").getBoundingClientRect().right,
        ),
      );
    assert.equal(await p.locator("#work .historyEntry").count(), 1);
    await p.click(".historyEntry");
    assert.equal(await p.inputValue("#expression"), "27");
    await p.fill("#expression", "2+×3");
    await p.locator("#expression").evaluate((el) => el.setSelectionRange(2, 2));
    await p.click(".historyEntry");
    assert.equal(await p.inputValue("#expression"), "2+27×3");
    await p.locator("#expression").evaluate((el) => el.setSelectionRange(0, 1));
    await p.click(".historyEntry");
    assert.equal(await p.inputValue("#expression"), "27+27×3");
    await click("Clear history");
    assert.equal(await p.locator(".historyEntry").count(), 0);
    await p.fill("#expression", "9/3*2");
    assert.equal(await p.inputValue("#expression"), "9÷3×2");
    await p.keyboard.press("Escape");
    await p.keyboard.type("12+4");
    await p.keyboard.press("Backspace");
    await p.keyboard.type("3=");
    await p.waitForFunction(
      () => document.querySelector("#out").textContent === "15",
    );
    await p.keyboard.type("9");
    assert.equal(await p.inputValue("#expression"), "9");
    await p.keyboard.press("Escape");
    await click("2");
    await p.keyboard.type("*4");
    await p.keyboard.press("Enter");
    await p.waitForFunction(
      () => document.querySelector("#out").textContent === "8",
    );
    await p.keyboard.press("Escape");
    for (let n of ["2", "+", "3", "="]) await click(n);
    await p.waitForFunction(
      () => document.querySelector("#out").textContent === "5",
    );
    await click("Scientific");
    assert.equal(await p.inputValue("#expression"), "2+3");
    assert.ok(
      await p.evaluate(() =>
        [...document.querySelectorAll(".keys button")].every(
          (b) => b.scrollWidth <= b.clientWidth + 1,
        ),
      ),
    );
    await p
      .locator("#work")
      .screenshot({ path: "release/calc" + width + ".png" });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log(width);
    await p.click("#angle");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Enter");
    assert.equal(await p.inputValue("#expression"), "2+3");
    await p.selectOption("#angle", "Degrees");
    if (width === 1440) {
      for (let [x, y] of [
        ["asin(0.5)", "30"],
        ["nthRoot(81,4)", "3"],
        ["cbrt(27)", "3"],
        ["mod(7,3)", "1"],
        ["exp(0)", "1"],
        ["0.5%", "0.005"],
        ["25% of 200", "50"],
        ["1/3+1/6", "1/2"],
        ["sin(30)", "0.5"],
        ["log10(100)", "2"],
        ["5!", "120"],
        ["gcd(12,18)", "6"],
        ["lcm(12,18)", "36"],
        ["factorize(24)", "2, 2, 2, 3"],
        ["det([[1,2],[3,4]])", "-2"],
        ["0xff", "255"],
        ["0b101", "5"],
        ["2+3i", "3i"],
        ["sin(pi/2)", "1"],
      ]) {
        if (x === "sin(pi/2)") await p.selectOption("#angle", "Radians");
        await p.fill("#expression", x);
        await p.press("#expression", "Enter");
        await p.waitForFunction(
          () =>
            document.querySelector("#out").textContent ||
            document.querySelector("#error").textContent,
        );
        let ans = await p.textContent("#out");
        console.log(x, ans, await p.textContent("#error"));
        if (!ans.includes(y)) process.exitCode = 1;
      }
    }
    await click("Basic");
    await p.close();
  }
} finally {
  await b.close();
}
