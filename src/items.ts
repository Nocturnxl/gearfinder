import { check, type Gear } from "./build";
export function norm(s: string) {
  return s
    .normalize("NFC")
    .replace(/\^(?:x[0-9a-f]{6}|\d)/gi, "")
    .replace(/[−–]/g, "-")
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}
export type RecordLine = {
  raw: string;
  text: string;
  lines: number[];
  tags: Record<string, string>;
  kind: string;
  inactive: boolean;
  warning: string;
};
const sources = [
  "rune",
  "enchant",
  "scourge",
  "implicit",
  "fractured",
  "crafted",
  "desecrated",
  "crucible",
  "explicit",
  "veiled",
  "imbued",
];
const known = new Set([
  ...sources,
  "tags",
  "variant",
  "modgroup",
  "range",
  "disabled",
  "group",
  "version",
  "global",
  "local",
]);
function resolveRange(text: string, tag: string) {
  let unknown = false;
  text = text.replace(/(\d)\([+-]?\d+(?:\.\d+)?-[+-]?\d+(?:\.\d+)?\)/g, "$1");
  text = text.replace(
    /\(([+-]?\d+(?:\.\d+)?)-([+-]?\d+(?:\.\d+)?)\)/g,
    (_, a: string, b: string) => {
      const precision = Math.max(
        ...[a, b].map((v) => v.split(".")[1]?.length || 0),
      );
      const t = Number(tag);
      if (
        !tag ||
        !(t >= 0 && t <= 1) ||
        precision > 3 ||
        Number(a) > Number(b)
      ) {
        unknown = true;
        return "0";
      }
      const scale = 10 ** precision;
      const lo = Math.round(+a * scale),
        hi = Math.round(+b * scale);
      return String(Math.round(lo + (hi - lo) * t + 1e-9) / scale);
    },
  );
  return { text, unknown };
}
export function parse(gear: Gear) {
  const lines = gear.text
    .split(/\r?\n/)
    .map((s, i) => ({ raw: s.trim(), s: norm(s), n: i + 1 }))
    .filter((l) => l.s);
  check(
    lines.length <= 1024 && lines.every((l) => l.raw.length <= 4096),
    "Item exceeds the supported length.",
  );
  const rarity = lines
    .shift()
    ?.s.match(/^Rarity:\s*(normal|magic|rare|unique|relic)$/i)?.[1]
    .toLowerCase();
  check(rarity, "Missing or unsupported rarity.");
  const unique = ["unique", "relic"].includes(rarity);
  const name = unique || rarity === "rare" ? lines.shift()?.s : "";
  const base = lines.shift()?.s;
  check(
    base && base.length <= 256 && name !== undefined && name.length <= 256,
    "Missing item name or base.",
  );
  const properties: Record<string, string[]> = Object.create(null),
    flags: string[] = [],
    records: RecordLine[] = [];
  let count = -1;
  for (const { s, raw, n } of lines) {
    const header = s.match(/^([^:{}]+):\s*(.*)$/);
    if (/^Implicits:/i.test(s)) {
      check(
        count < 0 && /^Implicits:\s*\d{1,3}$/i.test(s) && !records.length,
        "Invalid implicit count.",
      );
      count = Number(s.split(":")[1]);
      continue;
    }
    if (header && count < 0 && !records.length) {
      (properties[header[1].toLowerCase()] ??= []).push(header[2]);
      continue;
    }
    if (
      /^(?:Corrupted|Mirrored|Split|Foil|Unidentified|Synthesised|Foulborn|Fractured|(?:Searing Exarch|Eater of Worlds|Shaper|Elder|Hunter|Redeemer|Warlord|Crusader) Item|[A-Za-z]+ Influenced|Doubled)$/i.test(
        s,
      )
    ) {
      flags.push(s.toLowerCase());
      continue;
    }
    let text = s;
    const tags: Record<string, string> = Object.create(null);
    let warning = "";
    while (text.startsWith("{")) {
      const m = text.match(/^\{([^{}:]+)(?::([^{}]*))?\}\s*/);
      if (!m) break;
      const k = m[1].toLowerCase();
      if (!known.has(k)) warning = "Unsupported annotation • " + k;
      tags[k] = m[2] ?? "true";
      text = text.slice(m[0].length);
    }
    if (/^Requires Class\b/i.test(text)) {
      (properties.class ??= []).push(text);
      continue;
    }
    const prev = records.at(-1);
    if (
      prev &&
      tags.modgroup &&
      prev.tags.modgroup === tags.modgroup &&
      prev.tags.variant === tags.variant &&
      prev.tags.disabled === tags.disabled
    ) {
      prev.raw += "\n" + raw;
      prev.lines.push(n);
      prev.text += " " + text;
      prev.warning = "Grouped modifier • verify both effects";
      continue;
    }
    const counted = records.length < count;
    const kinds = sources.filter((k) => tags[k]);
    const kind = tags.rune
      ? "rune"
      : counted && tags.crafted
        ? "enchant"
        : kinds[0] || (counted ? "implicit" : "explicit");
    if (kinds.length > 1 && !tags.rune) warning = "Mixed modifier sources";
    let inactive = !!tags.disabled;
    for (const tag of ["variant", "group"]) {
      if (!tags[tag]) continue;
      const keys = Object.keys(properties).filter((k) =>
        tag === "group"
          ? k === "selected variant group"
          : /^selected (alt )?variant(s| two| three| four| five)?$/.test(k),
      );
      const active = keys.flatMap((k) =>
        properties[k].flatMap((v) => v.split(/,\s*/)),
      );
      if (!active.length || !/^\d+(,\s*\d+)*$/.test(tags[tag]))
        warning = "Check active variant";
      else if (!tags[tag].split(/,\s*/).some((v) => active.includes(v)))
        inactive = true;
    }
    const range = resolveRange(text, tags.range);
    if (range.unknown || (gear.legacy && /\(/.test(text)))
      warning = "Unresolved roll • presence only";
    if (tags.version || /^Bonded\b/i.test(text))
      warning = "Conditional effect • verify applicability";
    records.push({
      raw,
      text: range.text,
      lines: [n],
      kind,
      tags,
      inactive,
      warning,
    });
    check(records.length <= 256, "More than 256 modifiers.");
  }
  check(count <= records.length, "Incomplete implicit block.");
  return { rarity, unique, name, base, properties, flags, records };
}
