import { describe, expect, it } from "vitest";
import { splitEven, sumValues } from "./money";
import { crc16, vietQrPayload } from "./vietqr";
import { rangePrice, type PriceRule } from "./pricing";
import { rsvp, type Member } from "./match";

describe("splitEven", () => {
  it("sums to total and payer absorbs remainder", () => {
    const s = splitEven(500000, ["a", "b", "c"], "b");
    expect(sumValues(s)).toBe(500000);
    expect(s).toEqual({ a: 166666, b: 166668, c: 166666 });
  });
  it("handles payer outside the member list", () => {
    expect(sumValues(splitEven(100, ["a", "b", "c"], "z"))).toBe(100);
  });
});

describe("vietQr", () => {
  it("crc16 matches CCITT-FALSE check value", () => expect(crc16("123456789")).toBe("29B1"));
  it("builds a well-formed payload ending with a valid CRC", () => {
    const p = vietQrPayload({ bin: "970436", account: "0123456789", amount: 60000, note: "Tiền sân T7 Đức" });
    expect(p.startsWith("000201010212")).toBe(true);
    expect(p).toContain("0010A000000727");
    expect(p).toContain("5405600005802VN");
    expect(p).toContain("Tien san T7 Duc");
    expect(p.slice(-4)).toBe(crc16(p.slice(0, -4)));
  });
});

describe("rangePrice", () => {
  const rules: PriceRule[] = [
    { dayType: "weekday", from: 360, to: 1020, price: 200000 },
    { dayType: "weekday", from: 1020, to: 1320, price: 300000 },
  ];
  it("crosses price bands", () => expect(rangePrice(rules, "weekday", 960, 4)).toBe(200000 + 300000));
  it("returns null when closed", () => expect(rangePrice(rules, "weekday", 1290, 2)).toBeNull());
});

describe("rsvp", () => {
  it("fills to max then waitlists, and promotes on leave", () => {
    let m: Member[] = [];
    for (let i = 0; i < 12; i++) m = rsvp(m, 10, `u${i}`, "going", i).members;
    expect(m.filter((x) => x.status === "going")).toHaveLength(10);
    expect(m.filter((x) => x.status === "waitlist")).toHaveLength(2);
    const r = rsvp(m, 10, "u3", "declined", 99);
    expect(r.promoted).toBe("u10");
    expect(r.members.filter((x) => x.status === "going")).toHaveLength(10);
  });
});
