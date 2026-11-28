import { expect, test } from "vitest";
import { formatPoints } from "./points";

test("formatPoints rounds half up and groups thousands", () => {
  expect(formatPoints("14.2857")).toBe("14");
  expect(formatPoints("0.5000")).toBe("1");
  expect(formatPoints("2.4999")).toBe("2");
  expect(formatPoints("1234.5000")).toBe("1,235");
  expect(formatPoints("0.0000")).toBe("0");
  expect(formatPoints("-2.5000")).toBe("-3");
});
