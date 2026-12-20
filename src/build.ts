export type Game = "poe1" | "poe2";
export const games: Game[] = ["poe1", "poe2"];
export const label = (g: Game) => (g === "poe1" ? "PoE" : "PoE2");
const shared: Record<string, string> = {
  weapon1: "Weapon 1",
  weapon2: "Weapon 2",
  helmet: "Helmet",
  body_armour: "Body Armour",
  gloves: "Gloves",
  boots: "Boots",
  amulet: "Amulet",
  belt: "Belt",
  ring1: "Ring 1",
  ring2: "Ring 2",
  flask1: "Flask 1",
};
export const slots = {
  poe1: {
    ...shared,
    flask2: "Flask 2",
    flask3: "Flask 3",
    flask4: "Flask 4",
    flask5: "Flask 5",
  } as Record<string, string>,
  poe2: {
    ...shared,
    flask2: "Charm 1",
    flask3: "Charm 2",
    flask4: "Charm 3",
    flask5: "Flask 2",
  } as Record<string, string>,
};
export function check(
  value: unknown,
  message = "Invalid search settings.",
): asserts value {
  if (!value) throw Error(message);
}
const positive = (s: string | null) => {
  check(
    s && /^\d{1,12}$/.test(s) && Number(s) > 0,
    "This build has an invalid gear identifier.",
  );
  return Number(s);
};
export type Gear = {
  source: Game;
  slot: string;
  itemId: number;
  setId: number;
  text: string;
  legacy: boolean;
};
type SetInfo = { id: number; title: string; items: Map<string, number> };
export type Build = {
  source: Game;
  sets: SetInfo[];
  items: Map<number, { text: string; legacy: boolean }>;
};
export async function decode(input: string): Promise<Build> {
  const code = input.trim();
  check(
    code.length <= 2097152 &&
      /^[\w-]+={0,2}$/.test(code) &&
      code.length % 4 !== 1 &&
      (!code.includes("=") || code.length % 4 === 0),
    "The build code is invalid or too large.",
  );
  let bytes: Uint8Array;
  try {
    const s = atob(code.replaceAll("-", "+").replaceAll("_", "/"));
    const stream = new Blob([Uint8Array.from(s, (c) => c.charCodeAt(0))])
      .stream()
      .pipeThrough(new DecompressionStream("deflate"))
      .getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { value, done } = await stream.read();
      if (done) break;
      size += value.length;
      if (size > 12582912) {
        await stream.cancel();
        throw Error();
      }
      chunks.push(value);
    }
    bytes = new Uint8Array(size);
    let i = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, i);
      i += chunk.length;
    }
  } catch {
    throw Error("This export is damaged or exceeds the 12 MiB limit.");
  }
  let xml: string;
  try {
    xml = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    xml = new TextDecoder("windows-1252").decode(bytes);
  }
  check(
    !/<!\s*(doctype|entity)|<\?xml-stylesheet/i.test(xml),
    "Unsupported XML declarations.",
  );
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const root = doc.documentElement;
  check(
    root &&
      !root.namespaceURI &&
      !doc.getElementsByTagName("parsererror").length &&
      ["PathOfBuilding", "PathOfBuilding2"].includes(root.tagName),
    "This is not a supported Path of Building export.",
  );
  const source = root.tagName === "PathOfBuilding" ? "poe1" : "poe2";
  const direct = (n: Element, t: string) =>
    Array.from(n.children).filter((x) => x.tagName === t && !x.namespaceURI);
  const containers = direct(root, "Items");
  check(containers.length === 1, "Cannot identify the inventory.");
  const box = containers[0];
  const items: Build["items"] = new Map();
  for (const item of direct(box, "Item")) {
    const id = positive(item.getAttribute("id"));
    const text = Array.from(item.childNodes)
      .filter((n) => [3, 4].includes(n.nodeType))
      .map((n) => n.textContent)
      .join("")
      .trim();
    check(
      !items.has(id) &&
        items.size < 2048 &&
        text.length <= 65536 &&
        new TextEncoder().encode(text).length <= 65536,
      "Duplicate item or gear size limit exceeded.",
    );
    items.set(id, { text, legacy: direct(item, "ModRange").length > 0 });
  }
  const ids = new Set<number>();
  const sets = direct(box, "ItemSet").map((node, index) => {
    const id = positive(node.getAttribute("id"));
    check(!ids.has(id), "Duplicate gear set.");
    ids.add(id);
    const set: SetInfo = {
      id,
      title: node.getAttribute("title")?.slice(0, 120) || "Set " + (index + 1),
      items: new Map(),
    };
    for (const slot of direct(node, "Slot")) {
      const name = slot.getAttribute("name") || "";
      check(!set.items.has(name), "Duplicate slot in this gear set.");
      const ref = slot.getAttribute("itemId");
      set.items.set(name, !ref || ref === "0" ? 0 : positive(ref));
    }
    return set;
  });
  check(
    sets.length && sets.length <= 256,
    "This build has no supported gear sets.",
  );
  return { source, sets, items };
}
export function bind(
  build: Build,
  index: number,
  count: number,
  key: string,
): Gear {
  const { source, sets, items } = build;
  check(
    (count === sets.length || (!count && sets.length === 1)) &&
      sets[index] &&
      Object.hasOwn(slots[source], key),
    "Check the selected gear set and try again.",
  );
  const set = sets[index],
    slot = slots[source][key];
  const itemId = set.items.get(slot),
    item = itemId && items.get(itemId);
  check(
    itemId && item && item.text,
    "No equipped item was found for this slot.",
  );
  return { source, slot, itemId, setId: set.id, ...item };
}
