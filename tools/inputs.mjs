import fs from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
export const hash = (b) => createHash("sha256").update(b).digest("hex");
export function snapshot(game) {
  const lock = JSON.parse(
    fs.readFileSync(new URL("./" + game + ".lock.json", import.meta.url)),
  );
  assert.equal(lock.game, game);
  assert.equal(
    lock.repo,
    game === "poe1" ? "PathOfBuilding" : "PathOfBuilding-PoE2",
  );
  assert(/^[a-f0-9]{40}$/.test(lock.rev));
  const files = Object.entries(lock.files).map(([path, sha256]) => {
    assert(
      /^src\/Data\/(TradeSiteStats|(?:Bases|Uniques)\/(?:Special\/)?\w+)\.lua$/.test(
        path,
      ),
    );
    assert(/^[a-f0-9]{64}$/.test(sha256));
    return { path, sha256 };
  });
  return { ...lock, files };
}
