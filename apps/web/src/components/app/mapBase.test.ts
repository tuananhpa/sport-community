import { describe, expect, it } from "vitest";
import { inVietnamese } from "./mapBase";

describe("street map names", () => {
  it("puts Vietnamese names first and leaves road numbers and shapes alone", () => {
    const out = inVietnamese({
      version: 8,
      sources: {},
      layers: [
        { id: "land", type: "background" },
        { id: "city", type: "symbol", source: "x", layout: { "text-field": ["coalesce", ["get", "name_en"], ["get", "name"]] } },
        { id: "road", type: "symbol", source: "x", layout: { "text-field": ["to-string", ["get", "ref"]] } },
      ],
    });
    const field = (i: number) => (out.layers[i] as { layout?: Record<string, unknown> }).layout?.["text-field"];
    expect(field(0)).toBeUndefined();
    expect(field(1)).toEqual(["coalesce", ["get", "name:vi"], ["get", "name"]]);
    expect(field(2)).toEqual(["to-string", ["get", "ref"]]);
  });
});
