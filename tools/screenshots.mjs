import fs from "node:fs";
import path from "node:path";
import { code, xml } from "../tests/helpers.mjs";
if (fs.existsSync("inputs/browsers"))
  process.env.PLAYWRIGHT_BROWSERS_PATH = path.resolve("inputs/browsers");
const { chromium } = await import("playwright");
const dist = path.resolve("dist");
const ctx = await chromium.launchPersistentContext("", {
  channel: "chromium",
  headless: true,
  args: ["--disable-extensions-except=" + dist, "--load-extension=" + dist],
  viewport: { width: 650, height: 460 },
  deviceScaleFactor: 2,
});
const [page] = ctx.pages();
const cdp = await ctx.newCDPSession(page);
const snap = async (name, clip) => {
  await page.mouse.move(0, 0);
  await page.screenshot({ path: "assets/screenshots/" + name + ".png", clip });
};
const key = (k) => page.keyboard.press(k);
const wait = async (text) => {
  for (let i = 0; i < 100; i++) {
    const { nodes } = await cdp.send("Accessibility.getFullAXTree");
    if (nodes.some((n) => n.name?.value?.includes(text))) return;
    await page.waitForTimeout(50);
  }
  throw Error("Missing " + text);
};
try {
  await ctx.route("https://**/*", (r) => {
    if (new URL(r.request().url()).host !== "pobb.in") return r.abort();
    return r.fulfill({
      contentType: "text/html",
      body:
        "<style>body{background:radial-gradient(ellipse at top,#244149,#0d151e);height:100vh;margin:0}img{position:absolute;top:45px;left:154px;opacity:0}</style><textarea hidden readonly data-marker-content>" +
        code(xml("poe2")) +
        '</textarea><div class="inventory"><img width=4 height=4 class="item ring1"><img width=4 height=4 class="item weapon1" style="top:65px"></div>',
    });
  });
  const worker =
    ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
  const options = new URL("options.html", worker.url()).href;
  await page.goto(options);
  await page.locator("#fields select").first().selectOption("Covens");
  await page
    .locator("#fields select")
    .last()
    .selectOption("Conquerors of Wraeclast");
  await page.getByText("Save changes").click();
  await page
    .locator("output")
    .getByText(/Preferences saved/)
    .waitFor();
  await page.reload();
  await page.locator("#fields select").last().waitFor();
  await page.setViewportSize({ width: 820, height: 860 });
  await snap("preferences", { x: 85, y: 30, width: 650, height: 560 });
  await page.setViewportSize({ width: 650, height: 460 });
  await page.goto("https://pobb.in/example");
  const menu = async (slot, token) => {
    await page.locator("." + slot + "[tabindex]").click({ button: "right" });
    await wait(token);
  };
  await menu("ring1", "Similar • 4/6");
  await key("End");
  await key("Enter");
  await wait("Optional implicit");
  await snap("omitted");
  await key("Escape");
  await menu("weapon1", "Review needed");
  await key("Enter");
  await wait("Different game");
  await snap("cross-game");
  await key("Escape");
  await menu("ring1", "Similar • 4/6");
  await key("ArrowDown");
  await key("ArrowDown");
  await key("Enter");
  await key("ArrowDown");
  await key("Enter");
  await wait("Trade league");
  await snap("filters");
  await page.setViewportSize({ width: 650, height: 1080 });
  await snap("review");
  await page.setViewportSize({ width: 650, height: 460 });
  await key("Shift+Tab");
  await key("Shift+Tab");
  await key("Shift+Tab");
  await page.keyboard.type("45");
  await key("Shift+Tab");
  await key("Shift+Tab");
  await key("Space");
  await key("Tab");
  await snap("bounds");
} finally {
  await ctx.close();
}
