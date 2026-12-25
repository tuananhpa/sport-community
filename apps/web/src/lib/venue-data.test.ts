import { describe, expect, it } from "vitest";
import { SiteDb } from "../../worker/site";
import { HOME_PICKS, SECOND_BATCH, VENUES, type Venue } from "./data";
import { slotTaken, type Booking } from "./store";
import { sqlite } from "./test-sqlite";
import { cleanAddress, cleanDescription, factsLabel, findVenues, hoursLabel, ownWords } from "./venue";

const TABLE_TENNIS = "clb-bong-ban-156-lac-trung-156-table-tennis-pingpo-ha-noi-6926";

describe("venue list", () => {
  it("has clean addresses, each in the province it is filed under", () => {
    for (const v of VENUES as (Venue & { city: string })[]) {
      expect(v.address).toBe(cleanAddress(v.address, v.name));
      expect(v.district).toBe(cleanAddress(v.district));
      expect(v.description).toBe(cleanDescription(v.description));
      expect(v.address.endsWith(v.city), v.name).toBe(true);
      expect(v.district.endsWith(v.city), v.name).toBe(true);
    }
  });
  it("has every home page pick, one per sport, with a phone and photos", () => {
    const picks = HOME_PICKS.map((s) => VENUES.find((v) => v.slug === s)!);
    expect(picks.map((v) => v?.sport)).toEqual(["bong-da", "pickleball", "cau-long", "tennis"]);
    for (const v of picks) expect(v.phone && v.photos.length >= 3).toBeTruthy();
  });
  it("cleans a listing without touching a normal address", () => {
    expect(cleanAddress("10 Trần Trọng Cung, P, Quận 7, TP. Hồ Chí Minh")).toBe("10 Trần Trọng Cung, Quận 7, TP. Hồ Chí Minh");
    expect(cleanAddress("XV65+42V Sân bóng A, Đ. Đồng Khởi, Tam Hiệp, Đồng Nai", "Sân bóng A")).toBe("Đ. Đồng Khởi, Tam Hiệp, Đồng Nai");
    expect(cleanAddress("32 P. Đại Từ, Định Công, Hà Nội")).toBe("32 P. Đại Từ, Định Công, Hà Nội");
  });
});

describe("slotTaken", () => {
  it("ignores a booking at another venue whose court has the same id", () => {
    const b = { venueSlug: "a", courtId: "san-pickleball-1", date: "2026-12-26", start: 600, slots: 2, status: "confirmed", expiresAt: 0 } as Booking;
    expect(slotTaken([b], "a", "san-pickleball-1", "2026-12-26", 630)).toBe(b);
    expect(slotTaken([b], "b", "san-pickleball-1", "2026-12-26", 630)).toBeNull();
  });
});

describe("picking a venue by typing", () => {
  const list = [
    { name: "Sân Đại Nam", address: "12 Lê Lợi, Quận 1, TP. Hồ Chí Minh" },
    { name: "Sân Kỳ Hòa", address: "8 Ba Tháng Hai, Quận 10, TP. Hồ Chí Minh" },
  ];
  it("finds by name or district, with or without Vietnamese marks", () => {
    expect(findVenues(list, "dai nam")).toEqual([list[0]]);
    expect(findVenues(list, "Kỳ Hòa")).toEqual([list[1]]);
    expect(findVenues(list, "quận 1")).toEqual([list[0]]);
    expect(findVenues(list, "")).toHaveLength(2);
    const far = { name: "Sân Thành An", address: "Bình Dương, TP. Hồ Chí Minh" };
    const near = { name: "Sân Quyền", address: "Bình Thạnh, TP. Hồ Chí Minh" };
    expect(findVenues([far, near], "binh thanh")).toEqual([near, far]);
    expect(findVenues(list, "không có")).toHaveLength(0);
  });
  it("hides the line that only repeats name, sport and district", () => {
    expect(VENUES.filter((v) => ownWords(v) && v.description.startsWith(v.name))).toEqual([]);
    expect(ownWords({ name: "Sân A", description: "Có mái che, đèn sáng." })).toBe(true);
  });
});

describe("correcting a site that is already running", () => {
  it("drops the shops, fixes the rows, and keeps what the admin or an owner entered", async () => {
    const sql = sqlite();
    new SiteDb(sql);
    sql.exec("DELETE FROM settings WHERE k='venue_fix_1'");
    const put = (slug: string, owner: string, data: object) => sql.exec("INSERT OR REPLACE INTO venues VALUES(?,?,?,?,?)", slug, "published", owner, JSON.stringify(data), 1);
    const old = VENUES.find((v) => v.slug === TABLE_TENNIS)!;
    const rules = [{ dayType: "weekday", from: 360, to: 1320, price: 60000 }];
    put(TABLE_TENNIS, "", { ...old, sport: "tennis", address: `2V37+CXH ${old.name}, Vĩnh Tuy, Hà Nội`, rules });
    put("owned", "u1", { ...old, slug: "owned", address: "1 Phố A, P, Hà Nội" });
    const shop = "smithson-pickleball-ha-noi-8515";
    put(shop, "", { ...old, slug: shop });

    new SiteDb(sql);
    const read = (slug: string) => JSON.parse((sql.exec("SELECT data FROM venues WHERE slug=?", slug).toArray()[0] as { data: string }).data) as Venue;
    expect(read(TABLE_TENNIS)).toMatchObject({ sport: "bong-ban", address: "Vĩnh Tuy, Hà Nội", rules });
    expect(sql.exec("SELECT slug FROM venues WHERE slug=?", shop).toArray()).toHaveLength(0);
    expect(read("owned").address).toBe("1 Phố A, P, Hà Nội");
  });

  it("takes in the newly found venues once, and empties only what nobody entered", () => {
    const sql = sqlite();
    new SiteDb(sql);
    const first = VENUES.find((v) => !SECOND_BATCH.has(v.slug) && v.slug !== TABLE_TENNIS)!;
    const [added, dropped] = [...SECOND_BATCH];
    const filled = { courts: [1, 2].map((i) => ({ id: `${first.slug.slice(0, 14)}-${i}`, name: `Sân ${i}` })), amenities: ["Trong nhà", "Thảm sân", "Gửi xe máy", "Nước uống"] };
    const rules = [{ dayType: "weekday", from: 360, to: 1320, price: 60000 }];
    const put = (slug: string, owner: string, data: object) => sql.exec("INSERT OR REPLACE INTO venues VALUES(?,?,?,?,?)", slug, "published", owner, JSON.stringify(data), 1);
    const read = (slug: string) => JSON.parse((sql.exec("SELECT data FROM venues WHERE slug=?", slug).toArray()[0] as { data: string }).data) as Venue;
    const has = (slug: string) => sql.exec("SELECT slug FROM venues WHERE slug=?", slug).toArray().length;
    const removed = VENUES.find((v) => !SECOND_BATCH.has(v.slug) && v !== first && v.slug !== TABLE_TENNIS)!.slug;

    sql.exec("DELETE FROM settings WHERE k='venue_add_2'");
    sql.exec("DELETE FROM venues WHERE slug IN (?,?,?)", added, dropped, removed);
    const allDay = VENUES.find((v) => v.open === 0 && v.close === 1440 && v !== first && v.slug !== removed && !SECOND_BATCH.has(v.slug))!;
    put(first.slug, "", { ...first, ...filled, photos: ["https://x/dog.jpg", ...first.photos] });
    put(allDay.slug, "", { ...allDay, open: 360, close: 1320, photos: ["https://x/chosen-by-admin.jpg"] });
    put(TABLE_TENNIS, "", { ...VENUES.find((v) => v.slug === TABLE_TENNIS)!, ...filled, rules });
    put("owned", "u1", { ...first, slug: "owned", ...filled });

    new SiteDb(sql);
    expect(read(first.slug)).toMatchObject({ courts: [], amenities: [], photos: first.photos });
    expect(read(allDay.slug)).toMatchObject({ open: 0, close: 1440, photos: ["https://x/chosen-by-admin.jpg"] });
    expect(read(TABLE_TENNIS)).toMatchObject({ ...filled, rules });
    expect(read("owned")).toMatchObject(filled);
    expect([has(added), has(dropped), has(removed)]).toEqual([1, 1, 0]);

    sql.exec("DELETE FROM venues WHERE slug=?", dropped);
    new SiteDb(sql);
    expect(has(dropped)).toBe(0);
  });
});

describe("opening hours", () => {
  it("are corrected once, except where someone runs the place or set prices", () => {
    const sql = sqlite();
    new SiteDb(sql);
    const [a, b, c, d] = VENUES.filter((v) => v.sessions).map((v) => v.slug);
    const put = (slug: string, owner: string, more: object) => sql.exec("INSERT OR REPLACE INTO venues VALUES(?,?,?,?,?)", slug, "published", owner, JSON.stringify({ ...VENUES.find((v) => v.slug === slug), sessions: undefined, open: 300, close: 420, ...more }), 1);
    const read = (slug: string) => JSON.parse((sql.exec("SELECT data FROM venues WHERE slug=?", slug).toArray()[0] as { data: string }).data) as Venue;
    put(a, "", {}); put(b, "u1", {}); put(c, "", { rules: [{ dayType: "weekday", from: 300, to: 420, price: 60000 }] });
    sql.exec("DELETE FROM settings WHERE k='venue_hours_3'");
    new SiteDb(sql);
    expect(hoursLabel(read(a))).toMatch(/^\d\d:\d\d–\d\d:\d\d và \d\d:\d\d–\d\d:\d\d$/);
    for (const s of [b, c]) expect(hoursLabel(read(s))).toBe("05:00–07:00");
    put(d, "", {});
    new SiteDb(sql);
    expect(hoursLabel(read(d))).toBe("05:00–07:00");
  });
});

describe("what is not known", () => {
  it("is left out rather than made up", () => {
    const v = VENUES.find((x) => x.noHours)!;
    expect(factsLabel(v)).not.toMatch(/\d+ sân|\d\d:\d\d|undefined/);
    expect(VENUES.every((x) => !x.courts.length && !x.amenities.length && !x.description)).toBe(true);
  });
  it("never names the photo store, also in rows written before", () => {
    expect(JSON.stringify(VENUES)).not.toMatch(/cloudinary/i);
    const sql = sqlite();
    new SiteDb(sql);
    const { slug, data } = sql.exec("SELECT slug, data FROM venues LIMIT 1").toArray()[0] as { slug: string; data: string };
    const old = data.replaceAll(/\/api\/img\/c\/(v\d+)\//g, "https://res.cloudinary.com/abc/image/upload/f_auto,q_auto/$1/sport-community/");
    expect(old).toContain("cloudinary");
    sql.exec("UPDATE venues SET data=? WHERE slug=?", old, slug);
    sql.exec("DELETE FROM settings WHERE k='photo_inside_4'");
    new SiteDb(sql);
    expect(sql.exec("SELECT data FROM venues WHERE slug=?", slug).toArray()[0].data).toBe(data);
  });
});
