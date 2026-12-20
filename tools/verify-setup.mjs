import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { unzipSync } from "fflate";
import { hash } from "./inputs.mjs";
import assert from "node:assert/strict";
const dir = fs.mkdtempSync(".build/setup-check-");
const setup = fs.readFileSync("release/Gearfinder-Setup.zip");
assert.equal(
  hash(setup),
  fs.readFileSync("release/SHA256SUMS.txt", "utf8").split(" ")[0],
);
for (const [n, b] of Object.entries(unzipSync(setup))) {
  assert(!n.includes("..") && !path.isAbsolute(n));
  const file = path.join(dir, n);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, b);
}
for (const g of ["poe1", "poe2"])
  fs.cpSync("inputs/" + g, path.join(dir, "inputs", g), { recursive: true });
execFileSync(process.execPath, [path.join(dir, "setup.mjs")], {
  stdio: "inherit",
});
for (const n of fs.readdirSync("dist", { recursive: true })) {
  if (fs.statSync(path.join("dist", n)).isFile())
    assert.equal(
      hash(fs.readFileSync(path.join(dir, "Extension", n))),
      hash(fs.readFileSync(path.join("dist", n))),
      n,
    );
}
console.log("All extension files match the local build.");
