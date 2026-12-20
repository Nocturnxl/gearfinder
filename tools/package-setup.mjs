import fs from "node:fs";
import { zipSync, unzipSync } from "fflate";
import assert from "node:assert/strict";
import { hash } from "./inputs.mjs";
const read = (path) => new Uint8Array(fs.readFileSync(path));
const entries = {};
for (const name of [
  "content.js",
  "worker.js",
  "options.js",
  "options.css",
  "options.html",
  "NOTICE.txt",
  "icons/16.png",
  "icons/32.png",
  "icons/48.png",
  "icons/128.png",
])
  entries["Extension/" + name] = read("dist/" + name);
for (const name of [
  "inputs.mjs",
  "fetch.mjs",
  "catalog.mjs",
  "poe1.lock.json",
  "poe2.lock.json",
])
  entries["tools/" + name] = read("tools/" + name);
entries["tools/manifest.json"] = read("dist/manifest.json");
entries["tools/checksums.json"] = new TextEncoder().encode(
  JSON.stringify(
    Object.fromEntries(
      ["poe1", "poe2"].map((g) => [g, hash(read("dist/" + g + ".json"))]),
    ),
    null,
    2,
  ),
);
entries["setup.mjs"] = read("tools/setup.mjs");
entries["INSTALL.txt"] = read("tools/INSTALL.txt");
for (const name of ["LICENSE", "PRIVACY.md", "THIRD-PARTY-NOTICES.md"])
  entries[name] = read(name);
const zip = zipSync(entries, { level: 9, mtime: new Date(2026, 11, 20) });
const unpacked = unzipSync(zip);
assert.deepEqual(Object.keys(unpacked), Object.keys(entries));
for (const [path, bytes] of Object.entries(unpacked)) {
  assert(
    !/^(inputs|catalog|tests|release)\/|\.gz$|poe[12]\.json$|^Extension\/manifest\.json$/i.test(
      path,
    ),
    path,
  );
  assert.equal(hash(bytes), hash(entries[path]));
}
const name = "Gearfinder-Setup.zip";
fs.mkdirSync("release", { recursive: true });
fs.writeFileSync("release/" + name, zip);
fs.writeFileSync("release/SHA256SUMS.txt", hash(zip) + "  " + name + "\n");
console.log(
  name,
  zip.length,
  "bytes •",
  Object.keys(unpacked).length,
  "files • SHA-256",
  hash(zip),
);
