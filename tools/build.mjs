import fs from "node:fs";
import { build } from "esbuild";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { zipSync, unzipSync } from "fflate";
import { icon } from "./icons.mjs";
import assert from "node:assert/strict";
const hash = (b) => createHash("sha256").update(b).digest("hex");
for (const d of ["dist/icons", "release", ".build"])
  fs.mkdirSync(d, { recursive: true });
const list = [];
const put = (name, data) => {
  fs.writeFileSync("dist/" + name, data);
  list.push(name);
};
for (const name of [
  "manifest.json",
  "options.html",
  "options.css",
  "NOTICE.txt",
])
  put(name, fs.readFileSync("static/" + name));
for (const g of ["poe1", "poe2"]) {
  const gz = fs.readFileSync("catalog/" + g + ".json.gz");
  assert.equal(
    hash(gz),
    JSON.parse(fs.readFileSync("catalog/" + g + ".manifest.json")).sha256,
  );
  put(g + ".json", gunzipSync(gz));
}
for (const entry of ["content", "worker", "options"]) {
  const result = await build({
    entryPoints: ["src/" + entry + ".ts"],
    bundle: true,
    write: false,
    format: entry === "worker" ? "esm" : "iife",
    target: "chrome120",
    legalComments: "none",
  });
  put(entry + ".js", result.outputFiles[0].contents);
}
await build({
  entryPoints: [
    "src/search.ts",
    "src/build.ts",
    "src/catalog.ts",
    "src/items.ts",
  ],
  outdir: ".build",
  outExtension: { ".js": ".mjs" },
  platform: "node",
  format: "esm",
  bundle: true,
});
for (const size of [16, 32, 48, 128]) put("icons/" + size + ".png", icon(size));
fs.writeFileSync("assets/branding/gearfinder-mark.png", icon(384));
const zip = zipSync(
  Object.fromEntries(
    list.sort().map((n) => [n, new Uint8Array(fs.readFileSync("dist/" + n))]),
  ),
  { level: 9, mtime: new Date(2026, 11, 20) },
);
const files = unzipSync(zip);
assert.deepEqual(Object.keys(files), list);
for (const file of list)
  assert.equal(hash(files[file]), hash(fs.readFileSync("dist/" + file)));
const m = JSON.parse(new TextDecoder().decode(files["manifest.json"]));
assert.deepEqual(m.permissions, ["storage"]);
assert.deepEqual(m.content_scripts[0].matches, ["https://pobb.in/*"]);
assert(
  !m.host_permissions &&
    !m.web_accessible_resources &&
    !m.externally_connectable,
);
const name = "Gearfinder-" + m.version + "-local.zip";
fs.writeFileSync("release/" + name, zip);
fs.writeFileSync("release/" + name + ".sha256", hash(zip) + "  " + name + "\n");
console.log(
  list.length +
    " packaged files, " +
    zip.length +
    " bytes, SHA-256 " +
    hash(zip),
);
