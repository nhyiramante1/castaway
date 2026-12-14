import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  for (const width of [1280, 375]) {
    const page = await browser.newPage({
      hasTouch: width === 375,
      viewport: { width, height: width === 375 ? 812 : 850 },
    });
    page.setDefaultTimeout(3500);
    page.on("pageerror", (err) => {
      console.log(err.message);
      process.exitCode = 1;
    });
    await page.clock.install();
    await page.addInitScript(() => {
      Math.random = () => 0.3;
    });
    await page.goto("http://127.0.0.1:4367", { waitUntil: "networkidle" });
    const shot = (name) =>
      process.env.SCREENSHOT_DIR &&
      page.screenshot({
        path: process.env.SCREENSHOT_DIR + name + width + ".jpg",
        quality: 80,
        fullPage: true,
      });
    await page.locator("#intro button").click();
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.locator("#intro").isVisible(), false);
    async function checkPopup() {
      const map = await page.locator(".map").boundingBox();
      const box = await page.locator("#visit").boundingBox();
      assert.ok(
        box.x >= map.x &&
          box.y >= map.y &&
          box.x + box.width <= map.x + map.width &&
          box.y + box.height <= map.y + map.height,
      );
    }
    const portrait = (i) =>
      width >= 1024
        ? '.crewPick[data-id="' + i + '"]'
        : ".person:nth-child(" + (i + 1) + ")";
    if (width === 1280) {
      for (const [w, h] of [
        [1366, 768],
        [1698, 1306],
        [2556, 1396],
        [1024, 768],
      ]) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(350);
        await shot("layout" + w + "-");
        const site = w === 1366 ? "forest" : w === 1698 ? "farm" : "harbor";
        await page.locator("." + site + " strong").click();
        await page.waitForTimeout(500);
        await checkPopup();
        await shot(site + w + "-");
        await page.keyboard.press("Escape");
        await page.waitForTimeout(500);
        const size = await page.locator("main").boundingBox();
        assert.equal(size.width, w);
        assert.equal(await page.locator(".deck").isVisible(), false);
        assert.equal(await page.locator(".crewPick").first().isVisible(), true);
      }
      await page.setViewportSize({ width, height: 850 });
    }
    await shot("start");
    assert.match(await page.locator(".person").nth(1).innerText(), /Og/);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    const click = async (id) => page.locator(id).click();
    const val = (id) => page.locator(id).textContent();
    const drag = async (from, to) => {
      const source = await page.locator(from).boundingBox();
      const dest = await page.locator(to).boundingBox();
      if (width === 375) {
        const session = await page.context().newCDPSession(page);
        const finger = (type, box) =>
          session.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: box
              ? [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }]
              : [],
          });
        await finger("touchStart", source);
        await finger("touchMove", dest);
        await page.locator(".drag-label").waitFor({ state: "visible" });
        await finger("touchEnd");
        await session.detach();
        return;
      }
      await page.mouse.move(
        source.x + source.width / 2,
        source.y + source.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(dest.x + dest.width / 2, dest.y + dest.height / 2, {
        steps: 6,
      });
      assert.equal(await page.locator(".drag-label").isVisible(), true);
      await page.mouse.up();
    };
    await drag(portrait(0), ".farm strong");
    assert.match(await val(".farm"), /Ada/);
    await drag('.actor[data-face="1"]', ".harbor strong");
    assert.match(await val(".harbor"), /Og/);
    await drag(portrait(0), "h1");
    assert.match(await val(".farm"), /Ada/);
    for (const job of ["farm", "forest"]) {
      await click("." + job + " strong");
      await checkPopup();
      await click("#send");
    }
    await click("#play");
    await page.waitForTimeout(950);
    await page.clock.runFor(12500);
    assert.equal(await val("#food"), "15");
    assert.equal(await val("#raft"), "1");
    assert.equal(await val("#pile-wood b"), "2");
    assert.match(await val(".farm b"), /3 food harvested · 7 expected by dusk/);
    assert.match(
      await val(".forest b"),
      /2 wood collected · 4 expected by dusk/,
    );
    assert.match(await val(".harbor b"), /1 plank built · 3 expected by dusk/);
    assert.equal(await val("#total-food"), "15");
    assert.equal(
      await page.locator("#raftProgress").evaluate((el) => el.value),
      1,
    );

    assert.equal(
      await page
        .locator('[data-index="0"][data-job="food"]')
        .getAttribute("data-best"),
      "true",
    );
    const routes = await page
      .locator('.actor[data-site="food"]')
      .evaluateAll((actors) =>
        actors.map((a) => getComputedStyle(a).animationName),
      );
    assert.deepEqual(routes, ["route", "terrace"]);
    await shot("harvest");
    await page.clock.runFor(9500);
    assert.equal(await val("#period"), "Sunset");
    await shot("sunset");
    await click(width >= 1120 ? "#play" : "#manage");
    assert.match(
      await page
        .locator(".rating")
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundImage),
      /linear-gradient/,
    );
    await shot("crew");
    const before = await val("#time");
    await page.clock.runFor(3000);
    assert.equal(await val("#time"), before);
    await click('[data-index="1"][data-job="wood"]');
    assert.match(await val(".forest"), /Og/);
    await click('[data-index="1"][data-job="raft"]');
    if (width < 1120) await click("#back");
    await click("#play");
    await page.clock.runFor(2000);
    assert.equal(await val("#day"), "2");
    await click("#play");
    await page.clock.runFor(19000);
    assert.equal(await val("#day"), "2");
    assert.match(
      await val("#weather"),
      /High surf at Port Gellhorn. Builders cannot work on the raft tomorrow/,
    );
    await click("#play");
    assert.equal(await val("#period"), "Night");
    assert.ok((await page.locator(".rates .boost").count()) > 0);
    await page.waitForTimeout(1100);
    await shot("night");
    assert.equal(await page.locator("#dinner").isVisible(), true);
    const fed = await page.locator("#dinner .fed").count();
    assert.ok(fed > 0 && fed < 4);
    assert.equal(await val("#food"), String(19 - fed));
    assert.equal(await val("#total-food"), String(19 - fed));
    assert.match(await val('[data-index="1"][data-job="food"] b'), /1→4/);
    await page.clock.runFor(3000);
    assert.equal(await val("#food"), "15");
    assert.equal(await page.locator("#dinner .fed").count(), 4);
    await page.clock.runFor(27000);
    assert.match(
      await val("#news"),
      /High surf at Port Gellhorn. Builders cannot work on the raft today/,
    );
    assert.equal(
      await page.locator("#localWeather").getAttribute("data-effect"),
      "storm",
    );

    for (const row of await page.locator(".worker").all()) {
      assert.deepEqual(
        await row
          .locator("[data-job]")
          .evaluateAll((list) => list.map((b) => b.dataset.job)),
        ["food", "raft", "wood"],
      );
    }
    assert.equal(
      await page.locator('[data-job="raft"][data-best="true"]').count(),
      0,
    );
    await shot("storm");
    await click(portrait(1));
    await click(".forest strong");
    assert.match(
      await val("#personalRate"),
      /Og can gather 2 wood per full day/,
    );
    await shot("rate");
    assert.match(await val("#preview"), /Change by dusk/);
    await click("#send");
    assert.match(await val(".forest"), /Og/);
    await click(".harbor strong");
    await click("#send");
    await page.clock.runFor(5500);
    await click(".farm strong");
    await page.waitForTimeout(1100);
    await checkPopup();
    await shot("focus");
    await click("#extra");
    await click(".forest strong");
    assert.equal(await page.locator("#extra").isDisabled(), true);
    await page.keyboard.press("Escape");
    await page.clock.runFor(240000);
    await page.waitForTimeout(1100);
    await shot("raft");
    await page.clock.runFor(520000);
    assert.equal(await val("#result"), "All four escaped!");
    assert.equal(await page.locator(".passenger").count(), 4);
    assert.equal(
      await page.locator("#raftProgress").evaluate((el) => el.value),
      36,
    );
    await page.waitForTimeout(2250);
    await shot("boarding");
    await page.waitForTimeout(2500);
    await shot("sailing");
    await page.locator("#again").waitFor({ state: "visible" });
    await page.waitForTimeout(550);
    await shot("escaped");
    await click("#again");
    assert.equal(await page.locator(".boat").count(), 0);
    assert.equal(
      await page.locator("#raftProgress").evaluate((el) => el.value),
      0,
    );
    await click("#play");
    await page.clock.runFor(116000);
    assert.equal(await val("#result"), "Out of food");
    await page.locator("#again").waitFor({ state: "visible" });
    assert.equal(await page.locator(".clock").isVisible(), false);
    assert.equal(await page.locator("#manage").isVisible(), false);
    await page.waitForTimeout(550);
    await shot("lost");
    assert.match(await val("#finalMeal"), /0 of 4 fed/);
    await click("#restart");
    assert.equal(await val("#day"), "1");
    await click("#restart");
    await drag(portrait(0), ".forest strong");
    await drag(portrait(3), ".forest strong");
    await click("#play");
    await page.clock.runFor(25000);
    assert.equal(await val("#total-wood"), "6");
    if (width >= 1120) await drag('[data-resource="wood"]', ".farm strong");
    else await click('[data-plan="food"]');
    await click("#build");
    assert.equal(await val("#total-wood"), "0");
    assert.equal(await page.locator("#structure-food").isVisible(), true);
    await click("#restart");
    assert.equal(await page.locator("#structure-food").isVisible(), false);
    await click('[data-plan="raft"]');
    assert.equal(await page.locator("#build").isDisabled(), true);
    await page.keyboard.press("Escape");
    for (const i of [0, 1, 2]) {
      await click(portrait(i));
      await click(".farm strong");
      await click("#send");
    }
    assert.match(await val("#net"), /Surplus: .4 food/);

    await click("#restart");
    for (let i = 0; i < 4; i++) await drag(portrait(i), ".forest strong");
    await click("#play");
    await page.clock.runFor(61000);
    await click('[data-plan="raft"]');
    await page.keyboard.press("Escape");
    await page.locator("#play").filter({ hasText: "Pause" }).waitFor();
    for (const job of ["wood", "food", "raft"]) {
      if (job === "raft") {
        await page.evaluate(() => window.scrollTo(0, 0));
        await click(".harbor strong");
        await click("#improve");
      } else await click('[data-plan="' + job + '"]');
      await click("#build");

      assert.equal(await val("#play"), "Pause", job);
      assert.equal(await page.locator("#builtNotice").isVisible(), true);
      const structure = page.locator("#structure-" + job);
      assert.equal(await structure.isVisible(), true);
      assert.match(
        await structure.evaluate((el) => getComputedStyle(el).backgroundImage),
        /upgrades/,
      );
    }
    assert.match(await val("#net"), /Using 4 stored food/);
    await page.evaluate(() => window.scrollTo(0, 0));
    await drag(portrait(0), ".farm strong");
    await drag(portrait(1), ".harbor strong");
    assert.match(await val(".farm"), /Ada/);
    assert.match(await val(".harbor"), /Og/);
    await page.waitForTimeout(1100);
    await shot("upgrades");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await click("#restart");
    await click("#play");
    await page.clock.runFor(116000);
    assert.equal(await page.locator("#again").isVisible(), true);
    assert.equal(
      await page
        .locator(".outcome")
        .evaluate((el) => getComputedStyle(el).animationName),
      "none",
    );
    console.log("passed", width);
  }
} finally {
  await browser.close();
}
