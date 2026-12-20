import fs from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { hash, snapshot } from "./inputs.mjs";

for (const game of ["poe1", "poe2"]) {
  const { repo, rev, files } = snapshot(game);
  const dir = "inputs/" + game + "/";
  fs.mkdirSync(dir, { recursive: true });
  console.log(
    "Checking " +
      files.length +
      " files from " +
      repo +
      " at " +
      rev.slice(0, 10) +
      "…",
  );
  const queue = files.slice();
  let done = 0;
  async function checkFile({ path, sha256 }) {
    const dest = dir + path.replaceAll("/", "_");
    if (fs.existsSync(dest) && hash(fs.readFileSync(dest)) === sha256) return;
    const url =
      "https://raw.githubusercontent.com/PathOfBuildingCommunity/" +
      repo +
      "/" +
      rev +
      "/" +
      path;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(url, {
          signal: AbortSignal.timeout(45000),
          redirect: "error",
        });
        if (!res.ok) throw Error("HTTP " + res.status);
        const bytes = Buffer.from(await res.arrayBuffer());
        if (hash(bytes) !== sha256) throw Error("SHA-256 mismatch");
        fs.writeFileSync(dest, bytes);
        return;
      } catch (err) {
        if (attempt === 2)
          throw Error("Could not verify " + path + " (" + err.message + ").");
        await wait(1000 * (attempt + 1));
      }
    }
  }
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      while (queue.length) {
        const file = queue.shift();
        await checkFile(file);
        if (++done % 20 === 0 || done === files.length)
          console.log("  " + done + "/" + files.length + " verified");
      }
    }),
  );
}
