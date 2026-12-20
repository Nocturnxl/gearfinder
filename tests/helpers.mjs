import fs from "node:fs";
import { deflateSync, gunzipSync } from "node:zlib";
import { Window } from "happy-dom";
import { decode, bind } from "../.build/build.mjs";
import { Catalog } from "../.build/catalog.mjs";
import { prepare, tradeURL } from "../.build/search.mjs";
globalThis.DOMParser = new Window().DOMParser;
export const catalog = Object.fromEntries(
  ["poe1", "poe2"].map((g) => [
    g,
    new Catalog(JSON.parse(fs.readFileSync("dist/" + g + ".json"))),
  ]),
);
export const code = (xml) => deflateSync(xml).toString("base64url");
export const xml = (g) =>
  fs.readFileSync("tests/" + (g === "poe1" ? "a" : "b") + ".xml", "utf8");
export const unpack = (url) =>
  JSON.parse(gunzipSync(Buffer.from(url.split("/").pop(), "base64url")));
export const demo = (
  source,
  text,
  slot = "Ring 1",
  preset = "Similar",
  target = source,
) =>
  prepare(
    { source, slot, itemId: 1, setId: 1, legacy: false, text },
    catalog[target],
    preset,
  );
export async function adapter({
  buildCode,
  gearIndex,
  slotClass,
  target,
  league,
  preset,
}) {
  try {
    const build = await decode(buildCode);
    const gear = bind(build, gearIndex, build.sets.length, slotClass);
    const p = prepare(gear, catalog[target], preset);
    return p.reasons.length
      ? { state: "review", itemId: gear.itemId, target }
      : {
          state: "ready",
          itemId: gear.itemId,
          target,
          url: await tradeURL(p, league, p.settings),
        };
  } catch {
    return { state: "blocked", target };
  }
}
