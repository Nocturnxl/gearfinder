import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { code, xml, unpack } from "./helpers.mjs";
import { slots } from "../.build/build.mjs";
if (fs.existsSync("inputs/browsers"))
  process.env.PLAYWRIGHT_BROWSERS_PATH = path.resolve("inputs/browsers");
const { chromium } = await import("playwright");
const dist = path.resolve("dist");
const ctx = await chromium.launchPersistentContext("", {
  channel: "chromium",
  headless: true,
  args: [
    "--disable-extensions-except=" + dist,
    "--load-extension=" + dist,
    "--host-resolver-rules=MAP * ~NOTFOUND",
  ],
  viewport: { width: 940, height: 760 },
});
const [page] = ctx.pages();
const errors = [],
  opened = [],
  unexpected = [];
const pause = (ms) => page.waitForTimeout(ms);
const html = (g) =>
  "<style>body{background:#263039;color:white}img{width:42px;height:52px;margin:3px;background:#51667c}</style><textarea hidden readonly data-marker-content>" +
  code(xml(g)) +
  "</textarea>" +
  (g === "poe1"
    ? '<select aria-label="Select gear set"><option>Medium</option><option selected>Min-Max</option><option>Early</option></select>'
    : "") +
  '<div class="inventory">' +
  [...Object.keys(slots[g]), "socket"]
    .map(
      (k) =>
        '<img class="item ' +
        k +
        '" alt="' +
        k +
        '" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">',
    )
    .join("") +
  '</div><img id="outside">';
await ctx.route("**/*", (r) => {
  const url = new URL(r.request().url());
  if (url.hostname === "pobb.in")
    return r.fulfill({
      contentType: "text/html",
      body: html(url.pathname.slice(1)),
    });
  unexpected.push(url.origin);
  return r.abort();
});
page.on("pageerror", (e) => errors.push(e.message));
const cdp = await ctx.newCDPSession(page);
async function tree() {
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  return nodes
    .filter((n) => !n.ignored && n.name?.value)
    .map((n) => [n.role.value, n.name.value]);
}
async function wait(text) {
  for (let i = 0; i < 70; i++) {
    if ((await tree()).some((n) => n[1].includes(text))) return;
    await pause(45);
  }
  throw Error(text + " missing " + JSON.stringify((await tree()).slice(-20)));
}
async function hit(k) {
  await page.keyboard.press(k);
}
async function launch(g, worker) {
  const before = opened.length;
  const pending = ctx.waitForEvent("page", { timeout: 8000 });
  await hit("Enter");
  const child = await pending;
  await child.waitForURL("about:blank", { timeout: 5000 });
  opened.push(...(await worker.evaluate(() => globalThis.testOpens.splice(0))));
  assert.equal(ctx.pages().length, 2);
  assert.equal(
    opened.length,
    before + 1,
    JSON.stringify((await tree()).slice(-10)),
  );
  const { origin, pathname } = new URL(opened.at(-1));
  assert.equal(
    origin + pathname.slice(0, pathname.lastIndexOf("/") + 1),
    g === "poe1"
      ? "https://www.pathofexile.com/trade/search/Standard/"
      : "https://pathofexile2.com/trade/search/poe2/Standard/",
  );
  const q = unpack(opened.at(-1));
  assert.equal(q.type, g === "poe1" ? "Amethyst Ring" : "Ruby Ring");
  assert.deepEqual(
    q.stats[0].filters.map((f) => f.value.min),
    g === "poe1" ? [88, 22, 44, 31] : [97, 28, 27, 36],
  );
  await child.close();
  await page.bringToFront();
}
try {
  const worker =
    ctx.serviceWorkers()[0] ||
    (await ctx.waitForEvent("serviceworker", { timeout: 8000 }));
  console.log(await worker.evaluate(() => navigator.userAgent));
  // tabs.create can navigate before Playwright attaches a page route on Linux.
  // Intercept the destination at the call boundary in this disposable profile.
  await worker.evaluate(() => {
    globalThis.testOpens = [];
    const create = chrome.tabs.create.bind(chrome.tabs);
    chrome.tabs.create = ({ url, ...settings }) => {
      if (
        !settings.active ||
        settings.openerTabId !== undefined ||
        !Number.isInteger(settings.windowId)
      )
        throw new Error("Unexpected tab settings");
      globalThis.testOpens.push(url);
      return create({
        ...settings,
        url: "about:blank",
      });
    };
  });
  for (const g of ["poe1", "poe2"]) {
    await page.goto("https://pobb.in/" + g);
    const ring = page.locator(".ring1");
    await page.locator(".ring1[tabindex]").waitFor({ timeout: 5000 });
    assert.equal(await page.locator("img[tabindex]").count(), 15);
    await ring.click({ button: "right" });
    await wait("Similar • 4/");
    const actions = (await tree())
      .filter((n) => n[0] === "menuitem")
      .map((n) => n[1]);
    assert(
      actions[0].includes("Search PoE Trade") &&
        actions[1].includes("Search PoE2 Trade"),
    );
    await page.screenshot({ path: ".build/menu.png" });
    if (g === "poe2") await hit("ArrowDown");
    await hit("Enter");
    await wait("Trade league");
    await page.screenshot({ path: ".build/review.png" });
    // Read the browser's selected option. Native select type-ahead varies by platform.
    await hit("Home");
    let selected;
    for (let i = 0; i < 12; i++) {
      const { nodes } = await cdp.send("Accessibility.getFullAXTree");
      selected = nodes.find(
        (n) => n.role.value === "combobox" && n.name?.value === "Trade league",
      )?.value?.value;
      if (selected === "Standard") break;
      await hit("ArrowDown");
    }
    assert.equal(selected, "Standard");
    await hit("Shift+Tab");
    await launch(g, worker);
    await ring.focus();
    await hit("Shift+F10");
    await wait("Similar • 4/");
    if (g === "poe2") await hit("ArrowDown");
    await launch(g, worker);
    await ring.click({ button: "right" });
    await wait("Adjust last search");
    await hit("Escape");
    await ring.click({ button: "right" });
    await wait("Similar • 4/");
    if (g === "poe1") await hit("ArrowDown");
    await hit("Enter");
    await wait("Different game");
    await hit("Escape");
    await ring.click({ button: "right" });
    await wait("Similar • 4/");
    await ring.evaluate((n) => n.remove());
    await pause(150);
    assert(!(await tree()).some((n) => n[0] === "menuitem"));
    console.log(
      g,
      "first-use review, direct keyboard search, cross-game review, invalidation passed",
    );
  }
  const storage = await worker.evaluate(async () => [
    await chrome.storage.local.get(null),
    await chrome.storage.session.get(null),
  ]);
  assert.equal(storage[0].prefs.poe1, "Standard");
  assert.equal(storage[0].prefs.poe2, "Standard");
  assert.deepEqual(Object.keys(storage[0]), ["prefs"]);
  assert(!JSON.stringify(storage).includes("Rarity"));
  assert.deepEqual(errors, []);
  assert.deepEqual(unexpected, []);
  assert.equal(opened.length, 4);
  console.log("4 intercepted opens, storage and request checks passed");
} catch (e) {
  await page.screenshot({ path: ".build/failure.png" });
  console.log(errors, unexpected);
  throw e;
} finally {
  await ctx.close();
}
