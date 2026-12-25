#!/usr/bin/env node
/**
 * Walks every feature through the API of a LOCAL copy (npx wrangler dev). Never point it at the live site.
 * Run: node tools/e2e-local.mjs [http://localhost:8787]
 * Accounts, games and venues it creates are thrown away at the end.
 * Sign-ups are limited to 20 an hour, so use a copy with empty data: npx wrangler dev --local --port 8788 --persist-to <thư mục tạm>
 */
import { readFileSync } from "node:fs";
const BASE = process.argv[2] ?? "http://localhost:8787";
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(BASE)) { console.error("Chỉ chạy với bản trên máy."); process.exit(2); }
const adminKey = process.env.ADMIN_KEY ?? readFileSync(new URL("../apps/web/.dev.vars", import.meta.url), "utf8").match(/^ADMIN_KEY\s*=\s*"?([^"\r\n]+)/m)?.[1];

let pass = 0; const bad = [];
const ok = (name, cond, note = "") => { if (cond) pass++; else { bad.push(name); console.log("✗", name, note); } };
class User {
  cookie = "";
  async op(op, body = {}) {
    const r = await fetch(`${BASE}/api/app`, { method: "POST", headers: { "content-type": "application/json", cookie: this.cookie }, body: JSON.stringify({ ...body, op }) });
    const set = r.headers.get("set-cookie"); if (set) this.cookie = set.split(";")[0];
    const j = await r.json(); if (j.snap) this.snap = j.snap;
    return { ...j, status: r.status, result: j.status };
  }
  get me() { return this.snap?.me; }
  match(id) { return this.snap?.matches.find((m) => m.id === id); }
}
const admin = async (op, body = {}) => { const r = await fetch(`${BASE}/api/admin`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${adminKey}` }, body: JSON.stringify({ op, ...body }) }); return { status: r.status, ...(await r.json()) }; };
const rnd = () => `0903${String(Math.floor(1e5 + Math.random() * 8.9e5))}`;
const secret = () => crypto.randomUUID().slice(0, 14);
const vnDay = (add = 0) => new Date(Date.now() + 7 * 3600e3 + add * 864e5).toISOString().slice(0, 10);

const guest = new User();
const [host, player, third, owner] = [new User(), new User(), new User(), new User()];
try {
  /* Browsing without an account */
  await guest.op("sync", { rev: 0 });
  ok("khách thấy danh sách sân", guest.snap.venues.length > 100, guest.snap.venues.length);
  ok("mọi sân có ảnh", guest.snap.venues.every((v) => v.photos.length));
  ok("khách mở kèo bị hỏi đăng nhập", (await guest.op("create-match", {})).status === 401);

  /* Accounts */
  const people = [[host, "Chủ Kèo Thử"], [player, "Người Chơi Thử"], [third, "Hàng Chờ Thử"], [owner, "Chủ Sân Thử"]];
  for (const [u, name] of people) { u.phone = rnd(); u.pass = secret(); u.reg = await u.op("register", { phone: u.phone, name, pass: u.pass }); if (u.reg.code === "too_many") { console.error("Hết 20 lượt đăng ký trong giờ này. Chạy bản với dữ liệu trống, xem đầu tệp."); process.exit(2); } ok(`đăng ký ${name}`, u.reg.status === 200 && u.me, u.reg.error); }
  ok("cấp mã khôi phục", /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(host.reg.recoveryCode ?? ""));
  ok("khu vực để trống", host.me.areas.length === 0);
  ok("trùng số bị từ chối", (await new User().op("register", { phone: host.phone, name: "Ai Đó", pass: secret() })).code === "taken");
  ok("sai mật khẩu bị từ chối", (await new User().op("login", { phone: host.phone, pass: secret() })).status !== 200);
  await player.op("logout"); ok("đăng xuất", !player.me);
  const np = secret(); const reset = await player.op("reset-password", { phone: player.phone, code: player.reg.recoveryCode, pass: np });
  ok("đặt lại mật khẩu bằng mã", reset.status === 200 && player.me && reset.recoveryCode !== player.reg.recoveryCode, reset.error);
  ok("mã cũ hết hiệu lực", (await new User().op("reset-password", { phone: player.phone, code: player.reg.recoveryCode, pass: secret() })).status !== 200);
  const np2 = secret(); ok("đổi mật khẩu", (await player.op("change-password", { currentPass: np, newPass: np2 })).recoveryCode);
  ok("đăng nhập bằng mật khẩu mới", (await player.op("login", { phone: player.phone, pass: np2 })).status === 200);

  /* Profile */
  await player.op("save-me", { areas: ["Quận 1", "Quận 3", "Bình Thạnh", "Quận 10"] });
  ok("tối đa 3 khu vực", player.me.areas.length === 3);
  const sk = await player.op("save-skills", { sport: "bong-da", level: 1, positions: ["cf"], strengths: ["finish"] });
  ok("lưu hồ sơ", sk.profile && player.me.skills["bong-da"], sk.error);
  await guest.op("sync", { rev: 0 });
  const seen = guest.snap.people.find((p) => p.id === player.me.id);
  ok("người chơi hiện trong danh sách", !!seen); ok("số ẩn mặc định", seen && !seen.phone);
  await player.op("save-me", { showPhone: true }); await guest.op("sync", { rev: 0 });
  ok("tự bật hiện số", guest.snap.people.find((p) => p.id === player.me.id)?.phone === player.phone);
  await player.op("save-me", { showPhone: false });

  /* Games */
  const venue = guest.snap.venues[0];
  const game = { sport: venue.sport, venueSlug: venue.slug, date: vnDay(2), start: 1140, duration: 90, min: 2, max: 2, level: "Bình thường", fee: 0, visibility: "public", note: "", needs: [] };
  const made = await host.op("create-match", game); const id = made.id;
  ok("mở kèo", !!id, made.error);
  await guest.op("sync", { rev: 0, look: id }); ok("người ngoài không thấy số chủ kèo", guest.match(id) && !JSON.stringify(guest.snap).includes(host.phone));
  ok("mời người chơi", (await host.op("invite", { id, userId: player.me.id })).status === 200);
  await player.op("sync", { rev: 0 }); const inv = player.snap.invites.find((i) => i.matchId === id);
  ok("nhận lời mời vào kèo", inv && (await player.op("answer", { id: inv.id, yes: true })).status === 200 && player.match(id).hostPhone === host.phone);
  const wait = await third.op("rsvp", { id, want: "going" }); ok("đủ người thì vào hàng chờ", wait.result === "waitlist" || third.match(id).members.some((m) => m.userId === third.me.id && m.status === "waitlist"));
  ok("hàng chờ không thấy số", !third.match(id).hostPhone);
  const chat = player.match(id).chatId;
  ok("gửi tin nhóm kèo", (await player.op("send", { id: chat, text: "Chào mọi người" })).status === 200 && player.snap.messages.some((m) => m.text === "Chào mọi người"));
  ok("người ngoài không gửi được", (await owner.op("send", { id: chat, text: "x" })).status === 403);
  await host.op("poll", { id: chat, question: "Mặc áo gì?", options: ["Đỏ", "Xanh"] }); const poll = host.snap.polls.find((p) => p.chatId === chat);
  await player.op("vote", { id: poll?.id, optionId: "o1" }); ok("bình chọn", player.snap.polls.find((p) => p.id === poll.id).options[1].votes.length === 1);
  ok("đóng bình chọn", (await host.op("close-poll", { id: poll.id })).status === 200);
  await player.op("rsvp", { id, want: "declined" }); await third.op("sync", { rev: 0 });
  ok("người chờ được lên", third.match(id).members.find((m) => m.userId === third.me.id)?.status === "going");
  ok("rời kèo hết thấy số", !player.match(id)?.hostPhone);
  ok("chuyển quyền chủ kèo", (await host.op("transfer-host", { id, userId: third.me.id })).status === 200 && host.match(id).hostId === third.me.id);
  ok("mời ra", (await third.op("kick", { id, userId: host.me.id })).status === 200 && third.match(id).members.find((m) => m.userId === host.me.id)?.status === "declined");
  await player.op("rsvp", { id, want: "going" }); await player.op("rsvp", { id, want: "declined" });
  ok("tối đa 3 lần ra vào một ngày", (await player.op("rsvp", { id, want: "going" })).status === 429);
  ok("hủy cả kèo", (await third.op("cancel-match", { id })).status === 200);
  const past = await admin("put-match", { data: { ...game, date: vnDay(1), hostId: host.me.id } }); await admin("put-match", { id: past.id, data: { date: vnDay(-2) } });
  const lateJoin = await player.op("rsvp", { id: past.id, want: "going", look: past.id });
  ok("không vào được kèo đã chơi xong", lateJoin.status !== 200 && !player.match(past.id)?.hostPhone, lateJoin.error);

  /* Groups */
  const grp = await host.op("create-group", { name: "Nhóm thử" });
  ok("tạo nhóm, vào nhóm, rời nhóm", grp.id && (await player.op("join-chat", { id: grp.id })).status === 200 && (await player.op("leave-chat", { id: grp.id })).status === 200, grp.error);

  /* Venue owner, admin, bookings */
  const photo = venue.photos[0];
  const nv = await owner.op("add-venue", { venue: { ...venue, name: "Sân Thử Nghiệm", photos: [photo, venue.photos[1] ?? photo, venue.photos[2] ?? photo], phone: owner.phone, priceBoards: [photo], rules: ["weekday", "weekend"].map((dayType) => ({ dayType, from: venue.open, to: venue.close, price: 100000 })) } });
  const setPrices = (who, price, extra = {}) => who.op("set-prices", { venueSlug: nv.slug, open: venue.open, close: venue.close, rules: ["weekday", "weekend"].map((dayType) => ({ dayType, from: venue.open, to: venue.close, price })), priceBoards: [photo], ...extra });
  ok("người lạ không sửa được giá", (await setPrices(new User(), 90000)).status === 401);
  ok("giá thiếu ảnh bảng giá bị từ chối", (await setPrices(owner, 90000, { priceBoards: [] })).status === 400);
  ok("chủ sân tự sửa giá", (await setPrices(owner, 100000)).status === 200);
  ok("tải ảnh khi chưa đăng nhập bị chặn", (await fetch(`${BASE}/api/img`, { method: "POST", body: new Uint8Array([255, 216, 255, 224]) })).status === 401);
  ok("chủ sân đăng sân", !!nv.slug, nv.error);
  await guest.op("sync", { rev: 0 }); ok("sân chờ duyệt chưa hiện", !guest.snap.venues.some((v) => v.slug === nv.slug));
  ok("sai mã admin bị chặn", (await fetch(`${BASE}/api/admin`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status === 401);
  ok("admin duyệt sân", (await admin("put-venue", { id: nv.slug, data: { status: "published" } })).status === 200);
  await player.op("sync", { rev: 0 }); const live = player.snap.venues.find((v) => v.slug === nv.slug); ok("sân đã duyệt hiện lên", !!live);
  const slot = { venueSlug: nv.slug, courtId: live?.courts[0].id, date: vnDay(1), start: 1080, slots: 2 };
  const bk = await player.op("book", slot); ok("đặt sân", !!bk.id, bk.error);
  const clash = await host.op("book", slot); ok("trùng giờ bị chặn", clash.status !== 200, clash.error);
  await owner.op("sync", { rev: 0 }); ok("chủ sân xác nhận", (await owner.op("confirm-booking", { id: bk.id })).status === 200);
  ok("người khác không xem được khách đặt", !JSON.stringify((await host.op("sync", { rev: 0 })).snap.bookings.filter((b) => b.id === bk.id)).includes(player.me.id));
  ok("hủy lượt đặt", (await player.op("cancel-booking", { id: bk.id })).status === 200);

  /* Support chat */
  await player.op("contact", { text: "Tin riêng gửi admin" }); const item = (await admin("all")).all.inbox.find((x) => x.text === "Tin riêng gửi admin");
  await admin("reply-inbox", { id: item?.id, data: { reply: "Admin trả lời" } }); await player.op("sync", { rev: 0 });
  ok("admin trả lời trong khung chat", player.snap.support.some((m) => m.text === "Admin trả lời"));
  await guest.op("sync", { rev: 0, thread: player.me.id }); ok("khách không đọc được chat hỗ trợ của người khác", !guest.snap.support.length, JSON.stringify(guest.snap.support));
  await guest.op("contact", { name: "Kẻ Lạ", reach: "0900000000", text: "Chen vào", thread: player.me.id }); await player.op("sync", { rev: 0 });
  ok("khách không chen được vào chat của người khác", !player.snap.support.some((m) => m.text === "Chen vào"));
  const g1 = await guest.op("contact", { name: "Khách Lạ", reach: "0900000000", text: "Khách hỏi" }); await guest.op("sync", { rev: 0, thread: g1.thread });
  ok("khách vẫn chat được với admin", g1.code === "too_many" || guest.snap.support.some((m) => m.text === "Khách hỏi"), g1.error); // 8 messages an hour per address

  /* Admin clears a profile: the recovery code must keep working */
  const code = (await player.op("new-recovery")).recoveryCode; await admin("drop-user-skills", { id: player.me.id });
  ok("admin xóa hồ sơ không làm mất mã khôi phục", (await player.op("reset-password", { phone: player.phone, code, pass: secret() })).status === 200);
  ok("số chủ sân thử được dọn", (await admin("del-venue", { id: nv.slug })).status === 200);
  if (past.id) await admin("del-match", { id: past.id }); if (id) await admin("del-match", { id });
} catch (e) { bad.push(`dừng giữa chừng: ${e.stack}`); } finally {
  for (const u of [host, player, third, owner]) if (u.cookie) await u.op("delete-me").catch(() => {});
}
console.log(`\n${pass} đạt, ${bad.length} lỗi`); for (const b of bad) console.log(" -", b);
process.exit(bad.length ? 1 : 0);
