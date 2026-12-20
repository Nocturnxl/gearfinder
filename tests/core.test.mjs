import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { catalog, code, xml, unpack, demo, adapter } from "./helpers.mjs";
import { decode, bind, games, slots } from "../.build/build.mjs";
import { prepare, query, tradeURL, leagueName } from "../.build/search.mjs";
const rare = (mods, base = "Iron Ring", n = 0) =>
  "Rarity: Rare\nPrivate title\n" +
  base +
  "\nItem Level: 90\nImplicits: " +
  n +
  "\n" +
  mods;
const p1 = (mods, n = 0) => demo("poe1", rare(mods, "Iron Ring", n));
const p2 = (mods, n = 0) => demo("poe2", rare(mods, "Ruby Ring", n));
const get = (p) => query(p, p.settings).stats[0].filters;
const fixed = {
  poe1: [23, 19, 15, 14, 30, 35, 32, 13, 18, 36, 28, 33, 27, 25, 11],
  poe2: [16, 0, 7, 5, 15, 10, 18, 11, 8, 9, 12, 17, 4, 13, 6],
};
for (const g of games) {
  const a = g === "poe1",
    buildCode = code(xml(g)),
    index = a ? 1 : 0;
  test(
    g + " actual reference query, compressed route and optional stats",
    async () => {
      const result = await adapter({
        buildCode,
        slotClass: "ring1",
        gearIndex: index,
        league: "Standard",
        target: g,
        preset: "Similar",
      });
      assert.equal(result.state, "ready");
      assert(
        result.url.startsWith(
          a
            ? "https://www.pathofexile.com/trade/search/Standard/"
            : "https://pathofexile2.com/trade/search/poe2/Standard/",
        ),
      );
      const data = a
        ? [
            [3299347043, 88],
            [3372524247, 22],
            [4080418644, 44],
            [3261801346, 31],
          ]
        : [
            [3299347043, 97],
            [3372524247, 28],
            [4220027924, 27],
            [1671376347, 36],
          ];
      assert.deepEqual(unpack(result.url), {
        type: a ? "Amethyst Ring" : "Ruby Ring",
        status: { option: "available" },
        filters: {
          type_filters: {
            filters: {
              category: { option: "accessory.ring" },
              rarity: { option: "nonunique" },
            },
          },
        },
        stats: [
          {
            type: "and",
            filters: data.map(([id, min]) => ({
              id: "explicit.stat_" + id,
              value: { min },
            })),
          },
        ],
      });
      const p = prepare(
        bind(await decode(buildCode), index, a ? 3 : 1, "ring1"),
        catalog[g],
      );
      assert.deepEqual(
        p.rows
          .filter((_, i) => !p.settings.rows[i].use)
          .map((r) => r.choices[0].id),
        a
          ? [
              "implicit.stat_2923486259",
              "explicit.stat_3489782002",
              "crafted.stat_1050105434",
              "crafted.stat_472520716",
            ]
          : ["implicit.stat_3372524247", "explicit.stat_1754445556"],
      );
      if (!a) assert.equal(p.rows[1].choices[0].roll, 19);
    },
  );
  test(g + " all fixed slots and every available set", async () => {
    const b = await decode(buildCode);
    for (const [j, key] of Object.keys(slots[g]).entries()) {
      if (!fixed[g][j]) {
        assert.throws(() => bind(b, 0, 1, key));
        continue;
      }
      assert.equal(bind(b, index, b.sets.length, key).itemId, fixed[g][j]);
      for (let i = 0; i < b.sets.length; i++) {
        const p = prepare(bind(b, i, b.sets.length, key), catalog[g]);
        assert(p.base);
        assert.equal(
          unpack(await tradeURL(p, "Standard", p.settings)).type,
          p.base,
        );
      }
    }
    if (a) {
      assert.deepEqual(
        b.sets.map((s) => s.id),
        [2, 1, 3],
      );
      assert.deepEqual(
        ["ring1", "ring2"].map((k) => bind(b, 0, 3, k).itemId),
        [16, 22],
      );
      assert.throws(() => bind(b, 1, 2, "ring1"));
    }
    assert.throws(() => bind(b, index, b.sets.length, "socket"));
  });
  test(g + " manual ordinary-affix labels on 25 distinct bases", async () => {
    const cases = [
      [
        "Ring 1",
        "Iron Ring|Ruby Ring|Gold Ring|Topaz Ring|Sapphire Ring|Amethyst Ring",
      ],
      ["Amulet", "Amber Amulet|Gold Amulet|Jade Amulet|Lapis Amulet"],
      ["Belt", a ? "Heavy Belt|Leather Belt" : "Heavy Belt|Utility Belt"],
      ["Helmet", a ? "Iron Hat|Leather Cap" : "Viper Cap|Felt Cap"],
      ["Body Armour", a ? "Simple Robe|Plate Vest" : "Slipstrike Vest"],
      ["Gloves", a ? "Rawhide Gloves" : "Commander Gauntlets|Plate Gauntlets"],
      [
        "Boots",
        a
          ? "Iron Greaves|Rawhide Boots|Chain Boots"
          : "Iron Greaves|Rawhide Boots|Cinched Boots",
      ],
      [
        "Weapon 1",
        a
          ? "Crude Bow|Short Bow|Rusted Sword|Driftwood Club|Driftwood Wand"
          : "Crude Bow|Cannonade Crossbow|Wooden Club|Sanctuary Sword|Omen Sceptre",
      ],
    ];
    const ordinary = [
      ["+80 to maximum Life", 3299347043],
      ["+25% to Fire Resistance", 3372524247],
      ["+30% to Lightning Resistance", 1671376347],
      ["+35% to Cold Resistance", 4220027924],
      ["+19 to Strength", 4080418644],
      ["+24 to Dexterity", 3261801346],
    ];
    let total = 0,
      correct = 0,
      review = 0,
      items = 0;
    for (const [slot, bases] of cases)
      for (const base of bases.split("|")) {
        const labels =
          slot === "Weapon 1"
            ? [
                ["15% increased Attack Speed", 210067635],
                ["+19 to Strength", 4080418644],
              ]
            : slot === "Boots"
              ? [
                  ...ordinary.slice(0, 3),
                  ["25% increased Movement Speed", 2250533757],
                ]
              : ordinary.slice(items % 3, (items % 3) + 4);
        const content = rare(labels.map((x) => x[0]).join("\n"), base);
        const root = a ? "PathOfBuilding" : "PathOfBuilding2";
        const b = await decode(
          code(
            "<" +
              root +
              '><Items><Item id="7">' +
              content +
              '</Item><ItemSet id="1"><Slot name="' +
              slot +
              '" itemId="7"/></ItemSet></Items></' +
              root +
              ">",
          ),
        );
        const gear = bind(
          b,
          0,
          1,
          Object.keys(slots[g]).find((k) => slots[g][k] === slot),
        );
        const p = prepare(gear, catalog[g]);
        assert.equal(p.base, base);
        items++;
        if (p.reasons.length) review++;
        const filters = unpack(await tradeURL(p, "Standard", p.settings))
          .stats[0].filters;
        for (const [i, [, expected]] of labels.entries()) {
          total++;
          const id = "explicit.stat_" + expected;
          if (p.rows[i].choices.length === 1) {
            assert.equal(p.rows[i].choices[0].id, id);
            if (filters.some((f) => f.id === id)) correct++;
          }
        }
      }
    console.log(g, { items, total, correct, review });
    assert.equal(items, 25);
    assert.equal(correct, total);
  });
}
test("Greentusk exact empty array and bare unique", async () => {
  const p = demo(
    "poe2",
    "Rarity: Unique\nGreentusk\nSanctuary Sword\nImplicits: 0",
    "Weapon 1",
  );
  assert.deepEqual(unpack(await tradeURL(p, "Standard", p.settings)), {
    status: { option: "available" },
    type: "Sanctuary Sword",
    name: "Greentusk",
    stats: [{ type: "and", filters: [] }],
  });
});
test("no cross-game redirect", async () => {
  const r = await adapter({
    buildCode: code(xml("poe2")),
    gearIndex: 0,
    slotClass: "weapon1",
    target: "poe1",
    league: "Standard",
  });
  assert.deepEqual(r, { state: "review", target: "poe1", itemId: 16 });
});
test("additive life before floor and separate fracture, craft, rune", () => {
  assert.deepEqual(get(p1("+100 to maximum Life\n+50 to maximum Life")), [
    { id: "explicit.stat_3299347043", value: { min: 135 } },
  ]);
  const p = p2(
    "{enchant}{rune}+20% to Fire Resistance\n+12% to Fire Resistance\n{fractured}+25% to Fire Resistance\n+32% to Fire Resistance",
    2,
  );
  assert.deepEqual(
    p.rows.map((r) => r.choices[0].id.split(".")[0]),
    ["rune", "implicit", "fractured", "explicit"],
  );
  assert.equal(
    p1("{crafted}+36 to maximum Mana").rows[0].choices[0].id,
    "crafted.stat_1050105434",
  );
});
test("class lines, variants, flags, disabled and unknown", () => {
  const p = demo(
    "poe1",
    "Rarity: Rare\nX\nRuby Ring\nSelected Variant: 2\nImplicits: 2\nRequires Class Witch\n{variant:1}+2% to Fire Resistance\n{variant:2}+12% to Fire Resistance\n{disabled}+42 to Strength\n{custom}+8 to Dexterity\n{other}test\n+94(90-99) to maximum Life\nCorrupted\nFoil",
  );
  assert.equal(p.rows[1].kind, "implicit");
  assert.equal(p.rows.filter((r) => r.review).length, 2);
  assert.deepEqual(get(p), [
    { id: "implicit.stat_3372524247", value: { min: 10 } },
    { id: "explicit.stat_3299347043", value: { min: 84 } },
  ]);
  assert.equal(
    p1("{range:0.5}+(10-20) to maximum Life").rows[0].choices[0].roll,
    15,
  );
  assert.equal(
    p1("{modGroup:1}Effect\n{modGroup:1}continued\n+5 to Strength", 1).rows[1]
      .kind,
    "explicit",
  );
});
test("local, global, decimal, inverse, discrete and presence-only", () => {
  assert.equal(
    get(p1("10% increased Attack Speed"))[0].id,
    "explicit.stat_681332047",
  );
  assert.equal(
    get(
      demo(
        "poe1",
        rare("10% increased Global Attack Speed", "Short Bow"),
        "Weapon 1",
      ),
    )[0].id,
    "explicit.stat_681332047",
  );
  assert.equal(get(p1("Regenerate 19.3 Life per second"))[0].value.min, 17.3);
  assert.equal(get(p1("67% reduced Damage taken"))[0].value.max, -67);
  assert.equal(
    get(
      demo(
        "poe2",
        rare("+2 to Level of all Attack Skills", "Cannonade Crossbow"),
        "Weapon 1",
      ),
    )[0].value.min,
    2,
  );
  assert.deepEqual(
    get(
      demo(
        "poe2",
        "Rarity: Magic\nUltimate Life Flask\nImplicits: 0\nInstant Recovery",
        "Flask 1",
      ),
    ),
    [{ id: "explicit.stat_1526933524" }],
  );
});
test("option encodings and compound review", () => {
  assert.deepEqual(
    get(
      demo(
        "poe1",
        rare("{enchant}Allocates Charisma", "Amber Amulet", 1),
        "Amulet",
      ),
    ),
    [{ id: "enchant.stat_2954116742", value: { option: 6799 } }],
  );
  const p = demo(
    "poe2",
    rare("{enchant}Allocates Abasement", "Amber Amulet", 1),
    "Amulet",
  );
  assert(p.reasons.length);
  assert.equal(p.rows[0].choices[0].id, "enchant.stat_2954116742|7338");
});
test("bounds, custom, pinned base, statuses and league escaping", async () => {
  const p = demo("poe1", rare("+98 to maximum Life"), "Ring 1", "Strict");
  assert.equal(get(p)[0].value.min, 98);
  p.settings.rows[0] = { use: true, pin: true, index: 0, max: 145, min: 60 };
  p.settings.lock = false;
  const u = await tradeURL(p, "New League", p.settings);
  assert.match(u, /\/New%20League\/[\w-]+$/);
  assert.equal(unpack(u).type, undefined);
  assert.deepEqual(unpack(u).stats[0].filters[0].value, { max: 145, min: 60 });
  p.settings.pinBase = true;
  assert.throws(() => get(p));
  p.settings.pinBase = false;
  p.settings.rows[0].min = Infinity;
  assert.throws(() => get(p));
  for (const s of [
    "",
    "..",
    ".",
    "x/y",
    "x\\y",
    "a%20b",
    "x?",
    "x#",
    "\u202efoo",
    "x".repeat(81),
  ])
    assert.throws(() => leagueName(s));
});
test("malformed code, unsafe XML, huge inflation, conflicting IDs and limits fail closed", async () => {
  for (const s of [
    "x",
    "+=",
    "a===",
    "!!!",
    code("<!DOCTYPE a><a/>"),
    code("<html/>"),
    code(
      '<PathOfBuilding><Items><Item id="2"/><Item id="2"/></Items></PathOfBuilding>',
    ),
    code(" ".repeat(13 * 1024 * 1024)),
  ])
    await assert.rejects(decode(s));
  assert.throws(() => p1("foo\n".repeat(257)));
});
test("offline fixtures exclude exported identifiers", () => {
  for (const g of games) assert(!xml(g).includes("Unique ID:"));
});
if (fs.existsSync("tests/Pobb-Trade-Checks.mjs"))
  (await import("./Pobb-Trade-Checks.mjs")).registerCandidateTests(adapter);
