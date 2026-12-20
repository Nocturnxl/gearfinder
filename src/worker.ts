import { games, check, slots, type Game, type Gear } from "./build";
import { defaults, revision, type Prefs } from "./prefs";
import { Catalog } from "./catalog";
import {
  prepare,
  tradeURL,
  leagueName,
  type Preset,
  type Settings,
} from "./search";
const local = chrome.storage.local,
  session = chrome.storage.session;
void local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
const catalogs = new Map<Game, Promise<Catalog>>();
async function catalog(g: Game) {
  if (!catalogs.has(g))
    catalogs.set(
      g,
      fetch(chrome.runtime.getURL(g + ".json"))
        .then((r) => r.json())
        .then((d) => {
          check(d.game === g);
          return new Catalog(d);
        }),
    );
  return catalogs.get(g)!;
}
async function prefs() {
  const data = (await local.get("prefs")).prefs as Prefs | undefined;
  const out = { ...defaults };
  if (data) {
    for (const g of games) {
      const v = data[g];
      if (
        v &&
        (data.revision === revision || ["Standard", "Hardcore"].includes(v))
      )
        out[g] = leagueName(v);
    }
    if (data.preset === "Strict") out.preset = "Strict";
  }
  return out;
}
type Message = {
  v: number;
  action: "PREFS" | "SAVE" | "PREPARE" | "OPEN";
  id: string;
  target: Game;
  gear: Gear;
  preset: Preset;
  settings?: Settings;
  league?: string;
  blank?: boolean;
  confirmed?: boolean;
  prefs?: Prefs;
};
const locks = new Set<string>();
async function handle(m: Message, sender: chrome.runtime.MessageSender) {
  check(
    sender.id === chrome.runtime.id &&
      sender.frameId === 0 &&
      sender.documentId &&
      m &&
      m.v === 1,
  );
  const options = sender.url === chrome.runtime.getURL("options.html");
  check(
    options ||
      (sender.tab?.id !== undefined &&
        sender.origin === "https://pobb.in" &&
        new URL(sender.url!).origin === sender.origin),
  );
  if (m.action === "PREFS") return prefs();
  if (options) {
    check(
      m.action === "SAVE" &&
        m.prefs &&
        ["Similar", "Strict"].includes(m.prefs.preset),
    );
    const p = { ...defaults, preset: m.prefs.preset };
    for (const g of games) if (m.prefs[g]) p[g] = leagueName(m.prefs[g]);
    await local.set({ prefs: p });
    return p;
  }
  check(m.action === "PREPARE" || m.action === "OPEN");
  const { target, gear, preset, id } = m;
  check(
    games.includes(target) &&
      typeof id === "string" &&
      /^[0-9a-f-]{36}$/.test(id) &&
      ["Similar", "Strict", "Custom"].includes(preset),
  );
  check(
    gear &&
      games.includes(gear.source) &&
      Object.values(slots[gear.source]).includes(gear.slot) &&
      typeof gear.text === "string" &&
      gear.text.length <= 65536 &&
      typeof gear.legacy === "boolean" &&
      Number.isSafeInteger(gear.itemId) &&
      Number.isSafeInteger(gear.setId),
  );
  const key = "action." + sender.tab!.id + "." + sender.documentId;
  const fingerprint = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify([id, target, preset, gear])),
  );
  const ticket = Array.from(new Uint8Array(fingerprint)).join(".");
  if (m.action === "PREPARE") {
    const plan = prepare(gear, await catalog(target), preset);
    await session.set({ [key]: { ticket, until: Date.now() + 600000 } });
    return plan;
  }
  check(!locks.has(key), "A search is already opening.");
  locks.add(key);
  try {
    const nonce = (await session.get(key))[key] as {
      ticket: string;
      until: number;
    };
    check(
      nonce && nonce.ticket === ticket && nonce.until > Date.now(),
      "This menu expired. Right-click the item again.",
    );
    await session.remove(key);
    const plan = prepare(gear, await catalog(target), preset);
    const league = leagueName(m.league!);
    const saved = await prefs();
    check(
      m.confirmed === true ||
        (!plan.reasons.length &&
          !m.settings &&
          !m.blank &&
          saved[target] === league),
      "Please review these filters first.",
    );
    check(!m.blank || (!plan.base && !plan.name));
    const url = await tradeURL(
      plan,
      league,
      m.settings || plan.settings,
      m.blank === true,
    );
    if (saved[target] !== league)
      await local.set({ prefs: { ...saved, [target]: league } });
    await chrome.tabs.create({
      url,
      active: true,
      windowId: sender.tab!.windowId,
    });
    return true;
  } finally {
    locks.delete(key);
  }
}
chrome.runtime.onMessage.addListener((message, sender, send) => {
  handle(message, sender).then(
    (data) => send({ data }),
    (err) =>
      send({
        error:
          err instanceof Error ? err.message : "Could not complete the search.",
      }),
  );
  return true;
});
chrome.tabs.onRemoved.addListener((tab) => {
  void session
    .getKeys()
    .then((keys) =>
      session.remove(keys.filter((k) => k.startsWith("action." + tab + "."))),
    );
});
