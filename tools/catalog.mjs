import fs from "node:fs";
import { gzipSync, gunzipSync } from "node:zlib";
import { hash, snapshot } from "./inputs.mjs";
import assert from "node:assert/strict";

fs.mkdirSync("catalog", { recursive: true });
const types = {
  "Body Armour": "armour.chest",
  Shield: "armour.shield",
  Quiver: "armour.quiver",
  Focus: "armour.focus",
  Buckler: "armour.buckler",
  Gloves: "armour.gloves",
  Helmet: "armour.helmet",
  Boots: "armour.boots",
  Ring: "accessory.ring",
  Belt: "accessory.belt",
  Amulet: "accessory.amulet",
  Flask: "flask",
  Charm: "flask",
  Jewel: "jewel",
  "Fishing Rod": "weapon.rod",
};
for (const game of ["poe1", "poe2"]) {
  const dir = "inputs/" + game + "/";
  const { repo, rev, files } = snapshot(game);
  const inputs = {},
    bases = {},
    uniques = {},
    stats = [];
  let data = "";
  for (const f of files) {
    const buf = fs.readFileSync(dir + f.path.replaceAll("/", "_"));
    assert.equal(hash(buf), f.sha256, f.path);
    inputs[f.path] = hash(buf);
    const s = buf.toString().replaceAll("\r", "");
    if (f.path.endsWith("TradeSiteStats.lua")) data = s;
    if (f.path.includes("/Bases/")) {
      for (const [, key, body] of s.matchAll(
        /^itemBases\["(.+?)"\] = \{([\s\S]*?)^\}/gm,
      )) {
        const name = body.match(/^\s*name = "(.+?)",/m)?.[1] || key;
        const family = body.match(/^\s*type = "(.+?)",/m)?.[1];
        if (!family || name.includes("Metadata/")) continue;
        const sub = body.match(/^\s*subType = "(.+?)",/m)?.[1];
        let category = types[family];
        if (
          !category &&
          /^(?:One Hand(?:ed)? |Two Hand(?:ed)? )?(?:Mace|Sword|Axe|Staff|Bow|Crossbow|Talisman|Spear|Wand|Sceptre|Flail|Dagger|Claw|Trap)$/.test(
            family,
          )
        )
          category =
            "weapon." + family.toLowerCase().replace(/ hand(ed)? /, "");
        if (game === "poe2" && sub === "Warstaff") category = "weapon.warstaff";
        if (
          game === "poe2" &&
          family === "Flask" &&
          ["Life", "Mana"].includes(sub)
        )
          category = "flask." + sub.toLowerCase();
        if (game === "poe2" && sub === "Buckler") category = "armour.buckler";
        if (category) bases[name] = { family, category };
      }
    }
  }
  for (const f of files.filter((f) => f.path.includes("/Uniques/"))) {
    const s = fs.readFileSync(dir + f.path.replaceAll("/", "_"), "utf8");
    for (const [, n, b] of s.matchAll(/\[\[\s*([^\r\n]+)\r?\n([^\r\n]+)/g)) {
      const name = n.trim(),
        base = b.trim();
      if (!bases[base] || name.includes("{") || name.length > 100) continue;
      const u = (uniques[name] ??= []);
      if (!u.includes(base)) u.push(base);
    }
  }
  if (game === "poe2") uniques.Greentusk = ["Sanctuary Sword"]; // independent shared search in spec §7
  // Restrict extraction to the generated, indented table format. Never evaluate Lua.
  for (const [, block] of data.matchAll(/^\t{3}\{\n([\s\S]*?)^\t{3}\},/gm)) {
    const fields = Object.fromEntries(
      Array.from(
        block.matchAll(/^\t{4}\["(id|text|type)"\] = ("(?:[^"\\]|\\.)*"),/gm),
        (m) => [m[1], JSON.parse(m[2])],
      ),
    );
    const { id: raw, text, label = fields.type } = fields;
    assert(raw && text && label, block.slice(0, 100));
    const [id, opt] = raw.split("|");
    const push = (template, wire, option) =>
      stats.push({
        raw,
        id: wire,
        label,
        template,
        ...(option !== undefined ? { option } : {}),
      });
    if (block.includes('["options"]')) {
      let count = 0;
      for (const [, v, t] of block.matchAll(
        /\["id"\] = ("[^"]+"|\d+),\s*\["text"\] = ("(?:[^"\\]|\\.)*"),/g,
      )) {
        if (v === JSON.stringify(raw)) continue;
        push(
          text.replace("#", () => JSON.parse(t)),
          raw,
          JSON.parse(v),
        );
        count++;
      }
      assert(count > 0);
    } else if (opt && game === "poe1") {
      assert(/^\d+$/.test(opt));
      push(text, id, Number(opt));
    } else push(text, raw);
  }
  assert.equal(
    (data.match(/^\t{4}\["type"\]/gm) || []).length,
    (data.match(/^\t{3}\{$/gm) || []).length,
  );
  const counts = {
    stats: stats.length,
    bases: Object.keys(bases).length,
    uniques: Object.keys(uniques).length,
  };
  assert(counts.bases > 300 && counts.stats > 8000 && counts.uniques > 100);
  const dataPath = "catalog/" + game + ".json.gz";
  const current = { game, rev, bases, uniques, stats };
  const old = fs.existsSync(dataPath)
    ? JSON.parse(gunzipSync(fs.readFileSync(dataPath)))
    : null;
  const rows = (c) =>
    new Map(
      c.stats.map((r) => [r.raw + ":" + (r.option ?? ""), JSON.stringify(r)]),
    );
  const next = rows(current);
  const collisions = Object.create(null);
  for (const r of stats)
    (collisions[r.raw.split(".")[0] + " " + r.template.toLowerCase()] ??=
      []).push(r.raw);
  const report = {
    collisions: Object.entries(collisions).filter(([, ids]) => ids.length > 1),
  };
  if (old) {
    const last = rows(old);
    report.added = [...next.keys()].filter((k) => !last.has(k));
    report.removed = [...last.keys()].filter((k) => !next.has(k));
    report.changed = [...next.keys()].filter(
      (k) => last.has(k) && next.get(k) !== last.get(k),
    );
    report.regression =
      stats.length < old.stats.length ||
      counts.bases < Object.keys(old.bases).length ||
      counts.uniques < Object.keys(old.uniques).length;
  }
  fs.writeFileSync(
    "inputs/" + game + "-diff.json",
    JSON.stringify(report, null, 2),
  );
  const compressed = gzipSync(JSON.stringify(current), { level: 9 });
  fs.writeFileSync(dataPath, compressed);
  const manifest = {
    game,
    locale: "en",
    schema: 1,
    generated: new Date().toISOString(),
    repo,
    rev,
    license:
      "PoB MIT, game data © Grinding Gear Games. Redistribution unconfirmed. Local development only.",
    sha256: hash(compressed),
    counts,
    inputs,
  };
  fs.writeFileSync(
    "catalog/" + game + ".manifest.json",
    JSON.stringify(manifest, null, 2),
  );
  console.log(game, counts, report.collisions.length);
}
