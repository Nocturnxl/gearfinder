import { type Game } from "./build";
export const leagues = {
  poe1: [
    "Covens",
    "Hardcore Covens",
    "Ruthless Covens",
    "HC Ruthless Covens",
    "Standard",
    "Hardcore",
    "Ruthless",
    "Hardcore Ruthless",
  ],
  poe2: [
    "Conquerors of Wraeclast",
    "HC Conquerors of Wraeclast",
    "Standard",
    "Hardcore",
    "Early Access",
    "HC Early Access",
  ],
};
export const revision = "2026-12-20.1";
export type Prefs = {
  poe1: string;
  poe2: string;
  preset: "Similar" | "Strict";
  revision: string;
};
export const defaults: Prefs = {
  poe1: "",
  poe2: "",
  preset: "Similar",
  revision,
};
export const privacy =
  "Builds stay on this device. Opening Trade sends the league and selected filters to the official site. The link can be decoded and may appear in browser history or sync.";
export function leagueField(target: Game, value: string) {
  const group = document.createElement("div");
  group.className = "league";
  const select = document.createElement("select");
  select.setAttribute("aria-label", "Trade league");
  for (const text of ["Choose league", ...leagues[target], "Custom league…"])
    select.add(new Option(text, text === "Choose league" ? "" : text));
  const custom = document.createElement("input");
  custom.type = "text";
  custom.maxLength = 160;
  custom.placeholder = "Exact league name";
  custom.setAttribute("aria-label", "Custom league name");
  const last = "Custom league…";
  select.value = value && !leagues[target].includes(value) ? last : value;
  custom.value = select.value === last ? value : "";
  custom.hidden = select.value !== last;
  select.onchange = () => {
    custom.hidden = select.value !== last;
    if (!custom.hidden) custom.focus();
  };
  group.append(select, custom);
  return {
    group,
    select,
    read: () => (select.value === last ? custom.value : select.value),
  };
}
