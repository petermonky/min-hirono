import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";

test("wishlist states use the same heart silhouette, with muted and selected fills", async () => {
  const read = (state) =>
    sharp(
      new URL(`../packages/ui/heart-${state}.png`, import.meta.url).pathname,
    )
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
  const [off, on] = await Promise.all([read("off"), read("on")]);
  assert.deepEqual(off.info, on.info);
  const { width, height } = on.info;
  const center = 4 * (Math.floor(height / 2) * width + Math.floor(width / 2));
  assert.deepEqual(
    [...on.data.subarray(center, center + 4)],
    [230, 0, 18, 255],
  );
  assert.ok(off.data[center + 3] < 160 && off.data[center + 3] > 120);
  // Ignore subpixel alpha at the antialiased edge.
  for (let i = 3; i < on.data.length; i += 4) {
    if (on.data[i] > 10) assert.ok(off.data[i] > 0);
    if (off.data[i] > 10) assert.ok(on.data[i] > 0);
  }
});
