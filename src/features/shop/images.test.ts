import { readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { ITEM_IMAGES } from "./images";

test("every image in public/images/items is registered, and nothing else", () => {
  const files = readdirSync(path.join(process.cwd(), "public/images/items"))
    .filter((f) => /\.(png|jpe?g|webp|svg)$/i.test(f))
    .map((f) => `/images/items/${f}`)
    .sort();
  expect(ITEM_IMAGES.map((i) => i.path).sort()).toEqual(files);
});

test("labels are unique so admins can tell images apart", () => {
  const labels = ITEM_IMAGES.map((i) => i.label);
  expect(new Set(labels).size).toBe(labels.length);
});
