import {
  bind,
  decode,
  check,
  games,
  label,
  slots,
  type Gear,
  type Game,
  type Build,
} from "./build";
import { parse } from "./items";
import { bound, type Plan, type Settings, type Preset } from "./search";
import { type Prefs, leagueField, privacy } from "./prefs";
import { css } from "./style";
function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = "",
  text = "",
) {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  return node;
}
function button(text: string, run: () => void, cls = "") {
  const b = el("button", cls, text);
  b.type = "button";
  b.onclick = (e) => {
    if (e.isTrusted) run();
  };
  return b;
}
function choice(
  list: string[],
  value: string,
  title: string,
  change: (value: string) => void,
) {
  const s = el("select");
  s.setAttribute("aria-label", title);
  for (const v of list) s.add(new Option(v, v));
  s.value = value;
  s.onchange = () => change(s.value);
  return s;
}
function tick(title: string, value: boolean, change: (value: boolean) => void) {
  const l = el("label"),
    i = el("input");
  i.type = "checkbox";
  i.checked = value;
  i.onchange = () => change(i.checked);
  l.append(i, title);
  return l;
}
const host = el("div");
const root = host.attachShadow({ mode: "closed" });
const style = el("style", "", css),
  panel = el("div", "panel"),
  adjust = el("div", "adjust");
root.append(style, panel, adjust);
if ("showPopover" in panel) panel.popover = "manual";
panel.hidden = adjust.hidden = true;
type Snap = {
  url: string;
  code: string;
  img: HTMLImageElement;
  key: string;
  index: number;
  count: number;
  src: string;
  selector: HTMLSelectElement | null;
  loadout: number;
};
type Last = {
  snap: Snap;
  gear: Gear;
  plan: Plan;
  settings: Settings;
  league: string;
  title: string;
};
let current: Snap | undefined,
  last: Last | undefined,
  cache: { code: string; url: string; build: Promise<Build> } | undefined;
let serial = 0,
  ignoreKeyUntil = 0;
let oldFocus: HTMLElement | null = null;
let checkTimer = 0;
const selector = ".inventory img.item";
function slot(img: HTMLImageElement) {
  const keys = Array.from(img.classList).filter((k) =>
    Object.hasOwn(slots.poe1, k),
  );
  return keys.length === 1 && !img.classList.contains("socket") ? keys[0] : "";
}
function snapshot(img: HTMLImageElement): Snap | undefined {
  if (
    !img.isConnected ||
    !img.matches(selector) ||
    document.querySelectorAll(".inventory").length !== 1
  )
    return;
  const key = slot(img);
  if (!key) return;
  let codes = document.querySelectorAll<HTMLTextAreaElement>(
    "textarea[data-marker-content][readonly]",
  );
  if (!codes.length)
    codes = document.querySelectorAll<HTMLTextAreaElement>(
      'textarea[aria-label="Path of Building buildcode"][readonly]',
    );
  const sets = document.querySelectorAll<HTMLSelectElement>(
    'select[aria-label="Select gear set"]',
  );
  if (codes.length !== 1 || sets.length > 1 || !codes[0].value.trim()) return;
  const s = sets[0];
  return {
    img,
    key,
    code: codes[0].value,
    url: location.href,
    src: img.src,
    index: s?.selectedIndex ?? 0,
    count: s?.options.length ?? 0,
    selector: s || null,
    loadout:
      document.querySelector<HTMLSelectElement>(
        'select[aria-label="Select loadout"]',
      )?.selectedIndex ?? 0,
  };
}
function valid(s: Snap) {
  const now = snapshot(s.img);
  return (
    now &&
    Object.keys(s).every((k) => s[k as keyof Snap] === now[k as keyof Snap])
  );
}
function close(restore = true) {
  serial++;
  current = undefined;
  if (panel.matches(":popover-open")) panel.hidePopover();
  panel.hidden = true;
  panel.replaceChildren();
  if (restore && oldFocus?.isConnected) oldFocus.focus({ preventScroll: true });
  oldFocus = null;
  if (!last) clearInterval(checkTimer);
}
function invalidate() {
  if (current) close(false);
  last = undefined;
  adjust.hidden = true;
  adjust.replaceChildren();
  cache = undefined;
  clearInterval(checkTimer);
}
function watch() {
  clearInterval(checkTimer);
  checkTimer = window.setInterval(() => {
    if (current && !valid(current)) close(false);
    if (last && !valid(last.snap)) {
      last = undefined;
      adjust.hidden = true;
      adjust.replaceChildren();
      if (!current) clearInterval(checkTimer);
    }
    if (cache?.url !== location.href) cache = undefined;
  }, 250);
}
function place(x: number, y: number) {
  panel.style.left =
    Math.max(8, Math.min(x, innerWidth - panel.offsetWidth - 8)) + "px";
  panel.style.top =
    Math.max(8, Math.min(y, innerHeight - panel.offsetHeight - 8)) + "px";
}
function shell(review: boolean, title: string, sub: string) {
  if (!host.isConnected) document.documentElement.append(host);
  panel.replaceChildren();
  panel.className = review ? "panel review" : "panel";
  panel.removeAttribute("style");
  panel.setAttribute("role", review ? "dialog" : "menu");
  panel.setAttribute("aria-label", title);
  if (review) panel.setAttribute("aria-modal", "true");
  else panel.removeAttribute("aria-modal");
  const head = el("header");
  head.append(el("h2", "", title), el("small", "", sub));
  panel.append(head);
  panel.hidden = false;
  if (panel.showPopover && !panel.matches(":popover-open")) panel.showPopover();
  panel.scrollTop = 0;
  return head;
}
function errorText(err: unknown) {
  return err instanceof Error ? err.message : "Could not read this item.";
}
async function send<T>(payload: object): Promise<T> {
  let r;
  try {
    r = await chrome.runtime.sendMessage({ v: 1, ...payload });
  } catch {
    throw Error("Extension unavailable. Refresh the build and try again.");
  }
  if (r.error) throw Error(r.error);
  return r.data;
}
function start(s: Snap, x: number, y: number, previous?: Last) {
  close(false);
  current = s;
  watch();
  oldFocus = s.img;
  const live = () => current === s && !!valid(s);
  const head = shell(false, "Reading gear…", "Choose a destination");
  let gear: Gear,
    title = "",
    prefs: Prefs,
    plan: Plan | undefined;
  let id = "",
    busy = false,
    editing = false,
    previewing: Promise<Plan> | undefined,
    queued: Game | undefined;
  const rows = games.map((g) => {
    const b = button(
      "Search " + label(g) + " Trade",
      () => {
        if (gear && prefs) void choose(g, editing);
        else queued = g;
      },
      "action",
    );
    b.setAttribute("role", "menuitem");
    b.prepend(el("span", g === "poe1" ? "gem" : "gem second"));
    b.append(el("small", "", "…"));
    panel.append(b);
    return b;
  });
  const foot = el("footer"),
    summary = el("small", "", "Reading item…");
  summary.setAttribute("aria-live", "polite");
  const edit = button("Edit filters", () => {
    editing = !editing;
    summary.textContent = editing
      ? "Select a game to edit"
      : "Choose a destination";
    edit.textContent = editing ? "Cancel edit" : "Edit filters";
    rows[0].focus();
  });
  edit.setAttribute("role", "menuitem");
  foot.append(summary, edit);
  panel.append(foot);
  place(x, y);
  rows[0].focus({ preventScroll: true });
  function fail(e: unknown) {
    if (!live()) return;
    const msg = el("p", "error", errorText(e));
    msg.setAttribute("role", "alert");
    panel.querySelector(".error")?.remove();
    panel.append(msg);
    if (panel.classList.contains("review"))
      msg.scrollIntoView({ block: "nearest" });
    else place(x, y);
  }
  async function getPlan(g: Game, preset: Preset) {
    id = crypto.randomUUID();
    return send<Plan>({ action: "PREPARE", gear, target: g, id, preset });
  }
  function showLast(record: Last) {
    last = record;
    watch();
    adjust.replaceChildren(
      button(
        "Adjust last search",
        () => {
          if (valid(record.snap)) start(record.snap, 0, 0, record);
        },
        "link",
      ),
      button("×", () => {
        last = undefined;
        adjust.hidden = true;
        adjust.replaceChildren();
      }),
    );
    adjust.lastElementChild!.setAttribute("aria-label", "Dismiss adjustment");
    adjust.hidden = false;
  }
  async function open(
    p: Plan,
    league: string,
    settings?: Settings,
    blank = false,
  ) {
    if (!live() || busy) return;
    busy = true;
    const record = {
      snap: s,
      gear,
      plan: p,
      settings: structuredClone(settings || p.settings),
      league,
      title,
    };
    try {
      await send({
        action: "OPEN",
        id,
        gear,
        target: p.target,
        preset: p.preset,
        league,
        settings,
        confirmed: !!settings,
        blank,
      });
      if (current === s) close();
      if (valid(s) && !blank) showLast(record);
    } catch (e) {
      if (live()) {
        busy = false;
        try {
          const again = await getPlan(p.target, p.preset);
          if (live()) {
            review(again, settings || p.settings, league);
            fail(e);
          }
        } catch {
          fail(e);
        }
      }
    }
  }
  async function choose(g: Game, force: boolean, record?: Last) {
    if (!live() || busy) return;
    busy = true;
    try {
      if (!plan && previewing) plan = await previewing;
      if (!live()) return;
      if (!plan || plan.target !== g || record)
        plan = await getPlan(g, record?.plan.preset || prefs.preset);
      if (!live()) return;
      busy = false;
      if (record || force || !prefs[g] || plan.reasons.length)
        review(
          plan,
          record?.settings || plan.settings,
          record?.league || prefs[g],
        );
      else await open(plan, prefs[g]);
    } catch (e) {
      busy = false;
      fail(e);
    }
  }
  function review(p: Plan, initial: Settings, league: string) {
    const settings = structuredClone(initial);
    const g = p.target;
    shell(true, title, gear.slot + " • " + label(g) + " Trade");
    const top = el("div", "line"),
      field = leagueField(g, league);
    const other = g === "poe1" ? "poe2" : "poe1";
    top.append(
      field.group,
      button(
        "Switch to " + label(other),
        () => void choose(other, true),
        "link",
      ),
    );
    panel.append(top);
    if (!prefs[g]) panel.append(el("p", "muted", privacy));
    if (p.reasons.length) panel.append(el("p", "notice", p.reasons.join(" ")));
    const tools = el("div", "controls");
    const preset = choice(
      ["Similar", "Strict", "Custom"],
      JSON.stringify(initial) === JSON.stringify(p.settings)
        ? p.preset
        : "Custom",
      "Preset",
      async (v) => {
        if (v === "Custom" || busy) return;
        busy = true;
        try {
          const next = await getPlan(g, v as Preset);
          if (!live()) return;
          plan = next;
          const draft = structuredClone(next.settings);
          settings.rows.forEach((r, i) => {
            if (r.pin) draft.rows[i] = r;
          });
          if (settings.pinBase) draft.pinBase = draft.lock = true;
          draft.status = settings.status;
          draft.rarity = settings.rarity;
          review(next, draft, field.read());
        } catch (e) {
          fail(e);
        } finally {
          busy = false;
        }
      },
    );
    const custom = () => {
      preset.value = "Custom";
      refresh();
    };
    tools.append(
      preset,
      choice(
        ["available", "online", "any"],
        settings.status,
        "Listing status",
        (v) => {
          settings.status = v as Settings["status"];
          custom();
        },
      ),
    );
    if (!p.name)
      tools.append(
        choice(
          ["nonunique", "rare", "magic", "normal", "any"],
          settings.rarity,
          "Rarity",
          (v) => {
            settings.rarity = v as Settings["rarity"];
            custom();
          },
        ),
      );
    panel.append(
      tools,
      el(
        "small",
        "",
        [p.name, p.category, p.foulborn ? "Foulborn" : ""]
          .filter(Boolean)
          .join(" • "),
      ),
    );
    if (p.base) {
      const base = el("div", "controls");
      const lock = tick(p.base, settings.lock, (v) => {
        settings.lock = v;
        custom();
      });
      const pin = tick("Pin base", settings.pinBase, (v) => {
        settings.pinBase = v;
        if (v) settings.lock = true;
        sync();
        custom();
      });
      const broader = button(
        "Broaden",
        () => {
          settings.lock = false;
          sync();
          custom();
        },
        "link",
      );
      function sync() {
        lock.querySelector("input")!.checked = settings.lock;
        lock.querySelector("input")!.disabled = settings.pinBase;
        broader.disabled = !settings.lock || settings.pinBase;
      }
      sync();
      base.append(lock, pin, broader);
      panel.append(base);
    }
    const count = el("h3");
    panel.append(count);
    const go = button(
      "Open " + label(g) + " Trade",
      () => {
        if (!field.read()) {
          field.select.focus();
          fail(Error("Choose a league before opening Trade."));
          return;
        }
        void open(p, field.read(), settings);
      },
      "primary",
    );
    function refresh() {
      const n = settings.rows.filter((r) => r.use).length;
      count.textContent = n + " of " + p.rows.length + " modifiers selected";
      go.disabled = !p.name && !p.category && !n;
    }
    p.rows.forEach((r, i) => {
      const e = settings.rows[i],
        box = el("div", "row"),
        line = el("div", "line");
      const use = tick(r.raw, e.use, (v) => {
        e.use = v;
        custom();
      });
      use.className = "source";
      const active = use.querySelector("input")!;
      active.disabled = !r.choices.length || e.pin;
      line.append(use);
      if (r.choices.length)
        line.append(
          tick("Pin", e.pin, (v) => {
            e.pin = v;
            if (v) e.use = true;
            active.checked = e.use;
            active.disabled = v;
            custom();
          }),
        );
      box.append(
        line,
        el(
          "small",
          r.review ? "warn" : "",
          [r.kind, r.reason].filter(Boolean).join(" • "),
        ),
      );
      const fields = el("div", "controls");
      function values() {
        fields.replaceChildren();
        const c = r.choices[e.index];
        if (!c) return;
        if (r.choices.length > 1) {
          const names = r.choices.map((c) => c.meaning + " • " + c.id);
          fields.append(
            choice(names, names[e.index], "Meaning", (v) => {
              e.index = names.indexOf(v);
              delete e.min;
              delete e.max;
              Object.assign(
                e,
                bound(r.choices[e.index], p.preset === "Strict"),
              );
              values();
              custom();
            }),
          );
        }
        fields.append(
          el(
            "small",
            "",
            c.meaning +
              (c.roll !== undefined ? " • roll " + c.roll : "") +
              (c.option !== undefined ? " • option " + c.option : ""),
          ),
        );
        if (c.numeric)
          for (const k of ["min", "max"] as const) {
            const l = el("label", "", k),
              input = el("input");
            input.type = "number";
            input.step = "any";
            input.value = String(e[k] ?? "");
            input.oninput = () => {
              if (input.value === "") delete e[k];
              else e[k] = input.valueAsNumber;
              custom();
            };
            l.append(input);
            fields.append(l);
          }
      }
      values();
      box.append(fields);
      panel.append(box);
    });
    const bottom = el("div", "bottom line");
    bottom.append(
      button("Cancel", () => close()),
      go,
    );
    if (!p.base && !p.name)
      bottom.append(
        button(
          "Open blank trade page",
          () => void open(p, field.read(), settings, true),
          "link",
        ),
      );
    panel.append(bottom);
    refresh();
    field.select.focus({ preventScroll: true });
  }
  async function ready(build: Build, index: number) {
    gear = bind(build, index, build.sets.length, s.key);
    const item = parse(gear);
    title = item.name || item.base;
    const sub = gear.slot + " • " + build.sets[index].title;
    if (!panel.contains(head)) {
      startPicked(index);
      return;
    }
    head.children[0].textContent = title;
    head.children[1].textContent = sub;
    prefs = await send<Prefs>({ action: "PREFS" });
    if (!live()) return;
    rows.forEach((r, i) => {
      r.lastElementChild!.textContent = prefs[games[i]] || "Choose league";
    });
    if (queued) {
      void choose(queued, editing);
      return;
    }
    if (previous) {
      void choose(previous.plan.target, true, previous);
      return;
    }
    if (
      last &&
      last.gear.itemId === gear.itemId &&
      last.gear.setId === gear.setId &&
      last.gear.slot === gear.slot &&
      last.snap.code === s.code
    ) {
      const record = last;
      const b = button(
        "Adjust last search",
        () => void choose(record.plan.target, true, record),
        "link",
      );
      b.setAttribute("role", "menuitem");
      panel.append(b);
    }
    if (busy || plan) return;
    const stamp = ++serial;
    previewing = getPlan(gear.source, prefs.preset);
    const preview = await previewing;
    if (!live() || busy || stamp !== serial || plan) return;
    plan = preview;
    summary.textContent = preview.reasons.length
      ? "Review needed"
      : prefs.preset +
        " • " +
        preview.settings.rows.filter((r) => r.use).length +
        "/" +
        preview.rows.length +
        " stats";
    const omitted = preview.rows.filter(
      (_, i) => !preview.settings.rows[i].use,
    );
    if (omitted.length) {
      const d = el("details");
      d.append(el("summary", "", omitted.length + " omitted modifiers"));
      for (const r of omitted) d.append(el("p", "", r.raw + " • " + r.reason));
      d.ontoggle = () => {
        if (panel.contains(d)) place(x, y);
      };
      panel.append(d);
    }
    place(x, y);
  }
  function startPicked(index: number) {
    panel.replaceChildren(head, ...rows, foot);
    panel.className = "panel";
    panel.setAttribute("role", "menu");
    panel.removeAttribute("aria-modal");
    place(x, y);
    void cache!.build.then((b) => ready(b, index)).catch(fail);
  }
  if (!cache || cache.code !== s.code || cache.url !== s.url)
    cache = { code: s.code, url: s.url, build: decode(s.code) };
  void cache.build
    .then((build) => {
      if (!live()) return;
      if (previous)
        return ready(
          build,
          build.sets.findIndex((set) => set.id === previous.gear.setId),
        );
      if (!s.selector && build.sets.length > 1) {
        shell(
          true,
          "Choose the equipped set",
          "The build has multiple sets and no gear selector.",
        );
        for (const [i, set] of build.sets.entries())
          panel.append(button(set.title, () => startPicked(i)));
        panel.append(button("Cancel", () => close()));
        panel.querySelector("button")?.focus();
        return;
      }
      check(
        !s.selector || s.count === build.sets.length,
        "The gear set changed. Right-click the item again.",
      );
      return ready(build, s.index);
    })
    .catch(fail);
}
function recognize(e: Event) {
  const img = e
    .composedPath()
    .find((n) => n instanceof HTMLImageElement && n.matches(selector));
  if (
    !(img instanceof HTMLImageElement) ||
    img.closest("input,textarea,[contenteditable=true]")
  )
    return;
  return snapshot(img);
}
document.addEventListener(
  "contextmenu",
  (e) => {
    if (!e.isTrusted || (e.shiftKey && e.button === 2)) return;
    const s = recognize(e);
    if (!s) return;
    e.preventDefault();
    if (e.button !== 2 && performance.now() < ignoreKeyUntil) return;
    const rect = s.img.getBoundingClientRect();
    start(s, e.clientX || rect.left, e.clientY || rect.bottom);
  },
  true,
);
document.addEventListener(
  "keydown",
  (e) => {
    if (!e.isTrusted) return;
    if ((e.key === "F10" && e.shiftKey) || e.key === "ContextMenu") {
      const s = recognize(e);
      if (!s) return;
      e.preventDefault();
      ignoreKeyUntil = performance.now() + 500;
      const rect = s.img.getBoundingClientRect();
      start(s, rect.left, rect.bottom);
      return;
    }
    if (!current) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    const controls = Array.from(
      panel.querySelectorAll<HTMLElement>(
        "button:not(:disabled),input:not(:disabled),select,summary",
      ),
    ).filter((n) => n.getClientRects().length);
    const i = controls.indexOf(root.activeElement as HTMLElement);
    let next: number | undefined;
    if (e.key === "Tab") next = i + (e.shiftKey ? -1 : 1);
    else if (!panel.classList.contains("review")) {
      if (e.key === "ArrowDown") next = i + 1;
      if (e.key === "ArrowUp") next = i - 1;
      if (e.key === "Home") next = 0;
      if (e.key === "End") next = controls.length - 1;
    }
    if (next !== undefined && controls.length) {
      e.preventDefault();
      e.stopPropagation();
      controls[(next + controls.length) % controls.length].focus();
    }
  },
  true,
);
document.addEventListener(
  "pointerdown",
  (e) => {
    if (current && !e.composedPath().includes(host)) close(false);
  },
  true,
);
for (const event of ["input", "change"])
  document.addEventListener(
    event,
    (e) => {
      if (e.target !== host) invalidate();
    },
    true,
  );
window.addEventListener(
  "scroll",
  (e) => {
    if (current && e.target !== host) close(false);
  },
  true,
);
window.addEventListener("blur", () => {
  if (current) close(false);
});
for (const event of ["pagehide", "popstate", "hashchange"])
  window.addEventListener(event, invalidate);
function accessible() {
  if (
    !document.querySelector(
      'textarea[readonly][data-marker-content],textarea[readonly][aria-label="Path of Building buildcode"]',
    )
  )
    return;
  for (const img of document.querySelectorAll<HTMLImageElement>(selector))
    if (slot(img) && !img.hasAttribute("tabindex")) img.tabIndex = 0;
}
accessible();
new MutationObserver(() => {
  accessible();
  if (current && !valid(current)) close(false);
  if (cache && cache.url !== location.href) invalidate();
}).observe(document.documentElement, {
  childList: true,
  subtree: true,
  attributes: true,
  attributeFilter: ["src", "class"],
});
