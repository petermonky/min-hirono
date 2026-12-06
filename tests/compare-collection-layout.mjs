// Compare initial collection screenshots taken at the same viewport width.
import assert from "node:assert/strict";
import sharp from "sharp";

const [androidPath, webPath] = process.argv.slice(2);
assert.ok(androidPath && webPath, "Pass the Android and web screenshot paths");
async function landmarks(path) {
  const { data, info } = await sharp(path)
    .resize(411)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const channel = (x, y) => data[(y * info.width + x) * info.channels];
  const find = (start, matches) => {
    for (let y = start; y < info.height; y++) if (matches(y)) return y;
    assert.fail("Missing collection landmark in " + path);
  };
  const hero = find(0, (y) =>
    [3, 150, 400].every((x) => channel(x, y) === 246),
  );
  const end = find(hero + 1, (y) => channel(3, y) > 250);
  const progress = find(hero, (y) =>
    [25, 205, 385].every((x) => channel(x, y) < 235),
  );
  const year = find(end, (y) =>
    [25, 205, 385].every((x) => channel(x, y) < 100),
  );
  return {
    heroHeight: end - hero,
    progressOffset: progress - hero,
    yearOffset: year - hero,
  };
}
const native = await landmarks(androidPath),
  web = await landmarks(webPath);
for (const key of Object.keys(web)) {
  assert.ok(
    Math.abs(native[key] - web[key]) <= 4,
    key + " differs: Android " + native[key] + ", web " + web[key],
  );
}
console.log({ android: native, web });
