import { describe, expect, it } from "vitest";
import { computeScaledDimensions } from "@/lib/utils/image-compression";

describe("image-compression helpers", () => {
  it("preserves dimensions when already within maxDimension", () => {
    expect(computeScaledDimensions(800, 600, 1280)).toEqual({ width: 800, height: 600 });
  });

  it("scales landscape and portrait photos proportionally to max 1280px", () => {
    expect(computeScaledDimensions(4000, 3000, 1280)).toEqual({ width: 1280, height: 960 });
    expect(computeScaledDimensions(2000, 4000, 1280)).toEqual({ width: 640, height: 1280 });
  });
});
