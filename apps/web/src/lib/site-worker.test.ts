import { beforeEach, describe, expect, it } from "vitest";
import { Fail, SiteDb, type Call } from "../../worker/site";
import { bookableCourts } from "./venue";
import { accept } from "../../worker/assess";
import { sqlite } from "./test-sqlite";

const NOW = Date.UTC(2026, 11, 24, 3); // 10:00 in Vietnam
let clock = NOW;
let db: SiteDb;
const run = (c: Partial<Call> & { op: string }) => db.run(c as Call);

const join = async (name: string, phone: string, sport?: Record<string, unknown>) => {
  const { token } = await run({ op: "register", name, phone, pass: "matkhau123" });
  if (sport) await run({ op: "save-skills", token: token!, sport: "bong-da", level: 1, positions: ["cf"], strengths: ["finish"], ...sport });
  return { token: token!, id: (await db.who(token!))!.id };
};
const snap = async (token?: string, look?: string) => db.snapshot(await db.who(token), false, look);
const game = { op: "create-match", sport: "bong-da", place: "Sân Tao Đàn", date: "2026-12-25", start: 1140, duration: 90, min: 2, max: 4, level: "Bình thường", fee: 0, visibility: "public", note: "", needs: [{ pos: "cf", count: 1 }] };

beforeEach(() => { clock = NOW; db = new SiteDb(sqlite(), () => clock); });

describe("accounts", () => {
  it("signs up, signs in, and refuses wrong passwords and taken numbers", async () => {
    await join("Minh Anh", "0901234568");
    await expect(run({ op: "register", name: "Ai đó", phone: "+84 901 234 568", pass: "matkhau456" })).rejects.toThrow(/đã có tài khoản/);
    await expect(run({ op: "login", phone: "0901234568", pass: "sai mat khau" })).rejects.toThrow(/chưa đúng/);
    const { token } = await run({ op: "login", phone: "0901 234 568", pass: "matkhau123" });
    expect((await snap(token!)).me?.name).toBe("Minh Anh");
    await run({ op: "logout", token: token! });
    expect((await snap(token!)).me).toBeNull();
  });
  it("leaves the area empty until the person picks one", async () => {
    const a = await join("Minh Anh", "0901234568");
    expect((await snap(a.token)).me!.areas).toEqual([]);
    await run({ op: "save-me", token: a.token, name: "Minh Anh B", areas: [] });
    expect((await snap(a.token)).me).toMatchObject({ name: "Minh Anh B", areas: [] });
  });
  it("gives the account to whoever proves the number, and ends the old sessions", async () => {
    const a = await join("Người lạ", "0901234568");
    const { token } = await run({ op: "phone-proved", phone: "0901234568", sms: true });
    expect(await db.who(a.token)).toBeNull();
    expect((await db.who(token!))!.verified).toBe("sms");
    await expect(run({ op: "login", phone: "0901234568", pass: "matkhau123" })).rejects.toThrow(Fail);
  });
  it("blocks unverified numbers only once the site can send codes", async () => {
    const a = await join("Minh Anh", "0901234568");
    await expect(run({ ...game, token: a.token, sms: true })).rejects.toThrow(/Xác thực/);
    expect((await run({ ...game, token: a.token })).id).toBeTruthy();
  });
  it("supports self-service password reset with recovery code and rotates the code", async () => {
    const reg = await run({ op: "register", name: "Hải Đăng", phone: "0902223344", pass: "matkhau123" });
    expect(reg.recoveryCode).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    await expect(run({ op: "reset-password", phone: "0902223344", code: "AAAA-BBBB", pass: "matkhaumoi9" })).rejects.toThrow(/chưa đúng/);
    const reset = await run({ op: "reset-password", phone: "0902223344", code: reg.recoveryCode as string, pass: "matkhaumoi9" });
    expect(reset.token).toBeTruthy();
    expect(reset.recoveryCode).not.toBe(reg.recoveryCode);
    await expect(run({ op: "reset-password", phone: "0902223344", code: reg.recoveryCode as string, pass: "matkhaumoi2" })).rejects.toThrow(/chưa đúng/);
    const logged = await run({ op: "login", phone: "0902223344", pass: "matkhaumoi9" });
    expect(logged.token).toBeTruthy();
  });
});

describe("a game from start to finish", () => {
  it("find, invite, accept, chat", async () => {
    const host = await join("Chủ Kèo", "0901234568");
    const guest = await join("Tiền Đạo", "0912345679", {});
    const found = (await snap(host.token)).people.find((p) => p.id === guest.id)!;
    expect(found.skills["bong-da"]?.strengths).toEqual(["finish"]);
    expect(JSON.stringify(await snap(host.token))).not.toContain("0912345679");

    const { id } = await run({ ...game, token: host.token });
    await run({ op: "invite", token: host.token, id, userId: guest.id, pos: "cf" });
    await expect(run({ op: "invite", token: host.token, id, userId: guest.id })).rejects.toThrow(/đã mời/);
    const s = await snap(guest.token);
    expect(s.invites).toHaveLength(1);
    expect(s.notices[0].text).toContain("Chủ Kèo mời bạn");
    expect(s.matches.find((m) => m.id === id)?.invited).toBeUndefined();

    expect((await run({ op: "answer", token: guest.token, id: s.invites[0].id, yes: true })).status).toBe("going");
    const after = await snap(guest.token);
    const m = after.matches.find((x) => x.id === id)!;
    expect(m.members.map((x) => x.pos)).toContain("cf");
    await run({ op: "send", token: guest.token, id: m.chatId, text: "Mình tới sớm" });
    const hostSnap = await snap(host.token);
    expect(hostSnap.messages.some((x) => x.text === "Mình tới sớm")).toBe(true);
    expect(hostSnap.notices.some((n) => n.text.includes("Tiền Đạo") && n.text.includes("Mình tới sớm") && n.href === `/nhom/xem/?id=${m.chatId}`)).toBe(true);
    expect(hostSnap.matches.find((x) => x.id === id)?.invited?.[0].status).toBe("yes");
  });
  it("keeps chats, private games and other people's rights closed", async () => {
    const host = await join("Chủ Kèo", "0901234568");
    const other = await join("Người Khác", "0912345679");
    const { id } = await run({ ...game, token: host.token, visibility: "private" });
    const m = (await snap(host.token)).matches[0];
    expect((await snap(other.token)).matches).toHaveLength(0);
    expect((await snap(other.token, id as string)).matches).toHaveLength(1);
    expect((await snap(other.token, id as string)).messages).toHaveLength(0);
    await expect(run({ op: "send", token: other.token, id: m.chatId, text: "xin chào" })).rejects.toThrow(/chưa ở trong nhóm/);
    await expect(run({ op: "cancel-match", token: other.token, id })).rejects.toThrow(Fail);
    await expect(run({ op: "join-chat", token: other.token, id: m.chatId })).rejects.toThrow(Fail);
    await expect(run({ ...game, op: "create-match" })).rejects.toThrow(/đăng nhập/);
  });
  it("gives the host's number only to people who are in the game", async () => {
    const host = await join("Chủ Kèo", "0901234568");
    const guest = await join("Người Vào", "0912345679");
    const late = await join("Hàng Chờ", "0923456780");
    const stranger = await join("Người Ngoài", "0934567891");
    const { id } = await run({ ...game, token: host.token, max: 2 }) as { id: string };
    const phone = async (token?: string) => (await snap(token, id)).matches.find((m) => m.id === id)!.hostPhone;
    expect(await phone(guest.token)).toBeUndefined();
    await run({ op: "rsvp", token: guest.token, id, want: "going" });
    await run({ op: "rsvp", token: late.token, id, want: "going" });
    expect(await phone(host.token)).toBe("0901234568");
    expect(await phone(guest.token)).toBe("0901234568");
    for (const t of [undefined, stranger.token, late.token]) expect(await phone(t)).toBeUndefined();
    expect(JSON.stringify(await snap(undefined, id))).not.toContain("0901234568");
    await run({ op: "rsvp", token: guest.token, id, want: "declined" });
    expect(await phone(guest.token)).toBeUndefined();
  });
  it("closes a game once it has been played", async () => {
    const host = await join("Chủ Kèo", "0901234568");
    const guest = await join("Đến Muộn", "0912345679");
    const { id } = await run({ ...game, token: host.token }) as { id: string };
    clock = NOW + 3 * 86_400_000;
    await expect(run({ op: "rsvp", token: guest.token, id, want: "going" })).rejects.toThrow(/đã chơi xong/);
    expect((await snap(guest.token, id)).matches.find((m) => m.id === id)?.hostPhone).toBeUndefined();
  });
  it("leaves out people who switched themselves off", async () => {
    const host = await join("Chủ Kèo", "0901234568");
    const guest = await join("Ẩn Danh", "0912345679", { open: false });
    expect((await snap(host.token)).people.some((p) => p.id === guest.id)).toBe(false);
    const { id } = await run({ ...game, token: host.token });
    await expect(run({ op: "invite", token: host.token, id, userId: guest.id })).rejects.toThrow(/không nhận/);
  });
});

describe("bookings", () => {
  const price = async () => {
    const v = db.admin().venues[0];
    await db.manage({ op: "put-venue", id: v.slug, data: { rules: [{ dayType: "weekday", from: v.open, to: v.close, price: 200000 }] } });
    return { op: "book", venueSlug: v.slug, courtId: bookableCourts(v)[0].id, date: "2026-12-25", start: 1080, slots: 2 };
  };
  it("takes the price from the venue, never two people at once, and hides who booked", async () => {
    const want = await price();
    const a = await join("Khách Một", "0901234568");
    const b = await join("Khách Hai", "0912345679");
    const { id } = await run({ ...want, token: a.token, total: 1 });
    await expect(run({ ...want, token: b.token, start: 1110 })).rejects.toThrow(/vừa có người đặt/);
    const mine = (await snap(a.token)).bookings.find((x) => x.id === id)!;
    expect([mine.total, mine.deposit, mine.status]).toEqual([200000, 0, "pending"]);
    const seen = (await snap(b.token)).bookings;
    expect(seen.some((x) => x.id === id)).toBe(false);
    const theirs = seen.find((x) => x.start === mine.start && x.courtId === mine.courtId)!;
    expect([theirs.userId, theirs.guestName, theirs.guestPhone, theirs.total]).toEqual([null, undefined, undefined, 0]);
    await expect(run({ op: "cancel-booking", token: b.token, id })).rejects.toThrow(Fail);
  });
});

describe("admin", () => {
  it("adds, edits and removes venues and people", async () => {
    const { id } = await db.manage({ op: "put-venue", data: { name: "Sân Đông Á", sport: "bong-da", address: "12 Trần Phú, Quận 5", district: "Quận 5", photos: ["/api/img/img-1", "https://evil.example/x.png"], courts: [] } });
    const v = (await snap()).venues.find((x) => x.slug === id)!;
    expect(v.photos).toEqual(["/api/img/img-1"]);
    expect(v.slug).toMatch(/^san-dong-a-/);
    await db.manage({ op: "put-venue", id, data: { status: "hidden" } });
    expect((await snap()).venues.some((x) => x.slug === id)).toBe(false);
    await db.manage({ op: "del-venue", id });
    expect(db.admin().venues.some((x) => x.slug === id)).toBe(false);

    const u = await join("Sẽ Bị Khóa", "0901234568");
    await db.manage({ op: "put-user", id: u.id, data: { banned: true, open: true } });
    expect(await db.who(u.token)).toBeNull();
    await expect(run({ op: "login", phone: "0901234568", pass: "matkhau123" })).rejects.toThrow(/bị khóa/);
  });
  it("keeps a member's chat with the admin away from visitors who know their id", async () => {
    const u = await join("Minh Anh", "0901234568");
    await run({ op: "contact", token: u.token, text: "Chuyện riêng" });
    expect((await snap(u.token)).support).toHaveLength(1);
    expect(db.snapshot(null, false, undefined, u.id).support).toEqual([]);
    const guest = await run({ op: "contact", name: "Kẻ lạ", reach: "0900000000", text: "Chen vào", thread: u.id });
    expect(guest.thread).not.toBe(u.id);
    expect((await snap(u.token)).support).toHaveLength(1);
    expect(db.snapshot(null, false, undefined, String(guest.thread)).support).toHaveLength(1);
  });
  it("clears a profile without taking the recovery code", async () => {
    const { token, recoveryCode } = await run({ op: "register", name: "Hải Đăng", phone: "0902223344", pass: "matkhau123" });
    await db.manage({ op: "drop-user-skills", id: (await db.who(token!))!.id });
    expect((await run({ op: "reset-password", phone: "0902223344", code: recoveryCode as string, pass: "matkhaumoi9" })).token).toBeTruthy();
  });
  it("cancels the games of someone who is removed", async () => {
    const host = await join("Chủ Kèo", "0901234568");
    const guest = await join("Khách", "0912345679");
    const { id } = await run({ ...game, token: host.token });
    await run({ op: "rsvp", token: guest.token, id, want: "going" });
    await db.manage({ op: "del-user", id: host.id });
    expect((await snap(guest.token)).matches.find((m) => m.id === id)?.cancelled).toBe(true);
  });
  it("never tells visitors which venues are stand-ins", async () => {
    expect(db.admin().venues.every((v) => v.sample)).toBe(true);
    expect(JSON.stringify((await snap()).venues)).not.toContain("sample");
  });
  it("edits a player's profile, opens a game and moves a booking", async () => {
    const u = await join("Người Chơi", "0901234568");
    await db.manage({ op: "put-skills", id: u.id, data: { sport: "bong-da", level: 1, positions: ["cf"], strengths: ["finish"] } });
    expect(db.admin().users[0].skills["bong-da"]?.positions).toEqual(["cf"]);
    await db.manage({ op: "put-skills", id: u.id, data: { sport: "bong-da", remove: true } });
    expect(db.admin().users[0].skills["bong-da"]).toBeUndefined();

    const { id } = await db.manage({ op: "put-match", data: { ...game, hostId: u.id } });
    expect((await snap(u.token)).matches.find((m) => m.id === id)?.hostId).toBe(u.id);

    const v = db.admin().venues[0];
    const at = { venueSlug: v.slug, courtId: bookableCourts(v)[0].id, date: "2026-12-25", slots: 2, guestName: "Khách gọi" };
    const one = await db.manage({ op: "add-booking", data: { ...at, start: 1080 } });
    const two = await db.manage({ op: "add-booking", data: { ...at, start: 1140 } });
    await expect(db.manage({ op: "put-booking", id: String(two.id), data: { start: 1110 } })).rejects.toThrow(/đã có người đặt/);
    await db.manage({ op: "put-booking", id: String(one.id), data: { status: "cancelled" } });
    await db.manage({ op: "put-booking", id: String(two.id), data: { start: 1110, guestName: "Khách đổi giờ" } });
    expect(db.admin().bookings.find((b) => b.id === two.id)).toMatchObject({ start: 1110, guestName: "Khách đổi giờ", status: "confirmed" });
  });
  it("takes a removed photo off its venue, but never leaves a venue without one", async () => {
    const i = db.addImage("image/png", new Uint8Array([1]).buffer, "admin");
    const v = db.admin().venues[0];
    await db.manage({ op: "put-venue", id: v.slug, data: { photos: [i.url] } });
    await expect(db.manage({ op: "del-image", id: i.id })).rejects.toThrow(/ảnh duy nhất/);
    await db.manage({ op: "put-venue", id: v.slug, data: { photos: [i.url, v.photos[0]] } });
    await db.manage({ op: "del-image", id: i.id });
    expect(db.admin().venues.find((x) => x.slug === v.slug)!.photos).toEqual([v.photos[0]]);
    expect(db.image(i.id)).toBeUndefined();
  });
  it("changes the site's logo and name, and takes only its own photos", async () => {
    const i = db.addImage("image/png", new Uint8Array([1]).buffer, "admin");
    await db.manage({ op: "put-brand", data: { name: "  Sân <b>Ta</b> ", logo: i.url, hero: "Chơi thôi", tagline: "" } });
    expect((await snap()).brand).toEqual({ name: "Sân b Ta /b", logo: i.url, hero: "Chơi thôi" });
    for (const logo of ["https://evil.test/x.png", "javascript:alert(1)", "/api/img/../admin", "data:image/svg+xml,<svg/>"]) await expect(db.manage({ op: "put-brand", data: { logo } })).rejects.toThrow(/không dùng được/);
    await expect(run({ op: "put-brand", data: { name: "Hack" } } as never)).rejects.toThrow();
    await db.manage({ op: "del-image", id: i.id });
    expect((await snap()).brand).toEqual({ name: "Sân b Ta /b", hero: "Chơi thôi" });
    await db.manage({ op: "put-brand", data: {} });
    expect((await snap()).brand).toEqual({});
  });
  it("lists photos kept in the photo store and says which one to delete there", async () => {
    const url = "/api/img/c/v1798119355/uploads/abc.jpg";
    db.noteImage(url, 1234, "admin");
    db.noteImage("https://evil.test/x.jpg", 1, "admin");
    expect(db.admin().images).toMatchObject([{ url, size: 1234, by: "admin" }]);
    expect(await db.manage({ op: "del-image", id: "c/v1798119355/uploads/abc.jpg" })).toEqual({ gone: url });
    expect(db.admin().images).toEqual([]);
    expect(await db.manage({ op: "del-image", id: "c/v1798119355/venues/cua-trang.jpg" })).toEqual({});
  });
  it("edits every part of a person, and never leaves them without a way in", async () => {
    const a = await join("Minh Anh", "0901234568"), b = await join("Hải Đăng", "0902223344");
    const put = (id: string, data: Record<string, unknown>) => db.manage({ op: "put-user", id, data: { open: true, ...data } });
    await put(a.id, { mail: " Anh@Example.com ", bio: "Đá <tối>", areas: ["Quận 5", "Quận 5", "Quận 1", "Quận 3", "Quận 7"], showPhone: true, avatar: "/api/img/c/v1/uploads/a.jpg" });
    expect(db.admin().users.find((u) => u.id === a.id)).toMatchObject({ mail: "anh@example.com", bio: "Đá tối", area: "Quận 5", areas: ["Quận 5", "Quận 1", "Quận 3"], showPhone: true, avatar: "/api/img/c/v1/uploads/a.jpg" });
    expect((await snap(a.token)).me!.areas).toEqual(["Quận 5", "Quận 1", "Quận 3"]);
    await expect(put(b.id, { mail: "anh@example.com" })).rejects.toThrow(/tài khoản khác/);
    await expect(put(b.id, { mail: "khong phai email" })).rejects.toThrow(/Email chưa đúng/);
    await expect(put(b.id, { avatar: "https://evil.test/a.jpg" })).rejects.toThrow(/không dùng được/);
    await expect(put(b.id, { phone: "" })).rejects.toThrow(/chỉ vào bằng số/);
    await put(a.id, { phone: "" });
    await expect(put(a.id, { mail: "" })).rejects.toThrow(/chỉ vào bằng email/);
    expect(await put(a.id, { avatar: "" })).toEqual({ id: a.id, gone: "/api/img/c/v1/uploads/a.jpg" });
    expect(db.admin().users.find((u) => u.id === a.id)).toMatchObject({ phone: "", mail: "anh@example.com", bio: "Đá tối" });
    expect(JSON.stringify((await snap()).people)).not.toMatch(/example\.com|090/);
    const made = await db.manage({ op: "put-user", data: { name: "Người mới", mail: "moi@example.com", areas: ["Quận 1"], open: true } });
    expect(db.admin().users.find((u) => u.id === made.id)).toMatchObject({ phone: "", mail: "moi@example.com", areas: ["Quận 1"] });
  });
  it("moves people in and out of a game, and hands it to someone else", async () => {
    const [a, b, c] = [await join("Chủ Kèo", "0901234568"), await join("Người Hai", "0902223344"), await join("Người Ba", "0903334455")];
    const { id } = await run({ ...game, max: 2, needs: [], token: a.token });
    const m = () => db.admin().matches.find((x) => x.id === id)!;
    const going = () => m().members.filter((x) => x.status === "going").map((x) => x.userId).sort();
    const go = (op: string, userId: string) => db.manage({ op, id: String(id), data: { userId } });
    await go("match-add", b.id);
    expect(going()).toEqual([a.id, b.id].sort());
    await expect(go("match-add", c.id)).rejects.toThrow(/đủ người/);
    await expect(go("match-drop", a.id)).rejects.toThrow(/chủ kèo/);
    await expect(db.manage({ op: "put-match", id: String(id), data: { hostId: c.id } })).rejects.toThrow(/đủ người/);
    await db.manage({ op: "put-match", id: String(id), data: { hostId: b.id } });
    expect(m().hostId).toBe(b.id);
    await go("match-drop", a.id);
    expect(going()).toEqual([b.id]);
    expect((await snap(a.token)).notices.some((n) => /không còn trong kèo/.test(n.text))).toBe(true);
    await db.manage({ op: "put-match", id: String(id), data: { hostId: c.id } });
    expect([m().hostId, going()]).toEqual([c.id, [b.id, c.id].sort()]);
  });
  it("edits a group without showing what is written in it", async () => {
    const [a, b, c] = [await join("Trưởng Nhóm", "0901234568"), await join("Người Hai", "0902223344"), await join("Người Ba", "0903334455")];
    const { id } = await run({ op: "create-group", token: a.token, name: "Nhóm cũ" });
    await run({ op: "join-chat", id, token: b.token } as never);
    await run({ op: "send", id, text: "chuyện riêng của nhóm", token: a.token } as never);
    expect(JSON.stringify(db.admin())).not.toContain("chuyện riêng của nhóm");
    const put = (data: Record<string, unknown>) => db.manage({ op: "put-group", id: String(id), data });
    await expect(put({ hostId: c.id })).rejects.toThrow(/trong nhóm/);
    await put({ name: "Nhóm mới", hostId: b.id, memberIds: [b.id, c.id] });
    expect(db.admin().groups).toMatchObject([{ name: "Nhóm mới", hostId: b.id, memberIds: [b.id] }]);
    await db.manage({ op: "del-group", id: String(id) });
    expect(db.admin().groups).toEqual([]);
    const g = await run({ ...game, token: a.token });
    await expect(db.manage({ op: "del-group", id: db.admin().matches.find((x) => x.id === g.id)!.chatId })).rejects.toThrow(/phần Kèo/);
  });
  it("keeps photos and messages from the contact form", async () => {
    const i = db.addImage("image/png", new Uint8Array([1, 2, 3]).buffer, "admin");
    expect([...new Uint8Array(db.image(i.id)!.bytes)]).toEqual([1, 2, 3]);
    await run({ op: "contact", name: "Lan", reach: "0901234568", text: "Cho mình hỏi" });
    expect(db.admin().inbox[0].text).toBe("Cho mình hỏi");
  });
  it("supports host transfer, kick, 1-hour cancel lock, 3x/day anti-spam, 3 areas, optional phone, GPS alert and admin support chat", async () => {
    const host = await join("Chủ Kèo", "0901234568", {});
    const guest = await join("Thành Viên", "0912345679", {});

    // 3 preferred areas + optional showPhone
    await run({ op: "save-me", token: guest.token, areas: ["Quận 1", "Quận 3", "Bình Thạnh", "Quận 10"], showPhone: true });
    const sHost = await snap(host.token);
    const listedGuest = sHost.people.find((p) => p.id === guest.id)!;
    expect(listedGuest.areas).toEqual(["Quận 1", "Quận 3", "Bình Thạnh"]);
    expect(listedGuest.phone).toBe("0912345679");

    // Host phone after joining + anti-spam 3x/day
    const { id } = await run({ ...game, token: host.token });
    expect((await snap(guest.token)).matches.find((m) => m.id === id)?.hostPhone).toBeUndefined();
    await run({ op: "rsvp", token: guest.token, id, want: "going" });     // 1
    await run({ op: "rsvp", token: guest.token, id, want: "declined" });  // 2
    await run({ op: "rsvp", token: guest.token, id, want: "going" });     // 3
    await expect(run({ op: "rsvp", token: guest.token, id, want: "declined" })).rejects.toThrow(/tối đa 3 lần/);

    // Transfer host + kick
    await run({ op: "transfer-host", token: host.token, id, userId: guest.id });
    expect((await snap(guest.token)).matches.find((m) => m.id === id)?.hostId).toBe(guest.id);
    await run({ op: "kick", token: guest.token, id, userId: host.id });
    expect((await snap(guest.token)).matches.find((m) => m.id === id)?.members.find((x) => x.userId === host.id)?.status).toBe("declined");

    // 1-hour cancel lock + request-leave
    // NOW is 2026-12-24 10:00 VN (600 min). Create a match at 10:30 VN (630 min -> 30 min away)
    const soon = await run({ ...game, token: host.token, date: "2026-12-24", start: 630 });
    await run({ op: "rsvp", token: guest.token, id: soon.id, want: "going" });
    await expect(run({ op: "rsvp", token: guest.token, id: soon.id, want: "declined" })).rejects.toThrow(/1 tiếng/);
    await run({ op: "request-leave", token: guest.token, id: soon.id });
    expect((await snap(host.token)).matches.find((m) => m.id === soon.id)?.leaveRequests?.some((r) => r.userId === guest.id)).toBe(true);

    // GPS safety alert
    await expect(run({ op: "safety-alert", token: guest.token, matchId: soon.id, trustedName: "Mẹ", trustedPhone: "0903214615", venueName: "Sân Tao Đàn", reason: "Lệch GPS", lat: 10.77, lng: 106.69 })).rejects.toThrow(/tạm đóng/);
    expect(db.admin().inbox).toHaveLength(0);

    // Support chatbot thread + admin reply
    const msg = await run({ op: "contact", token: guest.token, text: "Hỏi về sân ạ" });
    await db.manage({ op: "reply-inbox", id: String(msg.id), data: { reply: "Admin đã nhận tin nhé" } });
    const sup = (await snap(guest.token)).support;
    expect(sup.map((x) => [x.sender, x.text])).toEqual([["user", "Hỏi về sân ạ"], ["admin", "Admin đã nhận tin nhé"]]);
  });
});

describe("wording from the model", () => {
  const ok = { best: "cf", summary: "Bạn hợp đá cắm nhờ dứt điểm gần. Tìm kèo mức bình thường.", tips: ["Tập chạm bóng một nhịp."] };
  it("accepts a known position and plain sentences only", () => {
    expect(accept("bong-da", ok)?.best).toBe("cf");
    expect(accept("bong-da", { ...ok, best: "goalie" })).toBeNull();
    expect(accept("bong-da", { ...ok, summary: `${ok.summary} Xem https://a.b` })).toBeNull();
    expect(accept("bong-da", { ...ok, summary: "Bạn được 95 điểm, đứng đầu danh sách người chơi." })).toBeNull();
  });
});

describe("notifications", () => {
  it("marks one as read, then the rest", async () => {
    const host = await join("Chủ Kèo", "0903456789", {});
    const { id } = await run({ ...game, token: host.token });
    for (const [n, p] of [["Khách Một", "0901234568"], ["Khách Hai", "0912345679"]]) {
      const g = await join(n, p, {});
      await run({ op: "rsvp", token: g.token, id, want: "going" });
    }
    const list = (await snap(host.token)).notices;
    expect(list.length).toBeGreaterThan(1);
    await run({ op: "read", token: host.token, id: list[0].id });
    const now = (await snap(host.token)).notices;
    expect(now.find((x) => x.id === list[0].id)?.read).toBe(true);
    expect(now.filter((x) => !x.read)).toHaveLength(list.filter((x) => !x.read).length - 1);
    await run({ op: "read", token: host.token });
    expect((await snap(host.token)).notices.every((x) => x.read)).toBe(true);
  });
});

describe("the owner's own prices", () => {
  const PIC = "/assets/venues/a.jpg";
  const day = (over: object = {}) => ({ dayType: "weekday", from: 360, to: 1320, price: 100_000, ...over });
  const open = async () => {
    const o = await join("Chủ Sân", "0903456789");
    const { slug } = await run({ op: "add-venue", token: o.token, venue: { name: "Sân Của Tôi", address: "12 Lê Lợi, Quận 1", district: "Quận 1", sport: "tennis", photos: [PIC], open: 360, close: 1320 } });
    await db.manage({ op: "put-venue", id: slug as string, data: { status: "published" } });
    const set = (body: object = {}, token = o.token) => run({ op: "set-prices", token, venueSlug: slug, open: 360, close: 1320, rules: [day()], priceBoards: [PIC], ...body });
    const mine = async () => (await snap()).venues.find((v) => v.slug === slug)!;
    return { ...o, slug: slug as string, set, mine };
  };
  it("shows at once, keeps the venue published, and is what the next booking costs", async () => {
    const o = await open();
    await o.set({ rules: [day({ from: 1020, price: 200_000 }), day({ to: 1020 })] });
    expect(await o.mine()).toMatchObject({ status: "published", ownerId: o.id, name: "Sân Của Tôi", rules: [{ from: 360, price: 100_000 }, { from: 1020, price: 200_000 }] });
    const p = await join("Người Chơi", "0912345679");
    const v = await o.mine();
    await run({ op: "book", token: p.token, venueSlug: o.slug, courtId: bookableCourts(v)[0].id, date: "2026-12-25", start: 990, slots: 2 });
    expect((await snap(p.token)).bookings[0].total).toBe(150_000);
    await o.set({ rules: [day({ price: 500_000 })] });
    expect((await snap(p.token)).bookings[0].total).toBe(150_000);
  });
  it("only listens to the owner", async () => {
    const o = await open(), other = await join("Người Lạ", "0912345679");
    await expect(o.set({}, other.token)).rejects.toThrow(/Không tìm thấy/);
    await expect(o.set({}, "")).rejects.toThrow(/đăng nhập/);
    await expect(o.set({ venueSlug: (await snap()).venues.find((v) => !v.ownerId)!.slug })).rejects.toThrow(/Không tìm thấy/);
    expect((await o.mine()).rules).toEqual([]);
  });
  it("refuses a list that cannot be right, and leaves the old one", async () => {
    const o = await open();
    await o.set();
    for (const [body, why] of [
      [{ rules: [day(), day({ from: 600, to: 720 })] }, /trùng/], [{ rules: [day({ to: 1380 })] }, /ngoài giờ/], [{ rules: [day({ price: 500 })] }, /10.000đ/],
      [{ rules: [day({ from: 720, to: 600 })] }, /trước giờ kết thúc/], [{ rules: [day({ from: 375 })] }, /30 phút/], [{ open: 1320, close: 360 }, /trước giờ đóng/],
    ] as const) await expect(o.set(body)).rejects.toThrow(why);
    expect((await o.mine()).rules).toEqual([day()]);
  });
  it("can go back to having no price", async () => {
    const o = await open();
    await o.set();
    // A price needs no photo, and an address from elsewhere is never kept.
    for (const priceBoards of [[], ["https://evil.test/a.jpg"]]) {
      await o.set({ priceBoards });
      expect((await o.mine()).rules).toHaveLength(1);
      expect((await o.mine()).priceBoards).toBeUndefined();
    }
    await o.set({ rules: [], priceBoards: [] });
    expect((await o.mine()).rules).toEqual([]);
    expect((await o.mine()).priceBoards).toBeUndefined();
  });
});

describe("what is left of a person", () => {
  it("signs other devices out when the password changes", async () => {
    const a = await join("Minh Anh", "0901234568");
    const { token: phone } = await run({ op: "login", phone: "0901234568", pass: "matkhau123" });
    await run({ op: "change-password", token: a.token, currentPass: "matkhau123", newPass: "matkhaumoi9" });
    expect(await db.who(phone!)).toBeNull();
    expect((await db.who(a.token))?.id).toBe(a.id);
  });
  it("takes messages to the admin, and the number in reports, away with the account", async () => {
    const a = await join("Minh Anh", "0901234568"), b = await join("Bảo", "0912345679");
    await run({ op: "contact", token: a.token, text: "Cho mình hỏi" });
    await run({ op: "report", token: b.token, userId: a.id, reason: "Không đến" });
    await run({ op: "delete-me", token: a.token });
    const all = db.admin();
    expect(JSON.stringify([all.inbox, all.users])).not.toMatch(/0901234568|Cho mình hỏi/);
    expect(all.inbox).toHaveLength(1);
  });
  it("leaves no name, words or number of a deleted person with anyone else", async () => {
    const host = await join("Chủ Kèo", "0901234568"), b = await join("Bình (Thanh) Viên", "0912345679"), c = await join("Bình", "0923456780");
    const { id } = await run({ ...game, token: host.token }) as { id: string };
    const chat = (await snap(host.token)).matches[0].chatId;
    for (const x of [b, c]) await run({ op: "rsvp", token: x.token, id, want: "going" });
    await run({ op: "send", token: b.token, id: chat, text: "Chào, mình là Bình Thanh" });
    await run({ op: "poll", token: b.token, id: chat, question: "Mấy giờ tới?", options: ["7h", "8h"] });
    await run({ op: "send", token: c.token, id: chat, text: "Bình đây" });
    await run({ op: "report", token: c.token, userId: b.id, reason: "Không đến" });
    await run({ op: "contact", name: "Bình (Thanh) Viên", reach: "0912 345 679", text: "Gọi lại cho tôi" });
    await run({ op: "add-venue", token: b.token, venue: { name: "Sân Nhà Bình", address: "12 Lê Lợi, Quận 1", district: "Quận 1", sport: "tennis", photos: ["/assets/venues/a.jpg"], phone: "0912 345 679" } });
    await run({ op: "delete-me", token: b.token });
    const seen = JSON.stringify([await snap(host.token), await snap(c.token), db.admin()].map((x) => ({ ...x, venues: x.venues.filter((v) => v.name.includes("Nhà Bình") || v.ownerId) })));
    expect(seen).not.toMatch(/Thanh|0912345679|0912 345 679|Mấy giờ|Gọi lại|Sân Nhà Bình/);
    expect(seen).toContain("Một người chơi tham gia kèo.");
    expect(seen).toContain("Bình tham gia kèo.");
    expect(seen).toContain("Bình đây");
    expect((await snap(host.token)).matches[0].members.filter((m) => m.status === "going")).toHaveLength(2);
  });
  it("keeps a published venue but not its owner's personal number", async () => {
    const o = await join("Chủ Sân", "0903456789");
    const { slug } = await run({ op: "add-venue", token: o.token, venue: { name: "Sân Còn Lại", address: "12 Lê Lợi, Quận 1", district: "Quận 1", sport: "tennis", photos: ["/assets/venues/a.jpg"], phone: "0903 456 789" } });
    await db.manage({ op: "put-venue", id: slug as string, data: { status: "published" } });
    await run({ op: "delete-me", token: o.token });
    expect(db.venue(slug as string)).toMatchObject({ status: "published", ownerId: "", phone: "" });
  });
});
