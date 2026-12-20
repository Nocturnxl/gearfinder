import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
try {
  if (Number(process.versions.node.split(".")[0]) < 24)
    throw Error("Install Node.js 24 or later from https://nodejs.org/ first.");
  console.log("Gearfinder  •  Preparing your Chrome extension");
  await import("./tools/fetch.mjs");
  await import("./tools/catalog.mjs");
  for (const game of ["poe1", "poe2"]) {
    const raw = gunzipSync(fs.readFileSync("catalog/" + game + ".json.gz"));
    const expected = JSON.parse(fs.readFileSync("tools/checksums.json"))[game];
    if (createHash("sha256").update(raw).digest("hex") !== expected)
      throw Error(
        "Unexpected " +
          game +
          " catalog. Please use a fresh copy of the setup ZIP.",
      );
    fs.writeFileSync("Extension/" + game + ".json", raw);
  }
  fs.copyFileSync("tools/manifest.json", "Extension/manifest.json");
  console.log(
    "\nReady. Open chrome://extensions and enable Developer mode.\nClick Load unpacked and select this folder:\n\n" +
      path.resolve("Extension") +
      "\n\nKeep that folder in place. Refresh any open pobb.in builds.",
  );
} catch (e) {
  console.error(
    "\nSetup stopped. " +
      e.message +
      "\nCheck your connection and rerun node setup.mjs. Verified downloads will be reused.",
  );
  process.exitCode = 1;
}
