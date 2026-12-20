import { games, label } from "./build";
import { defaults, leagueField, privacy, type Prefs } from "./prefs";
const output = document.querySelector("output")!;
const preset = document.querySelector<HTMLSelectElement>("#preset")!;
document.querySelector("#privacy")!.textContent = privacy;
async function start() {
  const { data } = (await chrome.runtime.sendMessage({
    v: 1,
    action: "PREFS",
  })) as { data: Prefs };
  const fields = games.map((g) => {
    const l = document.createElement("label"),
      f = leagueField(g, data[g]);
    l.append(label(g) + " league", f.group);
    document.querySelector("#fields")!.append(l);
    return f;
  });
  preset.value = data.preset;
  async function save(prefs: Prefs) {
    const result = await chrome.runtime.sendMessage({
      v: 1,
      action: "SAVE",
      prefs,
    });
    output.textContent =
      result.error || "Preferences saved. Right-click gear to use them.";
  }
  document.querySelector("form")!.onsubmit = (e) => {
    e.preventDefault();
    void save({
      ...defaults,
      poe1: fields[0].read(),
      poe2: fields[1].read(),
      preset: preset.value as Prefs["preset"],
    });
  };
  document.querySelector("#reset")!.addEventListener("click", async () => {
    await save(defaults);
    location.reload();
  });
}
void start();
