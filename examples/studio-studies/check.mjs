import { chromium } from "../compare/node_modules/playwright/index.mjs";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

const base = "http://127.0.0.1:4207/studio.html?study=";
const browser = await chromium.launch();
const dir = "captures";
await mkdir(dir, { recursive: true });
try {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1366, 840],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(2500);
    const id = (name) => page.getByTestId(name).first();
    const click = (name) => id(name).click();
    const fit = async () =>
      assert(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            [
              ...document.querySelectorAll(
                "article,.frame,[open],.product,.trains button",
              ),
            ].every((el) => el.scrollWidth <= el.clientWidth + 1),
        ),
      );
    for (const study of "ABC") {
      console.log(study, width);
      await page.goto(base + study);
      await page.mouse.move(0, 0);
      await fit();
      await page.screenshot({ path: dir + "/" + study + width + ".png" });
      if (width > 759) {
        await page
          .locator(".frame")
          .first()
          .evaluate((frame) => (frame.scrollTop = 70));
        await page.waitForFunction(
          () => document.querySelectorAll(".frame")[1].scrollTop === 70,
        );
        await page
          .locator(".frame")
          .first()
          .evaluate((frame) => (frame.scrollTop = 0));
        await page.waitForFunction(
          () => document.querySelectorAll(".frame")[1].scrollTop === 0,
        );
      }
      await click("pick");
      await page.mouse.move(0, 0);
      await page.screenshot({ path: dir + "/" + study + width + "-open.png" });
      await fit();
      const checkActions = async () =>
        assert(
          await page.locator("#picker .actions button").evaluateAll(
            (buttons) =>
              buttons.length === 2 &&
              buttons.every((button) => {
                const rect = button.getBoundingClientRect();
                return (
                  getComputedStyle(button).writingMode === "horizontal-tb" &&
                  rect.bottom <= innerHeight &&
                  document.elementFromPoint(
                    rect.x + rect.width / 2,
                    rect.y + rect.height / 2,
                  ) === button
                );
              }),
          ),
        );
      await checkActions();
      assert(
        await page
          .locator("summary")
          .evaluate(
            (e) =>
              e.getBoundingClientRect().bottom <=
              e.parentElement.parentElement.getBoundingClientRect().bottom + 1,
          ),
      );
      await page.locator("summary").click();
      await checkActions();
      await page.keyboard.press("Escape");
      assert(await id("pick").evaluate((el) => el === document.activeElement));
      await click("pick");
      await click("choice-0");
      await click("choice-1");
      assert(await id("apply").isDisabled());
      const query = page.getByRole("searchbox");
      await query.fill("нет совпадений");
      assert.equal(await page.getByRole("checkbox").count(), 0);
      await query.fill("пано");
      await click("choice-6");
      await click("apply");
      assert.equal(await page.locator("article").count(), 1);
      assert.equal(await page.locator("article").getAttribute("data-id"), "6");
      await fit();
      await click("pick");
      await click("choice-0");
      await page.keyboard.press("Escape");
      assert.equal(await page.locator("article").count(), 1);
      await click("pick");
      for (let i = 0; i < 6; i++) await click("choice-" + i);
      await click("apply");
      await fit();
      assert.equal(await page.locator("article").count(), width < 760 ? 1 : 7);
      if (width < 760) await click("next");
      await click("day-2");
      await click("ride-0");
      await click("focus");
      await click("next");
      assert.equal(await id("day-2").getAttribute("aria-pressed"), "false");
      await click("prev");
      assert.equal(await id("ride-0").getAttribute("aria-pressed"), "true");
      await click("return");
      await id("focus").waitFor();
      await click("focus");
      await page.goBack();
      await id("focus").waitFor();
      await click("note");
      await page.locator("textarea").fill("Тест");
      await click("save");
      await click("note");
      assert.equal(await page.locator("textarea").inputValue(), "Тест");
      await page.keyboard.press("Escape");
      await click("reset");
      assert.equal(await id("ride-0").getAttribute("aria-pressed"), "false");
      await click("settings");
      await page.locator("#width").selectOption("320");
      await page.locator("#state").selectOption({ index: 1 });
      await page.locator("#sync").uncheck();
      await click("configure");
      await fit();
      const url = page.url();
      await page.reload();
      assert.equal(page.url(), url);
      assert.equal(await id("ride-0").getAttribute("aria-pressed"), "true");
      assert.equal(
        await page
          .locator("article")
          .first()
          .evaluate((el) => el.clientWidth),
        Math.min(width - 16, 320),
      );
      if (width < 760)
        for (let n = 0; n < 7; n++) {
          await fit();
          await click("next");
        }
      await page
        .context()
        .grantPermissions(["clipboard-write", "clipboard-read"]);
      await click("share");
      await page.waitForFunction(
        async () => (await navigator.clipboard.readText()) === location.href,
      );
    }
    await page.close();
  }
} finally {
  await browser.close();
}
