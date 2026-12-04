// Makes the ready-sized "Shop by room" photos, so the home page never waits for the image optimiser.
//
// For each photo in public/images/shop-by-room (living-room.jpg and so on) it writes, next to it:
//   <name>-400.avif, <name>-640.avif, <name>-900.avif and the same three as .webp,
// cut to the 4:5 shape of the cards, and it writes src/lib/room-photo-blur.ts with a tiny blurred
// copy of each photo that shows at once while the real one loads.
//
// Run it after adding or changing a room photo:  node scripts/make-room-photos.mjs
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import sharp from "sharp";

const folder = "public/images/shop-by-room";
const widths = [400, 640, 900];
// The cards are 4:5 (width : height).
const heightFor = (width) => Math.round((width * 5) / 4);

const sources = readdirSync(folder).filter((name) => /^[a-z-]+\.jpg$/.test(name));
const blurs = {};

for (const file of sources) {
  const name = file.replace(/\.jpg$/, "");
  const input = join(folder, file);
  for (const width of widths) {
    const resized = sharp(input).resize(width, heightFor(width), { fit: "cover", position: "centre" });
    await resized.clone().avif({ quality: 55, effort: 4 }).toFile(join(folder, `${name}-${width}.avif`));
    await resized.clone().webp({ quality: 76 }).toFile(join(folder, `${name}-${width}.webp`));
  }
  const tiny = await sharp(input).resize(16, 20, { fit: "cover" }).blur(1).webp({ quality: 40 }).toBuffer();
  blurs[name] = `data:image/webp;base64,${tiny.toString("base64")}`;
  console.log(`made ${name}`);
}

const lines = Object.entries(blurs).map(([name, data]) => `  "${name}": "${data}",`);
writeFileSync(
  "src/lib/room-photo-blur.ts",
  `// Made by scripts/make-room-photos.mjs; run it again after changing a room photo.\n` +
    `/** A tiny blurred copy of each "Shop by room" photo, shown while the real photo loads. */\n` +
    `export const roomPhotoBlur: Record<string, string> = {\n${lines.join("\n")}\n};\n`,
);
console.log(`wrote src/lib/room-photo-blur.ts (${sources.length} photos)`);
