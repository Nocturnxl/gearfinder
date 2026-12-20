import fs from "node:fs";
import { PNG } from "pngjs";
const master = PNG.sync.read(
  fs.readFileSync("assets/branding/source/gearfinder.png"),
);
// Area sample with premultiplied alpha so transparent pixels don't darken the edge.
export function icon(size) {
  const out = new PNG({ width: size, height: size });
  const step = Math.max(master.width, master.height) / size;
  const xOffset = (master.width - step * size) / 2,
    yOffset = (master.height - step * size) / 2;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const left = x * step + xOffset,
        top = y * step + yOffset;
      const sum = [0, 0, 0, 0];
      for (
        let j = Math.max(0, Math.floor(top));
        j < Math.min(top + step, master.height);
        j++
      ) {
        const h = Math.min(j + 1, top + step) - Math.max(j, top);
        for (
          let i = Math.max(0, Math.floor(left));
          i < Math.min(left + step, master.width);
          i++
        ) {
          const k = (j * master.width + i) * 4;
          const weight =
            h *
            (Math.min(i + 1, left + step) - Math.max(i, left)) *
            master.data[k + 3];
          sum[3] += weight;
          for (let c = 0; c < 3; c++) sum[c] += master.data[k + c] * weight;
        }
      }
      const dest = (y * size + x) * 4;
      if (sum[3] > 0)
        for (let c = 0; c < 3; c++)
          out.data[dest + c] = Math.round(sum[c] / sum[3]);
      out.data[dest + 3] = Math.round(sum[3] / (step * step));
    }
  return PNG.sync.write(out);
}
