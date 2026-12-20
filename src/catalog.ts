import { norm, type RecordLine } from "./items";
import type { Game } from "./build";
type Stat = {
  raw: string;
  id: string;
  template: string;
  label: string;
  option?: string | number;
};
type Base = { category: string; family: string };
type Data = {
  game: Game;
  rev: string;
  bases: Record<string, Base>;
  uniques: Record<string, string[]>;
  stats: Stat[];
};
type Entry = Stat & { local: boolean; pattern: string; re?: RegExp };
export type Candidate = {
  id: string;
  meaning: string;
  roll?: number;
  option?: string | number;
  numeric: boolean;
  reverse: boolean;
  warning?: string;
};
const lower = (s: string) => norm(s).toLowerCase();
function key(s: string) {
  return s.match(/[a-z]{2,}/)?.[0] || "";
}
function compile(pattern: string) {
  const chunks = pattern.replaceAll("+#", "#").split("#");
  return new RegExp(
    "^" +
      chunks
        .map((s) => s.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&"))
        .join("([+-]?\\d{1,9}(?:\\.\\d{1,5})?)") +
      "$",
  );
}
const eligible = (f: string, slot: string) => {
  if (slot.startsWith("Weapon"))
    return ![
      "Ring",
      "Helmet",
      "Gloves",
      "Body Armour",
      "Belt",
      "Boots",
      "Amulet",
      "Jewel",
      "Flask",
      "Charm",
    ].includes(f);
  return slot.replace(/ \d+$/, "") === f;
};
export class Catalog {
  private index = new Map<string, Entry[]>();
  private bases = new Map<string, string>();
  private names = new Map<string, string>();
  constructor(readonly data: Data) {
    for (const name of Object.keys(data.bases))
      this.bases.set(lower(name), name);
    for (const name of Object.keys(data.uniques))
      this.names.set(lower(name), name);
    for (const stat of data.stats) {
      const local = / \(Local\)$/i.test(stat.template);
      const pattern = lower(stat.template).replace(/ \(local\)$/, "");
      const k = stat.raw.split(".")[0] + ":" + key(pattern);
      if (!this.index.has(k)) this.index.set(k, []);
      this.index.get(k)!.push({ ...stat, local, pattern });
    }
  }
  identity(input: string, magic: boolean, slot: string, unique: string) {
    const s = lower(input),
      matches: string[] = [];
    if (magic) {
      for (const [k, v] of this.bases) {
        if (
          (" " + s + " ").includes(" " + k + " ") &&
          eligible(this.data.bases[v].family, slot)
        )
          matches.push(v);
      }
      matches.sort((a, b) => b.length - a.length);
    } else {
      const b = this.bases.get(s);
      if (b && eligible(this.data.bases[b].family, slot)) matches.push(b);
    }
    const base =
      matches[0]?.length === matches[1]?.length ? undefined : matches[0];
    const name = this.names.get(lower(unique));
    return {
      base,
      category: base ? this.data.bases[base].category : undefined,
      name:
        base && name && this.data.uniques[name].includes(base)
          ? name
          : undefined,
    };
  }
  match(line: RecordLine, category?: string): Candidate[] {
    if (
      line.inactive ||
      line.tags.custom ||
      line.warning.startsWith("Unsupported")
    )
      return [];
    const source = lower(line.text);
    const forcedGlobal = line.tags.global || /\bglobal\b/.test(source);
    const weapon = category?.startsWith("weapon.");
    let input = source.replace(
      /increased global (attack speed|critical strike chance)/,
      "increased $1",
    );
    let reverse = false;
    // Signed increased-damage-taken scale only. Other "reduced" lines need their own evidence.
    if (
      this.data.game === "poe1" &&
      /^\d+% reduced damage taken$/.test(input)
    ) {
      reverse = true;
      input = input.replace("reduced", "increased");
    }
    const entries = this.index.get(line.kind + ":" + key(input)) || [];
    const hits: { e: Entry; values: number[] }[] = [];
    for (const e of entries) {
      if (e.pattern === input) hits.push({ e, values: [] });
      else if (e.pattern.includes("#") && e.pattern.split("#").length <= 6) {
        const match = (e.re ??= compile(e.pattern)).exec(input);
        if (match) hits.push({ e, values: match.slice(1).map(Number) });
      }
    }
    const armour =
      category?.startsWith("armour.") && category !== "armour.quiver";
    const local =
      !forcedGlobal &&
      (line.tags.local ||
        (/armour|evasion|energy shield|ward|block/.test(input)
          ? armour
          : weapon));
    const exact = hits.some((h) => !h.values.length);
    const pool = hits.filter((h) => !exact || !h.values.length);
    const hasLocal = pool.some((h) => h.e.local);
    const out = new Map<string, Candidate>();
    for (const { e, values } of pool) {
      if ((e.local && (!local || !category)) || (!e.local && hasLocal && local))
        continue;
      let roll: number | undefined,
        warning = "";
      if (values.length === 1) roll = values[0];
      else if (
        values.length === 2 &&
        /^adds # to # (physical|fire|cold|lightning|chaos) damage( to (attacks|spells))?$/.test(
          e.pattern,
        ) &&
        values[1] >= values[0]
      )
        roll = (values[0] + values[1]) / 2;
      else if (values.length > 1) warning = "Multiple values • presence only";
      if (reverse && roll !== undefined) roll = -roll;
      if (
        !reverse &&
        roll !== undefined &&
        (roll < 0 ||
          /\b(reduced|less|penalty|lose|loses|suffer|taken from|cost of|damage taken$|charges used|requirements|reserved|cannot|instead)\b/.test(
            e.pattern,
          ))
      )
        warning = "Check direction and bound";
      if (line.warning.includes("presence only")) roll = undefined;
      if (e.raw.includes("|") && this.data.game === "poe2")
        warning = "PoE2 option • confirm compound ID";
      if (e.option !== undefined && values.length) continue;
      out.set(e.id + ":" + e.option, {
        id: e.id,
        meaning: e.template,
        option: e.option,
        numeric: values.length > 0,
        roll,
        reverse,
        warning,
      });
    }
    return [...out.values()].slice(0, 12);
  }
}
