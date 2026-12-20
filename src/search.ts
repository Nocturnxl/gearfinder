import { check, games, type Game, type Gear } from "./build";
import { parse } from "./items";
import { type Catalog, type Candidate } from "./catalog";
export type Preset = "Similar" | "Strict" | "Custom";
export type Edit = {
  use: boolean;
  pin: boolean;
  index: number;
  min?: number;
  max?: number;
};
export type Settings = {
  lock: boolean;
  pinBase: boolean;
  status: "available" | "online" | "any";
  rarity: "nonunique" | "rare" | "normal" | "magic" | "any";
  rows: Edit[];
};
export type Row = {
  raw: string;
  kind: string;
  lines: number[];
  choices: Candidate[];
  reason: string;
  priority: number;
  review: boolean;
};
export type Plan = {
  target: Game;
  preset: Preset;
  version: string;
  base?: string;
  category?: string;
  name?: string;
  foulborn: boolean;
  rows: Row[];
  settings: Settings;
  reasons: string[];
};
const flags = [
  "Corrupted",
  "Mirrored",
  "Foil",
  "Foulborn",
  "Synthesised",
  "Unidentified",
];
function rank(c: Candidate, category = "") {
  const s = c.meaning.toLowerCase();
  if (
    /level of|levels? to|allocates|to (all )?.*skills?$/.test(s) ||
    (category === "armour.boots" && s.includes("movement speed"))
  )
    return 1;
  if (
    category.startsWith("weapon.") &&
    /physical damage|attack speed|critical|spell damage|adds #/.test(s)
  )
    return 2;
  if (
    /to maximum life/.test(s) ||
    (category.startsWith("armour.") && /armour|evasion|energy shield/.test(s))
  )
    return 3;
  const index = [
    "chaos resistance",
    "fire resistance",
    "cold resistance",
    "lightning resistance",
    "strength",
    "dexterity",
    "intelligence",
  ].findIndex((k) => s.endsWith(k));
  return index < 0 ? 20 : index + 4;
}
export function bound(c: Candidate, strict: boolean) {
  const v = c.roll;
  if (v === undefined || c.warning?.startsWith("Check direction")) return {};
  if (c.reverse) return { max: v };
  if (
    strict ||
    v <= 0 ||
    /level|socket|charge[s]? maximum|maximum number|additional|limit|projectile[s]?$|arrow[s]?$/i.test(
      c.meaning,
    )
  )
    return { min: v };
  const decimals = Math.min(6, String(v).split(".")[1]?.length || 0),
    scale = 10 ** decimals;
  return {
    min: Math.min(
      v,
      Math.max(1, Math.floor((Math.round(v * scale) * 9) / 10)) / scale,
    ),
  };
}
export function prepare(
  gear: Gear,
  cat: Catalog,
  preset: Preset = "Similar",
): Plan {
  const item = parse(gear),
    target = cat.data.game;
  const foulborn =
    /^Foulborn /i.test(item.name) || item.flags.includes("foulborn");
  const { base, category, name } = cat.identity(
    item.base,
    item.rarity === "magic",
    gear.slot,
    item.unique ? item.name.replace(/^Foulborn /i, "") : "",
  );
  const reasons: string[] = [];
  if (target !== gear.source)
    reasons.push("Different game. Check the matches for this destination.");
  if (!base)
    reasons.push("No verified base for this slot in the selected game.");
  if (item.unique && !name)
    reasons.push("Unique name unavailable. Check any remaining filters.");
  if (
    item.unique &&
    (Object.keys(item.properties).some((k) => /variant|rune/.test(k)) ||
      item.rarity === "relic" ||
      /watcher's eye|timeless|forbidden (flame|flesh)|megalomaniac|rite of passage|heart of the well/i.test(
        item.name,
      ))
  )
    reasons.push("Check variant and randomized effects.");
  for (const f of flags)
    if (item.flags.includes(f.toLowerCase()))
      reasons.push(f + " gear • check identity and modifiers.");
  if (foulborn) reasons.push("Check the Foulborn variant.");
  const rows: Row[] = [];
  const sums = new Map<string, Row>();
  const grouped = new Set<string>();
  for (const r of item.records) {
    const choices = cat.match(r, category),
      c = choices[0];
    const material =
      ["fractured", "enchant", "scourge", "desecrated", "crucible"].includes(
        r.kind,
      ) ||
      (r.kind === "implicit" &&
        item.flags.some((f) =>
          [
            "corrupted",
            "synthesised",
            "searing exarch item",
            "eater of worlds item",
          ].includes(f),
        ));
    const inherent =
      item.unique &&
      name &&
      !material &&
      !/while affected by|allocates|bonded|possessed by/i.test(r.text) &&
      !r.tags.custom;
    let reason = r.inactive
      ? "Inactive modifier"
      : r.warning ||
        (!choices.length
          ? "No supported match"
          : choices.length > 1
            ? "Choose the intended meaning"
            : c.warning || "");
    if (inherent && !r.inactive && !r.warning && preset !== "Strict")
      reason = "Unique identity covers inherent rolls";
    const review =
      !r.inactive && !!reason && !reason.startsWith("Unique identity");
    let priority = 100;
    if (c && !r.inactive && !review) {
      if (preset === "Strict") priority = rank(c, category);
      else if (material) priority = 0;
      else if (!item.unique && r.kind === "explicit")
        priority = rank(c, category);
    }
    if (!reason && priority === 100) reason = "Optional " + r.kind + " effect";
    const row: Row = {
      raw: r.raw,
      kind: r.kind,
      lines: r.lines,
      choices,
      priority,
      reason,
      review,
    };
    if (
      c &&
      choices.length === 1 &&
      !review &&
      c.roll !== undefined &&
      /^(?:\+?# to (?:maximum (?:life|mana|energy shield)|strength|dexterity|intelligence)|\+?#% to (?:fire|cold|lightning|chaos) resistance)(?: \(Local\))?$/i.test(
        c.meaning,
      )
    ) {
      const key = c.id + " " + c.meaning;
      const prev = sums.get(key);
      if (prev && !r.tags.modgroup && !grouped.has(key)) {
        prev.choices[0].roll = Number(
          (prev.choices[0].roll! + c.roll).toFixed(6),
        );
        prev.raw += "\n+ " + r.raw;
        prev.lines.push(...r.lines);
        continue;
      }
      if (r.tags.modgroup) grouped.add(key);
      sums.set(key, row);
    }
    rows.push(row);
  }
  const ordered = rows
    .filter((r) => r.priority < 100)
    .sort((a, b) => a.priority - b.priority);
  const enabled = new Set(preset === "Strict" ? ordered : ordered.slice(0, 4));
  if (ordered.filter((r) => !r.priority).length > 4)
    reasons.push("Choose which distinguishing effects to keep.");
  if (rows.some((r) => r.review))
    reasons.push("Check flagged modifiers. Unchecked rows will be omitted.");
  if (!enabled.size && !name && item.rarity !== "normal")
    reasons.push("Confirm a search without modifier requirements.");
  const settings: Settings = {
    lock: !!base,
    pinBase: false,
    status: "available",
    rarity: item.unique ? "any" : "nonunique",
    rows: rows.map((r) => {
      if (!enabled.has(r) && !r.reason)
        r.reason = "Optional • below the first four";
      return {
        use: enabled.has(r),
        index: 0,
        pin: false,
        ...(r.choices.length ? bound(r.choices[0], preset === "Strict") : {}),
      };
    }),
  };
  return {
    target,
    preset,
    version: cat.data.rev,
    base,
    category,
    name,
    foulborn: foulborn && !!name && target === "poe1",
    reasons,
    rows,
    settings,
  };
}
export function leagueName(s: string) {
  check(typeof s === "string" && s.length <= 200, "Enter a league name.");
  const league = s.trim().normalize("NFC");
  check(
    league &&
      Array.from(league).length <= 80 &&
      !/^(?:\.|\.\.)$|[\\/%?#\p{Cc}\p{Cf}\p{Cs}]/u.test(league),
    "Use a plain league name of up to 80 characters.",
  );
  return league;
}
type Filter = {
  id: string;
  value?: { min?: number; max?: number } | { option: number | string };
};
type Query = {
  status: { option: string };
  type?: string;
  name?: string;
  stats: [{ type: "and"; filters: Filter[] }];
  filters?: {
    type_filters?: {
      filters: { category: { option: string }; rarity?: { option: string } };
    };
    misc_filters?: { filters: { foulborn_item: { option: "true" } } };
  };
};
export function query(plan: Plan, s: Settings): Query {
  check(
    s &&
      typeof s.lock === "boolean" &&
      typeof s.pinBase === "boolean" &&
      (!s.pinBase || s.lock) &&
      (!s.lock || plan.base) &&
      ["available", "any", "online"].includes(s.status) &&
      ["nonunique", "rare", "magic", "normal", "any"].includes(s.rarity) &&
      Array.isArray(s.rows) &&
      s.rows.length === plan.rows.length,
  );
  const q: Query = {
    status: { option: s.status },
    stats: [{ type: "and", filters: [] }],
  };
  if (s.lock && plan.base) q.type = plan.base;
  if (plan.name) {
    q.name = plan.name;
    if (plan.foulborn)
      q.filters = {
        misc_filters: { filters: { foulborn_item: { option: "true" } } },
      };
  } else if (plan.category) {
    q.filters = {
      type_filters: {
        filters: {
          category: { option: plan.category },
          ...(s.rarity === "any" ? {} : { rarity: { option: s.rarity } }),
        },
      },
    };
  }
  const seen = new Set<string>();
  for (const { row, i } of plan.rows
    .map((row, i) => ({ row, i }))
    .sort((a, b) => a.row.priority - b.row.priority)) {
    const e = s.rows[i];
    check(
      e &&
        typeof e.use === "boolean" &&
        typeof e.pin === "boolean" &&
        (!e.pin || e.use) &&
        Number.isInteger(e.index),
    );
    if (!e.use) continue;
    const c = row.choices[e.index];
    check(c, "Choose a supported modifier.");
    const filter: Filter = { id: c.id };
    const k = c.id + ":" + c.option;
    check(!seen.has(k), "Duplicate modifier. Choose only one matching effect.");
    seen.add(k);
    if (c.numeric) {
      const { min, max } = e;
      for (const v of [min, max])
        check(
          v === undefined || (Number.isFinite(v) && Math.abs(v) <= 1e9),
          "Use a finite numeric bound.",
        );
      check(
        min === undefined || max === undefined || min <= max,
        "A minimum exceeds its maximum.",
      );
      if (min !== undefined || max !== undefined)
        filter.value = {
          ...(min !== undefined ? { min } : {}),
          ...(max !== undefined ? { max } : {}),
        };
    } else {
      check(e.min === undefined && e.max === undefined);
      if (c.option !== undefined) filter.value = { option: c.option };
    }
    q.stats[0].filters.push(filter);
  }
  check(
    q.name || q.type || q.filters?.type_filters || q.stats[0].filters.length,
    "No supported identity or filters. Choose another game or open a blank search.",
  );
  return q;
}
const routes = {
  poe1: "https://www.pathofexile.com/trade/search/",
  poe2: "https://pathofexile2.com/trade/search/poe2/",
};
export async function tradeURL(
  plan: Plan,
  league: string,
  s: Settings,
  blank = false,
) {
  check(games.includes(plan.target));
  const prefix = routes[plan.target] + encodeURIComponent(leagueName(league));
  if (blank) return prefix;
  const bytes = new TextEncoder().encode(JSON.stringify(query(plan, s)));
  check(bytes.length <= 65536, "Remove some filters to shorten the search.");
  const zip = new Blob([bytes])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const data = new Uint8Array(await new Response(zip).arrayBuffer());
  let bin = "";
  for (const b of data) bin += String.fromCharCode(b);
  const token = btoa(bin)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
  const url = new URL(prefix + "/" + token);
  check(
    url.href.length <= 8192,
    "Search link too long. Remove some modifiers.",
  );
  check(
    url.href === prefix + "/" + token &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password &&
      url.origin === new URL(routes[plan.target]).origin &&
      url.pathname.split("/").length ===
        new URL(routes[plan.target]).pathname.split("/").length + 1,
  );
  return url.href;
}
