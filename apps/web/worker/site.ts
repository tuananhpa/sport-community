/**
 * Everything people share: accounts, venues, games, invitations, chats, bookings, photos. One SQLite object for the site.
 * Site (the Durable Object) only moves requests in and out; the rules live in SiteDb, which the tests run on plain SQLite.
 */
import { cleanAnswers, assess } from "../src/lib/assess";
import { LEVELS, SECOND_BATCH, SPORTS, VENUES, sportById, type Person, type SportId, type Venue } from "../src/lib/data";
import { bookableCourts, cleanAddress, cleanDescription } from "../src/lib/venue";
import { FEATURES } from "../src/lib/features";
import { rsvp, type Member } from "../src/lib/match";
import { looksFake, normalizePhone } from "../src/lib/phone";
import { SAFETY_ALERT } from "../src/lib/safety";
import { INSIDE, insideUrl } from "./cloudinary";
import { cleanEmail, isEmail } from "./notify";
import { Outbox, syncReady, type SyncEnv } from "./sync";
import { dayTypeOf, minToHHMM, rangePrice, type PriceRule, priceListError } from "../src/lib/pricing";
import { openNeeds, positionOf, type Need, type SportProfile } from "../src/lib/skills";
import type { AdminData, AdminImage, Booking, Brand, Chat, Contact, Inbox, Invite, InviteStatus, Match, Me, Message, Notice, Poll, Role, Snapshot, SupportMessage } from "../src/lib/types";

type Val = string | number | null | ArrayBuffer;
type Row = Record<string, Val>;
export type Sql = { exec(q: string, ...b: Val[]): { toArray(): Row[] } };

/** A refusal the visitor should read. */
export class Fail extends Error {
  constructor(message: string, public code = "refused", public status = 400) { super(message); }
}

const MIN = 60_000;
const DAY = 86_400_000;
const SESSION = 60 * DAY;
export const MAX_IMAGE = 1_500_000;

const str = (x: unknown, max: number) => String(x ?? "").replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, max);
const int = (x: unknown, lo: number, hi: number, or = lo) => { const n = Math.round(Number(x)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : or; };
const uid = (p: string) => `${p}-${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
/** A signed-in person's thread is their public id, so a visitor may only name a thread that was made for a visitor. */
const guestThread = (x: unknown) => { const t = str(x, 60); return /^sup-[0-9a-f]{16}$/.test(t) ? t : ""; };
/** Short fingerprint: the same text always gives the same tag. */
const tagOf = (s: string) => { let a = 0x811c9dc5, b = 5381; for (let i = 0; i < s.length; i++) { const k = s.charCodeAt(i); a = Math.imul(a ^ k, 0x01000193); b = (Math.imul(b, 33) + k) | 0; } return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`; };
const code = () => "SC" + crypto.randomUUID().replace(/-/g, "").slice(0, 5).toUpperCase();
const hue = (id: string) => { let x = 7; for (const c of id) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x % 360; };
const isSport = (x: unknown): x is SportId => SPORTS.some((s) => s.id === x);
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b as ArrayBuffer)].map((x) => x.toString(16).padStart(2, "0")).join("");
const enc = new TextEncoder();
const sha = async (s: string) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
const hashPass = async (pass: string, salt: string) => {
  const key = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 100_000 }, key, 256));
};
/** Only our own photos: bundled ones and uploads, always by our own address. */
const photo = (x: unknown) => {
  const s = String(x ?? "").trim();
  if (s.includes("..")) return null;
  if (/^\/assets\/[\w./-]+$/.test(s) || /^\/api\/img\/[\w-]+$/.test(s)) return s;
  const inside = insideUrl(s);
  return INSIDE.test(inside) ? inside : null;
};
const photos = (x: unknown, max: number) => (Array.isArray(x) ? x.map(photo).filter((p): p is string => !!p).slice(0, max) : []);

/** `tg`: the Telegram chat that proved this number and gets its codes. */
type UserData = { skills?: Me["skills"]; areas?: string[]; showPhone?: boolean; recoveryHash?: string; avatar?: string; bio?: string; tg?: string; mail?: string; google?: string };
/** Profile photos carry a mark of their owner, so nobody can use, or have deleted, a photo that is not theirs. */
export const avatarMark = async (user: string) => (await sha(`avatar:${user}`)).slice(0, 16);
type User = { id: string; phone: string | null; salt: string; hash: string; name: string; area: string; role: Role; verified: "sms" | "admin" | null; banned: number; open: number; data: string; created: number; seen: number };
type Op = Record<string, unknown> & { op: string };
export type Call = Op & { token?: string; sms?: boolean; tg?: boolean; mail?: boolean; googleId?: string; look?: string; thread?: string; rev?: number; as?: string; venueTag?: string };

/** Shops that sell gear and have no court: their own photos show shelves and rackets. */
const NOT_VENUES = ["smithson-pickleball-ha-noi-8515", "bissport-phu-nhuan-pickleball-cau-long-bong-ban-hcm-7436", "hung-anh-bong-ban-ha-noi-1998", "bong-ban-duy-hung-ha-noi-2852"];
/** Listed under the wrong sport or province, or with a garbled address. */
const WRONG_FIELDS = ["hv-pickleball-club-dong-nai-4102", "san-tennis-mega-ruby-khang-dien-dong-nai-5869", "clb-bong-ban-156-lac-trung-156-table-tennis-pingpo-ha-noi-6926", "san-pickleball-dai-hoc-the-duc-the-thao-tp-hcm-dong-nai-9292"];

/** The same facilities were written on every venue of a sport, whatever the place has. */
const FILLED_IN = ["Trong nhà|Thảm sân|Gửi xe máy|Nước uống", "Sân chuẩn|Đèn tối|Gửi xe máy|Nước uống", "Cỏ nhân tạo|Đèn tối|Gửi xe máy|Nước uống", "Đèn tối|Gửi xe máy|Nước uống", "Trong nhà|Bàn thi đấu|Gửi xe máy", "Rổ chuẩn|Đèn tối|Gửi xe máy", "Lưới chuẩn|Gửi xe máy|Nước uống"];

export class SiteDb {
  private burst = new Map<string, number[]>();
  /** Moves on every write. A browser that already has this version gets a two-line answer instead of everything. */
  rev = Date.now();
  constructor(private sql: Sql, private now: () => number = Date.now) {
    for (const t of [
      "users(id TEXT PRIMARY KEY, phone TEXT UNIQUE, salt TEXT, hash TEXT, name TEXT, area TEXT, role TEXT, verified TEXT, banned INT, open INT, data TEXT, created INT, seen INT)",
      "sessions(token TEXT PRIMARY KEY, user TEXT, exp INT)",
      "venues(slug TEXT PRIMARY KEY, status TEXT, owner TEXT, data TEXT, at INT)",
      "matches(id TEXT PRIMARY KEY, host TEXT, date TEXT, vis TEXT, data TEXT, at INT)",
      "invites(id TEXT PRIMARY KEY, match_id TEXT, from_id TEXT, to_id TEXT, pos TEXT, status TEXT, at INT, UNIQUE(match_id, to_id))",
      "chats(id TEXT PRIMARY KEY, name TEXT, match_id TEXT, host TEXT, members TEXT, at INT)",
      "messages(id TEXT PRIMARY KEY, chat TEXT, user TEXT, data TEXT, at INT)",
      "polls(id TEXT PRIMARY KEY, chat TEXT, data TEXT)",
      "bookings(id TEXT PRIMARY KEY, venue TEXT, user TEXT, date TEXT, status TEXT, data TEXT, at INT)",
      "notices(id TEXT PRIMARY KEY, user TEXT, text TEXT, href TEXT, at INT, read INT)",
      "inbox(id TEXT PRIMARY KEY, kind TEXT, name TEXT, reach TEXT, text TEXT, at INT, done INT)",
      "support_msgs(id TEXT PRIMARY KEY, thread TEXT, user TEXT, name TEXT, reach TEXT, sender TEXT, text TEXT, at INT)",
      "rsvp_log(match_id TEXT, user_id TEXT, day TEXT, count INT, PRIMARY KEY(match_id, user_id, day))",
      "tg_wait(nonce TEXT PRIMARY KEY, phone TEXT, chat TEXT, proved INT, exp INT)",
      "proof_used(id TEXT PRIMARY KEY, exp INT)",
      "images(id TEXT PRIMARY KEY, mime TEXT, bytes BLOB, size INT, uploader TEXT, at INT)",
      "settings(k TEXT PRIMARY KEY, v TEXT)",
    ]) this.sql.exec(`CREATE TABLE IF NOT EXISTS ${t}`);
    // One mailbox, or one Google account, opens one account here.
    for (const k of ["mail", "google"]) this.sql.exec(`CREATE UNIQUE INDEX IF NOT EXISTS user_${k} ON users(CASE WHEN json_valid(data) THEN json_extract(data, '$.${k}') END)`);
    this.sql.exec("CREATE INDEX IF NOT EXISTS msg_chat ON messages(chat, at)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS note_user ON notices(user, at)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS book_venue ON bookings(venue, date)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS sup_thread ON support_msgs(thread, at)");
    if (!this.one("SELECT 1 x FROM settings WHERE k='seeded'")) {
      for (const v of VENUES) this.putVenue({ ...v, sample: true, status: "published" });
      this.sql.exec("INSERT INTO settings VALUES('seeded','1')");
    }
    if (!this.one("SELECT 1 x FROM settings WHERE k='seeded_vn_v1'")) {
      for (const v of VENUES) {
        if (!this.one("SELECT 1 x FROM venues WHERE slug=?", v.slug)) {
          this.putVenue({ ...v, sample: true, status: "published" });
        }
      }
      this.sql.exec("INSERT INTO settings VALUES('seeded_vn_v1','1')");
    }
    if (!this.one("SELECT 1 x FROM settings WHERE k='seeded_vn_v7'")) {
      const keep = new Set(VENUES.map((v) => v.slug));
      for (const r of this.all<{ slug: string; owner: string }>("SELECT slug, owner FROM venues")) {
        if (!r.owner && !keep.has(r.slug)) this.sql.exec("DELETE FROM venues WHERE slug=?", r.slug);
      }
      for (const v of VENUES) {
        const cur = this.one<{ owner: string }>("SELECT owner FROM venues WHERE slug=?", v.slug);
        if (!cur || !cur.owner) {
          this.putVenue({ ...v, sample: true, status: "published" });
        }
      }
      this.sql.exec("INSERT OR REPLACE INTO settings VALUES('seeded_vn_v7','1')");
    }
    // Corrects rows in place instead of writing them again, so prices and photos added in the admin page stay.
    if (!this.one("SELECT 1 x FROM settings WHERE k='venue_fix_1'")) {
      for (const slug of NOT_VENUES) this.sql.exec("DELETE FROM venues WHERE slug=? AND owner=''", slug);
      for (const r of this.all<{ slug: string; data: string }>("SELECT slug, data FROM venues WHERE owner=''")) {
        const v = JSON.parse(r.data) as Venue;
        const right = WRONG_FIELDS.includes(r.slug) ? VENUES.find((x) => x.slug === r.slug) : undefined;
        const next = {
          ...v, address: cleanAddress(v.address, v.name), district: cleanAddress(v.district), description: cleanDescription(v.description),
          ...(right ? { sport: right.sport, address: right.address, district: right.district, description: right.description, amenities: right.amenities } : {}),
        };
        this.sql.exec("UPDATE venues SET data=? WHERE slug=?", JSON.stringify(next), r.slug);
      }
      this.sql.exec("INSERT INTO settings VALUES('venue_fix_1','1')");
    }
    // Adds the venues found since, and empties what was only ever filled in: "2 sân", "Đèn tối". 06:00 to 22:00 stood for every venue whose hours were not read, also those open all day.
    if (!this.one("SELECT 1 x FROM settings WHERE k='venue_add_2'")) {
      // Closed for good, says its map listing.
      this.sql.exec("DELETE FROM venues WHERE slug='san-tennis-hoi-lien-hiep-phu-nu-ha-noi-so-7-ton-th-ha-noi-3642' AND owner=''");
      const known = new Map(VENUES.map((v) => [v.slug, v]));
      for (const r of this.all<{ slug: string; data: string }>("SELECT slug, data FROM venues WHERE owner=''")) {
        const v = JSON.parse(r.data) as Venue;
        const now = known.get(r.slug);
        if (!now || v.rules.length) continue;
        const guessed = v.courts.length === 2 && v.courts.every((k, i) => k.id === `${v.slug.slice(0, 14)}-${i + 1}` && k.name === `Sân ${i + 1}`);
        const next = {
          ...v,
          ...(guessed ? { courts: [] } : {}),
          ...(FILLED_IN.includes(v.amenities.join("|")) ? { amenities: [] } : {}),
          // Photos that did not show the court were taken out; a set someone else changed is left alone.
          ...(now.photos.every((p) => v.photos.includes(p)) ? { photos: now.photos } : {}),
          ...(v.open === 360 && v.close === 1320 ? { open: now.open, close: now.close, ...(now.noHours ? { noHours: true } : {}) } : {}),
        };
        this.sql.exec("UPDATE venues SET data=? WHERE slug=?", JSON.stringify(next), r.slug);
      }
      for (const v of VENUES) if (SECOND_BATCH.has(v.slug) && !this.one("SELECT 1 x FROM venues WHERE slug=?", v.slug)) this.putVenue({ ...v, sample: true, status: "published" });
      this.sql.exec("INSERT INTO settings VALUES('venue_add_2','1')");
    }
    // Hours read again from the map listings. Only for places that nobody runs and that take no bookings.
    if (!this.one("SELECT 1 x FROM settings WHERE k='venue_hours_3'")) {
      const known = new Map(VENUES.map((v) => [v.slug, v]));
      for (const r of this.all<{ slug: string; data: string }>("SELECT slug, data FROM venues WHERE owner=''")) {
        const { noHours: _, sessions: __, ...v } = JSON.parse(r.data) as Venue;
        const now = known.get(r.slug);
        if (!now || v.rules.length) continue;
        this.sql.exec("UPDATE venues SET data=? WHERE slug=?", JSON.stringify({ ...v, open: now.open, close: now.close, ...(now.noHours ? { noHours: true } : {}), ...(now.sessions ? { sessions: now.sessions } : {}) }), r.slug);
      }
      this.sql.exec("INSERT INTO settings VALUES('venue_hours_3','1')");
    }
    // Photos used to carry the photo store's own address. Now only ours, whoever added them.
    if (!this.one("SELECT 1 x FROM settings WHERE k='photo_inside_4'")) {
      for (const r of this.all<{ slug: string; data: string }>("SELECT slug, data FROM venues WHERE data LIKE '%res.cloudinary.com%'")) this.sql.exec("UPDATE venues SET data=? WHERE slug=?", insideUrl(r.data), r.slug);
      this.sql.exec("INSERT INTO settings VALUES('photo_inside_4','1')");
    }
  }

  /* ── small helpers ── */
  private all<T = Row>(q: string, ...b: Val[]) { return this.sql.exec(q, ...b).toArray() as T[]; }
  private one<T = Row>(q: string, ...b: Val[]) { return this.all<T>(q, ...b)[0] as T | undefined; }
  /** Vietnam has one time zone, seven hours ahead, all year. */
  private today(off = 0) { return new Date(this.now() + 7 * 3_600_000 + off * DAY).toISOString().slice(0, 10); }
  private minutes() { const d = new Date(this.now() + 7 * 3_600_000); return d.getUTCHours() * 60 + d.getUTCMinutes(); }
  private limit(key: string, max: number, ms: number) {
    const t = this.now();
    const hits = (this.burst.get(key) ?? []).filter((x) => t - x < ms);
    if (hits.length >= max) throw new Fail("Bạn thao tác hơi nhanh, chờ một chút rồi thử lại nhé.", "too_many", 429);
    this.burst.set(key, [...hits, t]);
    if (this.burst.size > 5000) this.burst.clear();
  }
  private user(id: string) { return this.one<User>("SELECT * FROM users WHERE id=?", id); }
  private notify(user: string, text: string, href: string) {
    this.sql.exec("INSERT INTO notices VALUES(?,?,?,?,?,0)", uid("n"), user, text, href, this.now());
    this.sql.exec("DELETE FROM notices WHERE user=? AND id NOT IN (SELECT id FROM notices WHERE user=? ORDER BY at DESC LIMIT 60)", user, user);
  }
  private chatTitle(g: Chat) {
    if (g.name) return g.name;
    const m = g.matchId ? this.match(g.matchId) : undefined;
    return m ? `kèo ${this.where(m)}` : "nhóm chat";
  }
  private notifyChat(g: Chat, from: User, text: string) {
    const href = `/nhom/xem/?id=${g.id}`;
    const now = this.now();
    for (const memberId of g.memberIds) {
      if (memberId === from.id) continue;
      // Coalesce rapid unread messages in the same chat within 60s to avoid flooding
      const recent = this.one<{ id: string }>("SELECT id FROM notices WHERE user=? AND href=? AND read=0 AND at>? ORDER BY at DESC LIMIT 1", memberId, href, now - MIN);
      if (recent) this.sql.exec("UPDATE notices SET text=?, at=? WHERE id=?", text, now, recent.id);
      else this.notify(memberId, text, href);
    }
  }
  private say(chat: string, user: string, m: Partial<Message>) {
    this.sql.exec("INSERT INTO messages VALUES(?,?,?,?,?)", uid("msg"), chat, user, JSON.stringify(m), this.now());
  }
  private system(chat: string, text: string) { this.say(chat, "system", { system: true, text }); }
  venue(slug: string) { const r = this.one("SELECT * FROM venues WHERE slug=?", slug); return r ? this.toVenue(r) : undefined; }
  private toVenue(r: Row): Venue { return { ...(JSON.parse(r.data as string) as Venue), status: r.status as Venue["status"], ownerId: (r.owner as string) ?? "" }; }
  private putVenue(v: Venue) {
    const { status, ownerId, ...data } = v;
    this.sql.exec("INSERT OR REPLACE INTO venues VALUES(?,?,?,?,?)", v.slug, status ?? "published", ownerId ?? "", JSON.stringify(data), this.now());
  }
  private match(id: string) { const r = this.one("SELECT data FROM matches WHERE id=?", id); return r ? (JSON.parse(r.data as string) as Match) : undefined; }
  private putMatch(m: Match) {
    this.sql.exec("INSERT OR REPLACE INTO matches VALUES(?,?,?,?,?,?)", m.id, m.hostId, m.date, m.visibility, JSON.stringify({ ...m, invited: undefined }), this.now());
  }
  private chat(id: string) { const r = this.one("SELECT * FROM chats WHERE id=?", id); return r ? this.toChat(r) : undefined; }
  private toChat(r: Row): Chat { return { id: r.id as string, name: r.name as string, matchId: (r.match_id as string) || undefined, hostId: r.host as string, memberIds: JSON.parse(r.members as string) as string[] }; }
  private setMembers(chat: string, ids: string[]) { this.sql.exec("UPDATE chats SET members=? WHERE id=?", JSON.stringify([...new Set(ids)]), chat); }
  private booking(id: string) { const r = this.one("SELECT data FROM bookings WHERE id=?", id); return r ? (JSON.parse(r.data as string) as Booking) : undefined; }
  private putBooking(b: Booking) {
    this.sql.exec("INSERT OR REPLACE INTO bookings VALUES(?,?,?,?,?,?,?)", b.id, b.venueSlug, b.userId, b.date, b.status, JSON.stringify(b), b.createdAt);
  }
  private where(m: Match) { return (m.venueSlug && this.venue(m.venueSlug)?.name) || m.place || "sân chưa chọn"; }
  private when(m: Pick<Match, "date" | "start">) { const [, mo, d] = m.date.split("-"); return `${minToHHMM(m.start)} ngày ${+d}/${+mo}`; }

  /* ── who is asking ── */
  async who(token?: string): Promise<User | null> {
    if (!token) return null;
    const s = this.one<{ user: string; exp: number }>("SELECT user, exp FROM sessions WHERE token=?", await sha(token));
    const u = s && s.exp > this.now() ? this.user(s.user) : undefined;
    if (!u || u.banned) return null;
    if (this.now() - u.seen > 10 * MIN) this.sql.exec("UPDATE users SET seen=? WHERE id=?", this.now(), u.id);
    return u;
  }
  private async open(user: string) {
    const token = hex(crypto.getRandomValues(new Uint8Array(32)));
    this.sql.exec("DELETE FROM sessions WHERE exp<?", this.now());
    this.sql.exec("INSERT INTO sessions VALUES(?,?,?)", await sha(token), user, this.now() + SESSION);
    return token;
  }
  private name(x: unknown) { const n = str(x, 40).replace(/[<>\n]/g, ""); if (n.length < 2) throw new Fail("Nhập tên hiển thị, ít nhất 2 ký tự."); return n; }
  private pass(x: unknown) { const p = String(x ?? ""); if (p.length < 8 || p.length > 100) throw new Fail("Mật khẩu cần từ 8 ký tự."); return p; }
  private phone(x: unknown) { const p = normalizePhone(String(x ?? "")); if (!p || looksFake(p)) throw new Fail("Số di động chưa đúng. Nhập số bạn đang dùng, 10 số."); return p; }
  private genRecoveryCode() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const rnd = crypto.getRandomValues(new Uint8Array(8));
    let out = "";
    for (let i = 0; i < 8; i++) out += alphabet[rnd[i] % alphabet.length];
    return `${out.slice(0, 4)}-${out.slice(4)}`;
  }
  private cleanRecovery(raw: unknown) {
    return String(raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  }
  /** A new password always comes with a new recovery code. */
  private async setPass(id: string, pass: string) {
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await hashPass(pass, salt);
    const code = this.genRecoveryCode();
    const recoveryHash = await sha(`${salt}:${this.cleanRecovery(code)}`);
    this.sql.exec("UPDATE users SET salt=?, hash=?, data=? WHERE id=?", salt, hash, JSON.stringify({ ...this.userData(this.user(id)!), recoveryHash }), id);
    return code;
  }

  /* ── Telegram: which chat may prove which number ── */
  /** The chat to send a code to, or a one-time word that ties the page someone is on to the chat they open next. */
  tgStart(phone: string, fresh: boolean): { chat?: string; nonce?: string } {
    this.sql.exec("DELETE FROM tg_wait WHERE exp<?", this.now());
    const u = this.one<User>("SELECT * FROM users WHERE phone=?", phone);
    const chat = u && this.userData(u).tg;
    if (chat && !fresh) return { chat };
    const nonce = hex(crypto.getRandomValues(new Uint8Array(16)));
    this.sql.exec("INSERT INTO tg_wait VALUES(?,?,'',0,?)", nonce, phone, this.now() + 10 * MIN);
    return { nonce };
  }
  tgOpen(nonce: string, chat: string) {
    if (!this.one("SELECT 1 x FROM tg_wait WHERE nonce=? AND exp>? AND (chat='' OR chat=?)", nonce, this.now(), chat)) return false;
    this.sql.exec("DELETE FROM tg_wait WHERE chat=? AND nonce<>?", chat, nonce);
    this.sql.exec("UPDATE tg_wait SET chat=? WHERE nonce=?", chat, nonce);
    return true;
  }
  /** The number Telegram gave for this chat, against the one typed on the page. */
  tgContact(chat: string, phone: string | null): "none" | "other" | "ok" {
    const w = this.one("SELECT nonce, phone FROM tg_wait WHERE chat=? AND exp>?", chat, this.now());
    if (!w) return "none";
    if (!phone || w.phone !== phone) return "other";
    this.sql.exec("UPDATE tg_wait SET proved=1 WHERE nonce=?", w.nonce);
    return "ok";
  }
  private useProof(id: unknown) {
    if (!id) return;
    this.sql.exec("DELETE FROM proof_used WHERE exp<?", this.now());
    if (this.one("SELECT 1 x FROM proof_used WHERE id=?", String(id))) throw new Fail("Mã này đã dùng rồi. Bạn xin mã mới nhé.", "proof", 401);
    this.sql.exec("INSERT INTO proof_used VALUES(?,?)", String(id), this.now() + 60 * MIN);
  }
  private linkTelegram(id: string, phone: string) {
    const w = this.one("SELECT chat FROM tg_wait WHERE phone=? AND proved=1 ORDER BY exp DESC LIMIT 1", phone);
    this.sql.exec("DELETE FROM tg_wait WHERE phone=?", phone);
    if (!w) return;
    // One Telegram account answers for one person.
    for (const x of this.all<User>("SELECT * FROM users WHERE id<>? AND instr(data, ?)>0", id, `"tg":"${w.chat}"`)) this.sql.exec("UPDATE users SET data=? WHERE id=?", JSON.stringify({ ...this.userData(x), tg: undefined }), x.id);
    this.sql.exec("UPDATE users SET data=? WHERE id=?", JSON.stringify({ ...this.userData(this.user(id)!), tg: w.chat as string }), id);
  }

  /* ── profile photos ── */
  private async avatar(x: unknown, user: string): Promise<string | undefined> {
    if (!x) return undefined;
    const url = photo(x);
    const own = url?.startsWith("/api/img/") && (new RegExp(`/me-${await avatarMark(user)}-[0-9a-f]{16}\\.\\w+$`).test(url) || !!this.one("SELECT 1 x FROM images WHERE id=? AND uploader=?", url.slice("/api/img/".length), user));
    if (!own) throw new Fail("Ảnh này không dùng được. Chọn ảnh khác nhé.");
    return url!;
  }
  /** Ours is deleted here; one in the photo store is handed back for the Worker to delete. */
  private dropAvatar(url: string): string | undefined {
    // The same photo can also be on a court this person listed.
    if (this.one("SELECT 1 x FROM venues WHERE data LIKE ?", `%${url}"%`)) return undefined;
    this.sql.exec("DELETE FROM images WHERE id=?", url.slice("/api/img/".length));
    return url;
  }

  private by(k: "mail" | "google", v: string) { return this.one<User>(`SELECT * FROM users WHERE CASE WHEN json_valid(data) THEN json_extract(data, '$.${k}') END=?`, v); }
  /** How the admin can reach someone: their number, or the address they sign in with. */
  private reach(u: User) { return u.phone ?? this.userData(u).mail ?? ""; }
  private async addUser(o: { phone: string | null; mail?: string; google?: string; name: string; pass?: string; verified?: "sms" | "admin"; role?: Role; area?: string; recoveryCode?: string }) {
    const id = uid("u");
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    const hash = o.pass ? await hashPass(o.pass, salt) : "";
    const dataObj: UserData = { ...(o.mail ? { mail: o.mail } : {}), ...(o.google ? { google: o.google } : {}) };
    if (o.recoveryCode) dataObj.recoveryHash = await sha(`${salt}:${this.cleanRecovery(o.recoveryCode)}`);
    // Checked again after the wait above: two sign-ups with one number must not both pass.
    if (o.phone && this.one("SELECT 1 x FROM users WHERE phone=?", o.phone)) throw new Fail("Số này đã có tài khoản. Bạn đăng nhập nhé.", "taken", 409);
    this.sql.exec("INSERT INTO users VALUES(?,?,?,?,?,?,?,?,0,1,?,?,?)", id, o.phone, salt, hash, o.name, o.area ?? "", o.role ?? "player", o.verified ?? null, JSON.stringify(dataObj), this.now(), this.now());
    return id;
  }

  /* ── what a visitor sees ── */
  private userData(u: User): UserData { return JSON.parse(u.data || "{}") as UserData; }
  private skillsOf(u: User) { return this.userData(u).skills ?? {}; }
  private areasOf(u: User) {
    const list = this.userData(u).areas;
    if (Array.isArray(list) && list.length) return list.slice(0, 3);
    return u.area ? [u.area] : [];
  }
  private showPhoneOf(u: User) { return !!this.userData(u).showPhone; }
  private person(u: User, full: boolean): Person {
    const areas = this.areasOf(u);
    const { avatar, bio } = this.userData(u);
    return {
      id: u.id,
      name: u.name,
      hue: hue(u.id),
      verified: !!u.verified,
      ...(avatar ? { avatar } : {}),
      ...(bio ? { bio } : {}),
      ...(full ? { area: areas[0] ?? u.area, areas, ...(this.showPhoneOf(u) && u.phone ? { phone: u.phone } : {}), skills: this.skillsOf(u) } : { skills: {} }),
    };
  }
  private kickoffMs(m: Pick<Match, "date" | "start">) {
    const [y, mo, d] = m.date.split("-").map(Number);
    return Date.UTC(y, mo - 1, d, 0, m.start) - 7 * 3_600_000;
  }

  snapshot(u: User | null, sms: boolean, look?: string, thread?: string, tg = false, mail = false, google?: string): Snapshot {
    const me = u?.id ?? "";
    const has = `%"${me || "-"}"%`;
    const matches = this.all("SELECT data FROM matches WHERE id=? OR (date>=? AND vis='public') OR (date>=? AND (host=? OR data LIKE ?)) OR (date>=? AND id IN (SELECT match_id FROM invites WHERE to_id=?)) ORDER BY date LIMIT 400", look ?? "", this.today(), this.today(-60), me || "-", has, this.today(), me)
      .map((r) => JSON.parse(r.data as string) as Match);
    for (const m of matches) {
      // Only the host and people who are in the game get the number.
      if (me && (m.hostId === me || m.members.some((x) => x.userId === me && x.status === "going"))) {
        const h = this.user(m.hostId);
        if (h?.phone) m.hostPhone = h.phone;
      }
      if (me && m.hostId === me) m.invited = this.all("SELECT to_id, pos, status FROM invites WHERE match_id=?", m.id).map((i) => ({ userId: i.to_id as string, pos: (i.pos as string) || undefined, status: i.status as InviteStatus }));
    }
    const chats = this.all("SELECT * FROM chats WHERE members LIKE ? OR (id=? AND match_id='') ORDER BY at DESC LIMIT 60", has, look ?? "").map((r) => this.toChat(r));
    const mine = chats.filter((c) => c.memberIds.includes(me));
    const messages = mine.flatMap((c) => this.all("SELECT * FROM messages WHERE chat=? ORDER BY at DESC LIMIT 150", c.id).reverse().map((r): Message => ({ ...(JSON.parse(r.data as string) as Partial<Message>), id: r.id as string, chatId: c.id, userId: r.user as string, at: r.at as number })));
    const polls = mine.flatMap((c) => this.all("SELECT data FROM polls WHERE chat=?", c.id).map((r) => JSON.parse(r.data as string) as Poll));
    const invites = u ? this.all("SELECT * FROM invites WHERE to_id=? ORDER BY at DESC LIMIT 50", me).map((r): Invite => ({ id: r.id as string, matchId: r.match_id as string, fromId: r.from_id as string, pos: (r.pos as string) || undefined, status: r.status as InviteStatus, at: r.at as number })) : [];
    const venues = this.all("SELECT * FROM venues WHERE status='published' OR (owner<>'' AND owner=?) ORDER BY at", me).map((r) => { const { sample: _, ...v } = this.toVenue(r); return v; });
    const owned = new Set(u ? venues.filter((v) => v.ownerId === me).map((v) => v.slug) : []);
    const bookings = this.all("SELECT data FROM bookings WHERE date>=? ORDER BY date DESC LIMIT 1500", this.today(-60)).map((r) => JSON.parse(r.data as string) as Booking)
      .filter((b) => (u && b.userId === me) || owned.has(b.venueSlug) || (b.date >= this.today() && (b.status === "pending" || b.status === "confirmed" || b.status === "held")))
      // Other people's bookings only say that the hour is gone.
      .map((b) => ((u && b.userId === me) || owned.has(b.venueSlug) ? b : { id: `x-${tagOf(b.id)}`, venueSlug: b.venueSlug, courtId: b.courtId, date: b.date, start: b.start, slots: b.slots, status: b.status, expiresAt: b.expiresAt, total: 0, deposit: 0, createdAt: 0, userId: null, payCode: "", source: "app" as const }));
    const listed = this.all<User>("SELECT * FROM users WHERE open=1 AND banned=0 AND data LIKE '%\"positions\"%' ORDER BY seen DESC LIMIT 300").filter((x) => x.id !== me && (!sms || x.verified));
    const people = new Map(listed.map((x) => [x.id, this.person(x, true)]));
    const named = new Set([...matches.flatMap((m) => [m.hostId, ...m.members.map((x) => x.userId), ...(m.invited ?? []).map((x) => x.userId)]), ...chats.flatMap((c) => c.memberIds), ...messages.map((m) => m.userId), ...invites.map((i) => i.fromId)]);
    for (const id of named) if (!people.has(id) && id !== me) { const x = this.user(id); if (x) people.set(id, this.person(x, false)); }
    const supThread = u ? u.id : guestThread(thread);
    const support: SupportMessage[] = supThread
      ? this.all("SELECT id, sender, text, at FROM support_msgs WHERE thread=? ORDER BY at ASC LIMIT 100", supThread).map((r) => ({ id: r.id as string, sender: r.sender === "admin" ? "admin" : "user", text: r.text as string, at: r.at as number }))
      : [];
    return {
      me: u && { id: u.id, name: u.name, phone: u.phone ?? "", mail: this.userData(u).mail, google: !!this.userData(u).google, role: u.role, area: this.areasOf(u)[0] ?? u.area, areas: this.areasOf(u), showPhone: this.showPhoneOf(u), verified: u.verified ?? undefined, mustVerify: sms && !u.verified, skills: this.skillsOf(u), open: !!u.open, avatar: this.userData(u).avatar, bio: this.userData(u).bio, telegram: !!this.userData(u).tg, hasPass: !!u.hash },
      sms, tg, mail, google, venues, people: [...people.values()], matches, invites, chats, messages, polls, bookings,
      notices: u ? this.all("SELECT * FROM notices WHERE user=? ORDER BY at DESC", me).map((r): Notice => ({ id: r.id as string, userId: me, text: r.text as string, href: r.href as string, at: r.at as number, read: !!r.read })) : [],
      support,
      contact: this.contact(),
      brand: this.brand(),
    };
  }
  brand(): Brand { return JSON.parse((this.one("SELECT v FROM settings WHERE k='brand'")?.v as string) ?? "{}") as Brand; }
  contact(): Contact { return JSON.parse((this.one("SELECT v FROM settings WHERE k='contact'")?.v as string) ?? "{}") as Contact; }

  /* ── doing things ── */
  async run(c: Call): Promise<Record<string, unknown> & { token?: string | null }> {
    if (c.op === "register") {
      if (c.sms) throw new Fail("Trang đang dùng mã SMS để đăng nhập.");
      const name = this.name(c.name), pass = this.pass(c.pass), phone = this.phone(c.phone);
      const recoveryCode = this.genRecoveryCode();
      return { token: await this.open(await this.addUser({ phone, name, pass, recoveryCode })), recoveryCode };
    }
    if (c.op === "login") {
      const u = this.one<User>("SELECT * FROM users WHERE phone=?", normalizePhone(String(c.phone ?? "")) ?? "");
      // Hashed either way, so a wrong number takes as long as a wrong password.
      const h = await hashPass(String(c.pass ?? "").slice(0, 100), u?.salt || "none");
      if (!u || !u.hash || h !== u.hash) throw new Fail("Số điện thoại hoặc mật khẩu chưa đúng.", "login", 401);
      if (u.banned) throw new Fail("Tài khoản này đang bị khóa. Liên hệ admin để được hỗ trợ.", "banned", 403);
      return { token: await this.open(u.id) };
    }
    if (c.op === "reset-password") {
      if (c.sms) throw new Fail("Trang đang dùng mã SMS, bạn đăng nhập trực tiếp bằng mã SMS nhé.");
      const phone = normalizePhone(String(c.phone ?? "")) ?? "";
      const codeIn = this.cleanRecovery(c.code);
      const newPass = this.pass(c.pass);
      const u = this.one<User>("SELECT * FROM users WHERE phone=?", phone);
      const data = u ? this.userData(u) : {};
      const expected = data.recoveryHash || "";
      const given = await sha(`${u?.salt || "none"}:${codeIn}`);
      if (!u || !expected || codeIn.length !== 8 || given !== expected) {
        throw new Fail("Số điện thoại hoặc mã khôi phục chưa đúng.", "reset", 401);
      }
      if (u.banned) throw new Fail("Tài khoản này đang bị khóa. Liên hệ admin để được hỗ trợ.", "banned", 403);
      const nextCode = this.genRecoveryCode();
      const newSalt = hex(crypto.getRandomValues(new Uint8Array(16)));
      const newHash = await hashPass(newPass, newSalt);
      const nextData: UserData = { ...data, recoveryHash: await sha(`${newSalt}:${this.cleanRecovery(nextCode)}`) };
      this.sql.exec("UPDATE users SET salt=?, hash=?, data=? WHERE id=?", newSalt, newHash, JSON.stringify(nextData), u.id);
      this.sql.exec("DELETE FROM sessions WHERE user=?", u.id);
      return { token: await this.open(u.id), recoveryCode: nextCode };
    }
    // Only worker/index.ts sends this, after it has checked the signed proof itself.
    if (c.op === "phone-proved") {
      const phone = String(c.phone);
      let old = this.one<User>("SELECT * FROM users WHERE phone=?", phone);
      if (old && old.verified !== "sms" && !old.banned && (this.userData(old).mail || this.userData(old).google)) {
        // Someone who signs in by email typed this number without proving it. They keep their account, the number goes to whoever holds the phone.
        if (c.name) this.sql.exec("UPDATE users SET phone=NULL, verified=NULL WHERE id=?", old.id);
        old = undefined;
      }
      if (old?.banned) throw new Fail("Tài khoản này đang bị khóa. Liên hệ admin để được hỗ trợ.", "banned", 403);
      if (!old && !c.name) return { needName: true };
      const pass = c.pass === undefined ? null : this.pass(c.pass);
      const name = old ? old.name : this.name(c.name);
      this.useProof(c.proofId);
      const id = old?.id ?? (await this.addUser({ phone, name, verified: "sms" }));
      if (old && old.verified !== "sms") {
        // Whoever opened this account without proving the number loses it to the person who holds the phone: password, recovery code and all.
        this.sql.exec("DELETE FROM sessions WHERE user=?", old.id);
        this.sql.exec("UPDATE users SET verified='sms', hash='', data=? WHERE id=?", JSON.stringify({ ...this.userData(old), recoveryHash: undefined }), old.id);
      }
      this.linkTelegram(id, phone);
      if (!pass) return { token: await this.open(id) };
      const recoveryCode = await this.setPass(id, pass);
      this.sql.exec("DELETE FROM sessions WHERE user=?", id);
      return { token: await this.open(id), recoveryCode };
    }
    // The same, for an email address or a Google account. `sure`: whoever sent this can read that mailbox.
    if (c.op === "mail-proved") {
      const email = String(c.email), google = c.google ? String(c.google) : undefined;
      let old = google ? this.by("google", google) : undefined;
      if (!old) {
        old = this.by("mail", email);
        if (old && google && (!c.sure || this.userData(old).google)) throw new Fail("Email này đã có tài khoản. Bạn vào bằng mã gửi qua email hoặc mật khẩu nhé.", "mail", 409);
      }
      if (old?.banned) throw new Fail("Tài khoản này đang bị khóa. Liên hệ admin để được hỗ trợ.", "banned", 403);
      if (!old && !google && !c.name) return { needName: true };
      const pass = c.pass === undefined || !old ? null : this.pass(c.pass);
      const given = str(c.name, 40).replace(/[<>\n]/g, "");
      const name = old ? old.name : google && given.length < 2 ? "Người chơi mới" : this.name(c.name);
      this.useProof(c.proofId);
      const id = old?.id ?? (await this.addUser({ phone: null, mail: c.sure ? email : undefined, google, name }));
      if (old && google && !this.userData(old).google) this.sql.exec("UPDATE users SET data=? WHERE id=?", JSON.stringify({ ...this.userData(old), google }), old.id);
      if (!pass) return { token: await this.open(id) };
      const recoveryCode = await this.setPass(id, pass);
      this.sql.exec("DELETE FROM sessions WHERE user=?", id);
      return { token: await this.open(id), recoveryCode };
    }
    if (c.op === "logout") {
      if (c.token) this.sql.exec("DELETE FROM sessions WHERE token=?", await sha(c.token));
      return { token: null };
    }
    if (c.op === "contact" || c.op === "lead") {
      const uOpt = await this.who(c.token);
      const text = str(c.text, 2000);
      const reach = str(c.reach ?? (uOpt && this.reach(uOpt)), 120);
      const name = str(c.name ?? uOpt?.name, 80);
      if (name.length < 2 || reach.length < 6) throw new Fail("Nhập tên và số điện thoại, Zalo hoặc email để admin trả lời.");
      if (text.length < 2) throw new Fail("Nhập nội dung tin nhắn.");
      const id = uid("c");
      const th = uOpt ? uOpt.id : guestThread(c.thread) || uid("sup");
      this.sql.exec("INSERT INTO inbox VALUES(?,?,?,?,?,?,0)", id, c.op, name, reach, text, this.now());
      if (c.op === "contact") {
        this.sql.exec("INSERT INTO support_msgs VALUES(?,?,?,?,?,?,?,?)", uid("sm"), th, uOpt?.id ?? "", name, reach, "user", text, this.now());
        this.sql.exec("INSERT OR REPLACE INTO settings VALUES(?,?)", `inbox_thread:${id}`, th);
      }
      return { id, thread: th };
    }

    const u = await this.who(c.token);
    if (!u) throw new Fail("Bạn cần đăng nhập trước.", "login", 401);
    this.limit(u.id, 40, MIN);
    const number = () => { if (!u.phone) throw new Fail("Thêm số điện thoại trước nhé, để mọi người liên hệ được với bạn.", "phone", 403); };
    const play = () => { number(); if (c.sms && !u.verified) throw new Fail("Xác thực số điện thoại trước khi vào hoặc mở kèo.", "unverified", 403); };
    const id = String(c.id ?? "");

    switch (c.op) {
      case "save-me": {
        const prev = this.userData(u);
        const nextAreas = Array.isArray(c.areas)
          ? [...new Set((c.areas as unknown[]).map((a) => str(a, 60)).filter(Boolean))].slice(0, 3)
          : c.area !== undefined
            ? [str(c.area, 60) || u.area]
            : this.areasOf(u);
        const primaryArea = nextAreas[0] ?? u.area;
        const avatar = c.avatar === undefined || c.avatar === prev.avatar ? prev.avatar : await this.avatar(c.avatar, u.id);
        const nextData: UserData = {
          ...prev,
          avatar,
          bio: c.bio === undefined ? prev.bio : str(c.bio, 160).replace(/[<>]/g, "").replace(/\s+/g, " ") || undefined,
          areas: nextAreas,
          showPhone: c.showPhone === undefined ? !!prev.showPhone : !!c.showPhone,
        };
        this.sql.exec(
          "UPDATE users SET name=?, area=?, open=?, role=?, data=? WHERE id=?",
          c.name === undefined ? u.name : this.name(c.name),
          primaryArea,
          c.open === undefined ? u.open : c.open ? 1 : 0,
          c.role === "owner" || c.role === "player" ? c.role : u.role,
          JSON.stringify(nextData),
          u.id,
        );
        return prev.avatar && prev.avatar !== avatar ? { gone: this.dropAvatar(prev.avatar) } : {};
      }
      // The Worker has checked the code: this number, the same or a new one, belongs to whoever is signed in.
      case "phone-linked": {
        const phone = this.phone(c.phone);
        if (this.one("SELECT 1 x FROM users WHERE phone=? AND id<>?", phone, u.id)) throw new Fail("Số này thuộc tài khoản khác.", "taken", 409);
        this.useProof(c.proofId);
        // The chat they had proved the old number, not this one.
        const data = phone === u.phone ? u.data : JSON.stringify({ ...this.userData(u), tg: undefined });
        this.sql.exec("UPDATE users SET phone=?, verified='sms', data=? WHERE id=?", phone, data, u.id);
        this.linkTelegram(u.id, phone);
        return {};
      }
      case "mail-linked": {
        const email = String(c.email), google = c.google ? String(c.google) : undefined;
        const box = this.by("mail", email), acc = google ? this.by("google", google) : undefined;
        if ((acc && acc.id !== u.id) || (box && box.id !== u.id && !google)) throw new Fail(google ? "Tài khoản Google này đã gắn với người khác." : "Email này thuộc tài khoản khác.", "taken", 409);
        this.useProof(c.proofId);
        const data = this.userData(u);
        this.sql.exec("UPDATE users SET data=? WHERE id=?", JSON.stringify(google ? { ...data, google, mail: data.mail ?? (c.sure && !box ? email : undefined) } : { ...data, mail: email }), u.id);
        return {};
      }
      // Typed, not proved, the same as when signing up with a password.
      case "set-phone": {
        const phone = this.phone(c.phone);
        if (phone === u.phone) return {};
        if (this.one("SELECT 1 x FROM users WHERE phone=? AND id<>?", phone, u.id)) throw new Fail("Số này thuộc tài khoản khác. Đăng nhập bằng số đó, hoặc nhắn admin nếu số là của bạn.", "taken", 409);
        this.sql.exec("UPDATE users SET phone=?, verified=NULL, data=? WHERE id=?", phone, JSON.stringify({ ...this.userData(u), tg: undefined }), u.id);
        return {};
      }
      case "save-skills": {
        if (!isSport(c.sport)) throw new Fail("Chưa chọn môn.");
        const a = cleanAnswers(c.sport, c as Record<string, unknown>);
        if (!a) throw new Fail("Chọn trình độ, vị trí và ít nhất một điểm mạnh.");
        const p = assess(c.sport, a);
        // The model may only word the result; positions, level and scores always come from the rules above.
        const ai = c.ai as Partial<SportProfile> | undefined;
        if (ai?.summary && positionOf(c.sport, ai.best ?? "")) Object.assign(p, { best: ai.best, summary: str(ai.summary, 400), tips: (ai.tips ?? []).slice(0, 2).map((t) => str(t, 160)), by: "ai" });
        const data = JSON.parse(u.data) as { skills?: Me["skills"] };
        this.sql.exec("UPDATE users SET data=?, open=? WHERE id=?", JSON.stringify({ ...data, skills: { ...data.skills, [c.sport]: p } }), c.open === undefined ? u.open : c.open ? 1 : 0, u.id);
        return { profile: p };
      }
      case "drop-skills": {
        const data = JSON.parse(u.data) as { skills?: Record<string, unknown> };
        delete data.skills?.[String(c.sport)];
        this.sql.exec("UPDATE users SET data=? WHERE id=?", JSON.stringify(data), u.id);
        return {};
      }
      case "delete-me": return { token: null, gone: this.dropUser(u.id) };
      case "change-password": {
        if (c.sms) throw new Fail("Tài khoản đăng nhập bằng SMS không dùng mật khẩu.");
        const curPass = String(c.currentPass ?? "").slice(0, 100);
        const newPass = this.pass(c.newPass);
        // Someone who came in with a code has no password yet, so there is none to ask for.
        if (u.hash && (await hashPass(curPass, u.salt || "none")) !== u.hash) throw new Fail("Mật khẩu hiện tại chưa đúng.", "login", 401);
        const nextCode = await this.setPass(u.id, newPass);
        // Whoever else is signed in to this account has to know the new password.
        this.sql.exec("DELETE FROM sessions WHERE user=? AND token<>?", u.id, await sha(c.token ?? ""));
        return { recoveryCode: nextCode };
      }
      case "new-recovery": {
        const data = this.userData(u);
        const nextCode = this.genRecoveryCode();
        const nextData: UserData = { ...data, recoveryHash: await sha(`${u.salt}:${this.cleanRecovery(nextCode)}`) };
        this.sql.exec("UPDATE users SET data=? WHERE id=?", JSON.stringify(nextData), u.id);
        return { recoveryCode: nextCode };
      }

      case "create-match": {
        play();
        if ((this.one("SELECT count(*) n FROM matches WHERE host=? AND date>=?", u.id, this.today())!.n as number) >= 15) throw new Fail("Bạn đang có 15 kèo sắp tới. Hủy bớt trước khi mở thêm.");
        return { id: this.openMatch(c, u) };
      }
      case "rsvp": {
        const m = this.match(id);
        if (!m || m.cancelled) throw new Fail("Kèo không còn.", "gone", 404);
        const want: "going" | "declined" = c.want === "going" ? "going" : "declined";
        const before = m.members.find((x) => x.userId === u.id)?.status;
        const alreadyIn = before === "going" || before === "waitlist";
        const changing = (want === "going" && !alreadyIn) || (want === "declined" && alreadyIn);
        if (changing) {
          const day = this.today();
          const row = this.one<{ count: number }>("SELECT count FROM rsvp_log WHERE match_id=? AND user_id=? AND day=?", m.id, u.id, day);
          const used = row?.count ?? 0;
          if (used >= 3) throw new Fail("Bạn chỉ được tham gia hoặc hủy kèo này tối đa 3 lần trong ngày.", "too_many", 429);
        }
        if (want === "declined" && before === "going" && u.id !== m.hostId) {
          if (this.kickoffMs(m) - this.now() < 60 * MIN) {
            throw new Fail("Chỉ được tự hủy trước giờ chơi 1 tiếng. Hãy báo chủ kèo để xin rời.", "too_late", 400);
          }
        }
        if (want === "going") { play(); this.notOver(m); }
        const status = this.join(m, u, want, str(c.pos, 20) || undefined);
        if (changing) {
          const day = this.today();
          const row = this.one<{ count: number }>("SELECT count FROM rsvp_log WHERE match_id=? AND user_id=? AND day=?", m.id, u.id, day);
          this.sql.exec("INSERT OR REPLACE INTO rsvp_log VALUES(?,?,?,?)", m.id, u.id, day, (row?.count ?? 0) + 1);
        }
        return { status };
      }
      case "request-leave": {
        const m = this.match(id);
        if (!m || m.cancelled) throw new Fail("Kèo không còn.", "gone", 404);
        if (m.hostId === u.id) throw new Fail("Chủ kèo hãy chuyển quyền chủ kèo hoặc hủy kèo.");
        const cur = m.members.find((x) => x.userId === u.id);
        if (!cur || cur.status !== "going") throw new Fail("Bạn chưa tham gia kèo này.");
        const prev = (m.leaveRequests ?? []).filter((r) => r.userId !== u.id);
        this.putMatch({ ...m, leaveRequests: [...prev, { userId: u.id, at: this.now() }] });
        const note = str(c.reason, 200);
        this.system(m.chatId, `${u.name} xin rời kèo${note ? `: ${note}` : ""} (còn dưới 1 tiếng trước giờ chơi).`);
        this.notify(m.hostId, `${u.name} xin rời kèo ${this.when(m)}`, `/keo/xem/?id=${m.id}`);
        return {};
      }
      case "transfer-host": {
        const m = this.match(id);
        const who = String(c.userId ?? "");
        if (!m || m.cancelled || m.hostId !== u.id) throw new Fail("Chỉ chủ kèo mới chuyển quyền được.", "forbidden", 403);
        if (who === u.id) throw new Fail("Bạn đang là chủ kèo.");
        const target = this.user(who);
        if (!target || !m.members.some((x) => x.userId === who && x.status === "going")) throw new Fail("Chỉ chuyển quyền cho thành viên đang tham gia kèo.");
        this.putMatch({ ...m, hostId: who });
        this.sql.exec("UPDATE chats SET host=? WHERE id=?", who, m.chatId);
        this.system(m.chatId, `${u.name} đã chuyển quyền chủ kèo cho ${target.name}.`);
        this.notify(who, `${u.name} đã chuyển quyền chủ kèo ${this.when(m)} cho bạn`, `/keo/xem/?id=${m.id}`);
        return {};
      }
      case "cancel-match": {
        const m = this.match(id);
        if (!m || m.hostId !== u.id) throw new Fail("Chỉ chủ kèo hủy được kèo.", "forbidden", 403);
        this.cancelMatch(m, "Chủ kèo đã hủy kèo này.");
        return {};
      }
      case "kick": {
        const m = this.match(id);
        const who = String(c.userId ?? "");
        if (!m || m.hostId !== u.id || who === u.id) throw new Fail("Chỉ chủ kèo làm được việc này.", "forbidden", 403);
        const x = this.user(who);
        const cleaned = { ...m, leaveRequests: (m.leaveRequests ?? []).filter((r) => r.userId !== who) };
        if (x) {
          this.join(cleaned, x, "declined");
          this.system(m.chatId, `Chủ kèo đã mời ${x.name} rời kèo.`);
        }
        this.notify(who, `Bạn không còn trong kèo ${this.when(m)}`, `/keo/xem/?id=${m.id}`);
        return {};
      }
      case "safety-alert": {
        // Hidden on the pages means closed here too: it texts a number the caller picks.
        if (!SAFETY_ALERT) throw new Fail("Phần này đang tạm đóng.", "off", 403);
        const phone = this.phone(c.trustedPhone);
        const trustedName = str(c.trustedName, 60) || "Người thân";
        const venueName = str(c.venueName, 120) || "sân thể thao";
        const reason = str(c.reason, 200) || "Phát hiện tín hiệu GPS bất thường";
        const lat = Number(c.lat), lng = Number(c.lng);
        const hasCoord = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);
        const mapLink = hasCoord ? ` https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}` : "";
        this.limit(`safety:${u.id}`, 3, 60 * MIN);
        const alertText = `[CANH BAO AN TOAN] ${u.name} (${this.reach(u)}) tai ${venueName}: ${reason}.${mapLink}`;
        this.sql.exec("INSERT INTO inbox VALUES(?,?,?,?,?,?,0)", uid("c"), "report", u.name, this.reach(u), `Cảnh báo GPS cho ${trustedName} (${phone}): ${alertText}`, this.now());
        return { phone, alertText };
      }
      case "invite": {
        play();
        const m = this.match(id);
        const to = this.user(String(c.userId ?? ""));
        if (!m || m.hostId !== u.id || m.cancelled || m.date < this.today()) throw new Fail("Chỉ chủ kèo gửi được lời mời cho kèo sắp tới.", "forbidden", 403);
        if (!to || !to.open || to.banned || to.id === u.id) throw new Fail("Người này đang không nhận lời mời.");
        if (this.one("SELECT 1 x FROM invites WHERE match_id=? AND to_id=?", m.id, to.id)) throw new Fail("Bạn đã mời người này rồi.");
        if (m.members.some((x) => x.userId === to.id && x.status === "going")) throw new Fail("Người này đã trong kèo.");
        if ((this.one("SELECT count(*) n FROM invites WHERE from_id=? AND at>?", u.id, this.now() - DAY)!.n as number) >= 60) throw new Fail("Hôm nay bạn đã gửi 60 lời mời, mai mời tiếp nhé.", "too_many", 429);
        const pos = positionOf(m.sport, String(c.pos ?? ""));
        this.sql.exec("INSERT INTO invites VALUES(?,?,?,?,?,'sent',?)", uid("i"), m.id, u.id, to.id, pos?.id ?? "", this.now());
        this.notify(to.id, `${u.name} mời bạn vào kèo ${sportById(m.sport).name.toLowerCase()}${pos ? `, vị trí ${pos.name.toLowerCase()}` : ""}: ${this.when(m)} tại ${this.where(m)}`, `/keo/xem/?id=${m.id}`);
        return {};
      }
      case "answer": {
        const i = this.one("SELECT * FROM invites WHERE id=? AND to_id=?", id, u.id);
        const m = i && this.match(i.match_id as string);
        if (!i || !m || m.cancelled) throw new Fail("Kèo không còn.", "gone", 404);
        if (!c.yes) {
          this.sql.exec("UPDATE invites SET status='no' WHERE id=?", id);
          this.notify(m.hostId, `${u.name} chưa tham gia được kèo ${this.when(m)}`, `/keo/xem/?id=${m.id}`);
          return { status: "declined" };
        }
        play();
        this.notOver(m);
        return { status: this.join(m, u, "going", (i.pos as string) || undefined) };
      }

      case "create-group": {
        const name = str(c.name, 60);
        if (name.length < 2) throw new Fail("Nhập tên nhóm.");
        const g = uid("g");
        this.sql.exec("INSERT INTO chats VALUES(?,?,'',?,?,?)", g, name, u.id, JSON.stringify([u.id]), this.now());
        this.system(g, `${u.name} đã tạo nhóm. Bấm Mời để rủ bạn bè.`);
        return { id: g };
      }
      case "join-chat": {
        const g = this.chat(id);
        if (!g || g.matchId) throw new Fail("Vào kèo trước, nhóm chat sẽ mở.", "forbidden", 403);
        if (!g.memberIds.includes(u.id)) {
          this.setMembers(id, [...g.memberIds, u.id]);
          this.system(id, `${u.name} vào nhóm.`);
          if (g.hostId && g.hostId !== u.id) this.notify(g.hostId, `${u.name} đã vào nhóm ${this.chatTitle(g)}`, `/nhom/xem/?id=${g.id}`);
        }
        return {};
      }
      case "leave-chat": {
        const g = this.chat(id);
        if (g && !g.matchId && g.memberIds.includes(u.id)) { this.setMembers(id, g.memberIds.filter((x) => x !== u.id)); this.system(id, `${u.name} rời nhóm.`); }
        return {};
      }
      case "send": {
        const g = this.inChat(id, u.id);
        const text = str(c.text, 1000);
        if (!text) return {};
        this.say(g.id, u.id, { text });
        const preview = text.length > 70 ? `${text.slice(0, 70)}…` : text;
        this.notifyChat(g, u, `${u.name} (${this.chatTitle(g)}): ${preview}`);
        return {};
      }
      case "poll": {
        const g = this.inChat(id, u.id);
        const question = str(c.question, 200);
        const options = (Array.isArray(c.options) ? c.options : []).map((x) => str(x, 80)).filter(Boolean).slice(0, 6);
        if (question.length < 3 || options.length < 2) throw new Fail("Bình chọn cần câu hỏi và ít nhất 2 lựa chọn.");
        const p: Poll = { id: uid("p"), chatId: g.id, question, options: options.map((t, i) => ({ id: `o${i}`, text: t, votes: [] })), multi: !!c.multi, closed: false, by: u.id };
        this.sql.exec("INSERT INTO polls VALUES(?,?,?)", p.id, g.id, JSON.stringify(p));
        this.say(g.id, u.id, { pollId: p.id });
        this.notifyChat(g, u, `${u.name} tạo bình chọn trong ${this.chatTitle(g)}: ${question.slice(0, 60)}`);
        return {};
      }
      case "vote": case "close-poll": {
        const r = this.one("SELECT data FROM polls WHERE id=?", id);
        const p = r && (JSON.parse(r.data as string) as Poll);
        if (!p) throw new Fail("Bình chọn không còn.", "gone", 404);
        this.inChat(p.chatId, u.id);
        if (c.op === "close-poll") { if (p.by !== u.id) throw new Fail("Chỉ người tạo đóng được bình chọn.", "forbidden", 403); p.closed = true; }
        else if (!p.closed) for (const o of p.options) {
          const had = o.votes.includes(u.id);
          if (o.id === c.optionId) o.votes = had ? o.votes.filter((v) => v !== u.id) : [...o.votes, u.id];
          else if (!p.multi) o.votes = o.votes.filter((v) => v !== u.id);
        }
        this.sql.exec("UPDATE polls SET data=? WHERE id=?", JSON.stringify(p), id);
        return {};
      }

      case "set-prices": {
        const v = this.venue(String(c.venueSlug ?? ""));
        if (!v || v.ownerId !== u.id) throw new Fail("Không tìm thấy sân.", "gone", 404);
        const open = int(c.open, 0, 1410, v.open), close = int(c.close, 0, 1440, v.close);
        const rules = (Array.isArray(c.rules) ? (c.rules as PriceRule[]) : []).slice(0, 12).map((r): PriceRule => ({ dayType: r?.dayType === "weekend" ? "weekend" : "weekday", from: int(r?.from, 0, 1440), to: int(r?.to, 0, 1440), price: int(r?.price, 0, 50_000_000) })).sort((a, b) => a.dayType.localeCompare(b.dayType) || a.from - b.from);
        const boards = photos(c.priceBoards, 6);
        const wrong = [open, close, ...rules.flatMap((r) => [r.from, r.to])].some((m) => m % 30) ? "Giờ phải tròn 30 phút." : priceListError(rules, open, close);
        if (wrong) throw new Fail(wrong);
        const { noHours: _, sessions, priceBoards: __, ...rest } = v;
        const same = open === v.open && close === v.close;
        // Bookings already made keep the total they were made with.
        this.putVenue({ ...rest, open, close, rules, courts: rules.length ? bookableCourts(v) : v.courts, ...(boards.length ? { priceBoards: boards } : {}), ...(same && sessions ? { sessions } : {}), ...(same && v.noHours && !rules.length ? { noHours: true } : {}) });
        return {};
      }

      case "book": case "owner-add": {
        const v = this.venue(String(c.venueSlug ?? ""));
        const owner = c.op === "owner-add";
        if (!v || (owner ? v.ownerId !== u.id : v.status !== "published")) throw new Fail("Không tìm thấy sân.", "gone", 404);
        if (!owner) number();
        return { id: this.book(v, c, owner ? null : u) };
      }
      case "cancel-booking": case "confirm-booking": case "paid": {
        const b = this.booking(id);
        const v = b && this.venue(b.venueSlug);
        const owner = !!v && v.ownerId === u.id;
        if (!b || !(owner || (b.userId === u.id && c.op !== "confirm-booking"))) throw new Fail("Không tìm thấy lượt đặt.", "gone", 404);
        if (c.op === "paid") { if (b.status === "held") this.putBooking({ ...b, status: "pending" }); return {}; }
        if (b.status === "cancelled") return {};
        const href = `/dat-san/?id=${b.id}`;
        if (c.op === "confirm-booking") {
          this.putBooking({ ...b, status: "confirmed" });
          if (b.userId) this.notify(b.userId, `${v?.name ?? "Sân"} đã xác nhận giờ ${this.when(b)}`, href);
        } else {
          this.putBooking({ ...b, status: "cancelled", cancelReason: str(c.reason, 200) || (owner ? "Chủ sân hủy" : "Người chơi hủy") });
          if (owner && b.userId && b.userId !== u.id) this.notify(b.userId, `${v?.name ?? "Sân"} không nhận được giờ ${this.when(b)}`, href);
          else if (v?.ownerId && v.ownerId !== u.id) this.notify(v.ownerId, `${u.name} hủy giờ ${this.when(b)} ở ${v.name}`, "/quan-ly/dat-san/");
        }
        return {};
      }
      case "add-venue": {
        if ((this.one("SELECT count(*) n FROM venues WHERE owner=? AND status='pending_review'", u.id)!.n as number) >= 5) throw new Fail("Bạn đang có 5 sân chờ duyệt. Chờ admin duyệt xong rồi đăng thêm.");
        const v = this.cleanVenue({ ...(c.venue as object), slug: undefined });
        this.putVenue({ ...v, ownerId: u.id, status: "pending_review" });
        if (u.role !== "owner") this.sql.exec("UPDATE users SET role='owner' WHERE id=?", u.id);
        return { slug: v.slug };
      }

      case "report": {
        const who = this.user(String(c.userId ?? ""));
        this.sql.exec("INSERT INTO inbox VALUES(?,?,?,?,?,?,0)", uid("c"), "report", u.name, this.reach(u), `Báo cáo ${who?.name ?? "người chơi"} (${(who && this.reach(who)) || "?"}): ${str(c.reason, 300)}. Kèo ${str(c.matchId, 40)}`, this.now());
        return {};
      }
      case "read":
        if (typeof c.id === "string") this.sql.exec("UPDATE notices SET read=1 WHERE user=? AND id=?", u.id, c.id);
        else this.sql.exec("UPDATE notices SET read=1 WHERE user=?", u.id);
        return {};
    }
    throw new Fail("Không có việc này.", "op", 404);
  }

  private inChat(id: string, user: string) {
    const g = this.chat(id);
    if (!g?.memberIds.includes(user)) throw new Fail("Bạn chưa ở trong nhóm này.", "forbidden", 403);
    return g;
  }

  private notOver(m: Match) {
    if (this.kickoffMs(m) + m.duration * MIN <= this.now()) throw new Fail("Kèo này đã chơi xong.", "gone", 404);
  }

  /** `quiet`: someone whose account is going away leaves without their name being written down once more. */
  private join(m: Match, u: User, want: "going" | "declined", pos?: string, quiet = false) {
    const free = pos && openNeeds(m).some((n) => n.pos === pos) ? pos : undefined;
    const before = m.members.find((x) => x.userId === u.id)?.status;
    const r = rsvp(m.members, m.max, u.id, want, this.now(), free);
    const leaveRequests = (m.leaveRequests ?? []).filter((x) => x.userId !== u.id);
    this.putMatch({ ...m, members: r.members, leaveRequests });
    const g = this.chat(m.chatId);
    const href = `/keo/xem/?id=${m.id}`;
    if (g) this.setMembers(g.id, r.status === "declined" ? g.memberIds.filter((x) => x !== u.id) : [...g.memberIds, u.id]);
    this.sql.exec("UPDATE invites SET status=? WHERE match_id=? AND to_id=?", want === "declined" ? "no" : "yes", m.id, u.id);
    if (r.promoted) {
      this.system(m.chatId, `${this.user(r.promoted)?.name ?? "Người đầu hàng chờ"} được lên danh sách chính.`);
      this.notify(r.promoted, `Có người bận, bạn được vào kèo ${this.when(m)}`, href);
    }
    if (r.status !== before && !quiet) {
      const did = { going: "tham gia kèo", waitlist: "vào hàng chờ", declined: "hủy tham gia" }[r.status];
      if (before || r.status !== "declined") this.system(m.chatId, `${u.name} ${did}.`);
      if (u.id !== m.hostId && (before || r.status !== "declined")) this.notify(m.hostId, `${u.name} ${did} ${this.when(m)}${free ? `, vị trí ${positionOf(m.sport, free)!.name.toLowerCase()}` : ""}`, href);
    }
    return r.status;
  }
  private cancelMatch(m: Match, text: string) {
    if (m.cancelled) return;
    this.putMatch({ ...m, cancelled: true });
    this.system(m.chatId, text);
    for (const x of m.members) if (x.userId !== m.hostId && x.status !== "declined") this.notify(x.userId, `Kèo ${this.when(m)} tại ${this.where(m)} đã hủy`, `/keo/xem/?id=${m.id}`);
  }

  private openMatch(c: Record<string, unknown>, host: User) {
    const m = this.cleanMatch(c, host.id);
    this.sql.exec("INSERT INTO chats VALUES(?,?,?,?,?,?)", m.chatId, "", m.id, host.id, JSON.stringify([host.id]), this.now());
    this.putMatch(m);
    this.system(m.chatId, "Nhóm của kèo đã được tạo. Mời thêm người cho đủ nhé.");
    return m.id;
  }

  private busy(venue: string, court: string, date: string, start: number, slots: number, except = "") {
    return this.all("SELECT data FROM bookings WHERE venue=? AND date=?", venue, date).map((r) => JSON.parse(r.data as string) as Booking)
      .some((b) => b.id !== except && b.courtId === court && (b.status === "pending" || b.status === "confirmed" || (b.status === "held" && b.expiresAt > this.now())) && start < b.start + b.slots * 30 && b.start < start + slots * 30);
  }

  /** `u`: the player asking. Null when the owner or the admin writes it in themselves. */
  private book(v: Venue, c: Record<string, unknown>, u: User | null) {
    const owner = !u;
    const court = bookableCourts(v).find((x) => x.id === c.courtId);
    const start = int(c.start, 0, 1440), slots = int(c.slots, 1, 48), date = String(c.date ?? "");
    if (!court || start % 30 || !/^\d{4}-\d\d-\d\d$/.test(date) || date < this.today() || date > this.today(60)) throw new Fail("Ngày giờ chưa đúng, chọn lại nhé.");
    if (!owner && date === this.today() && start <= this.minutes()) throw new Fail("Giờ này đã qua, chọn giờ khác nhé.");
    if (start < v.open || start + slots * 30 > v.close) throw new Fail("Ngoài giờ mở cửa của sân.");
    if (this.busy(v.slug, court.id, date, start, slots)) throw new Fail("Giờ này vừa có người đặt. Chọn giờ khác nhé.");
    // The price always comes from the venue's own table, never from the screen.
    const price = rangePrice(v.rules, dayTypeOf(new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8))), start, slots);
    if (!owner && price === null) throw new Fail("Khung giờ này chưa có giá.");
    const total = c.source === "block" ? 0 : price ?? 0;
    const deposit = !owner && FEATURES.deposit ? Math.round((total * v.depositPercent) / 100_000) * 1000 : 0;
    if (u && this.all("SELECT data FROM bookings WHERE user=? AND date>=? AND status IN ('held','pending')", u.id, this.today()).length >= 3) throw new Fail("Bạn đang có 3 yêu cầu chờ sân trả lời. Hủy bớt trước khi đặt thêm.");
    const b: Booking = { id: uid("b"), venueSlug: v.slug, courtId: court.id, date, start, slots, total, deposit, status: owner ? "confirmed" : deposit ? "held" : "pending", createdAt: this.now(), expiresAt: this.now() + v.holdMinutes * MIN, userId: u?.id ?? null, guestName: owner ? (c.source === "block" ? undefined : str(c.guestName, 60)) : u!.name, guestPhone: owner ? str(c.guestPhone, 20) || undefined : u!.phone ?? undefined, payCode: code(), source: owner ? (c.source === "block" ? "block" : "manual") : "app" };
    this.putBooking(b);
    if (u && v.ownerId) this.notify(v.ownerId, `${u.name} xin đặt ${v.name}, ${this.when(b)}`, "/quan-ly/dat-san/");
    return b.id;
  }

  private cleanMatch(c: Record<string, unknown>, host: string, old?: Match): Match {
    const v = c.venueSlug ? this.venue(String(c.venueSlug)) : undefined;
    const sport = v?.sport ?? c.sport;
    const date = String(c.date ?? ""), place = v ? undefined : str(c.place, 120);
    if (!isSport(sport)) throw new Fail("Chưa chọn môn.");
    if (!v && (place?.length ?? 0) < 3) throw new Fail("Nhập địa điểm.");
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || Number.isNaN(Date.parse(date)) || (!old && (date < this.today() || date > this.today(60)))) throw new Fail("Ngày chưa đúng.");
    const start = int(c.start, 0, 1439), max = int(c.max, 2, 40, 10), min = int(c.min, 2, max);
    if (!old && date === this.today() && start <= this.minutes()) throw new Fail("Giờ này đã qua, chọn giờ khác nhé.");
    const needs = (Array.isArray(c.needs) ? (c.needs as Need[]) : []).filter((n) => positionOf(sport, n?.pos)).map((n) => ({ pos: n.pos, count: int(n.count, 1, 10) })).slice(0, 8);
    if (needs.reduce((a, n) => a + n.count, 0) > max - 1) throw new Fail("Số vị trí đang cần nhiều hơn số chỗ còn lại.");
    const id = old?.id ?? uid("m");
    return {
      id, hostId: host, sport, venueSlug: v?.slug, place, date, start, duration: int(c.duration, 30, 480, 90), min, max,
      level: (LEVELS as readonly string[]).includes(String(c.level)) ? String(c.level) : LEVELS[1], fee: int(c.fee, 0, 10_000_000), visibility: c.visibility === "private" ? "private" : "public", note: str(c.note, 500),
      members: old?.members ?? [{ userId: host, status: "going", joinedAt: this.now() } satisfies Member], chatId: old?.chatId ?? uid("c"), needs, cancelled: old?.cancelled,
    };
  }

  private cleanVenue(x: Record<string, unknown>): Venue {
    const name = str(x.name, 100), address = str(x.address, 240), district = str(x.district, 60);
    if (name.length < 3) throw new Fail("Nhập tên sân.");
    if (address.length < 5) throw new Fail("Nhập địa chỉ sân.");
    if (!isSport(x.sport)) throw new Fail("Chọn môn của sân.");
    const pics = photos(x.photos, 15);
    if (!pics.length) throw new Fail("Cần ít nhất một ảnh sân.");
    const open = int(x.open, 0, 1410, 360), close = int(x.close, open + 30, 1440, 1320);
    const slug = str(x.slug, 80) || `${name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50)}-${crypto.randomUUID().slice(0, 5)}`;
    const rules = (Array.isArray(x.rules) ? (x.rules as PriceRule[]) : []).slice(0, 12).map((r): PriceRule => ({ dayType: r.dayType === "weekend" ? "weekend" : "weekday", from: int(r.from, 0, 1440), to: int(r.to, 0, 1440), price: int(r.price, 0, 50_000_000) })).filter((r) => r.to > r.from && r.price > 0);
    const lat = Number(x.lat), lng = Number(x.lng);
    const here = Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !!(lat || lng);
    const courts = (Array.isArray(x.courts) ? (x.courts as Venue["courts"]) : []).slice(0, 40).map((k, i) => ({ id: str(k?.id, 60) || `${slug}-${i + 1}`, name: str(k?.name, 40) || `Sân ${i + 1}` }));
    const boards = photos(x.priceBoards, 6);
    return {
      slug, name, sport: x.sport, district, address, lat: here ? lat : 10.7835, lng: here ? lng : 106.6868, ...(x.byAddress || !here ? { byAddress: true } : {}),
      photos: pics, description: str(x.description, 1500), amenities: (Array.isArray(x.amenities) ? x.amenities : []).map((a) => str(a, 40)).filter(Boolean).slice(0, 20), open, close,
      phone: str(x.phone, 30), ...(str(x.zalo, 30) ? { zalo: str(x.zalo, 30) } : {}), ownerId: str(x.ownerId, 40), holdMinutes: int(x.holdMinutes, 5, 120, 10), depositPercent: int(x.depositPercent, 0, 100), cancelPolicy: str(x.cancelPolicy, 500), ...(x.noHours ? { noHours: true } : {}), ...(str(x.sessions, 60) ? { sessions: str(x.sessions, 60) } : {}),
      courts: courts.length || !rules.length ? courts : bookableCourts({ slug, courts }), rules, ...(boards.length ? { priceBoards: boards } : {}),
      status: x.status === "pending_review" || x.status === "hidden" ? x.status : "published", ...(x.sample ? { sample: true } : {}),
    };
  }

  /** Takes a person's words, name and number out of what other people and the admin can still read. */
  private forget(u: User) {
    const who = "Một người chơi";
    this.sql.exec("DELETE FROM polls WHERE id IN (SELECT json_extract(data, '$.pollId') FROM messages WHERE user=?)", u.id);
    this.sql.exec("DELETE FROM messages WHERE user=?", u.id);
    // Only where the site itself wrote the name, so a short name never eats into other words.
    const name = u.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const wrote = new RegExp(`^${name}(?= (?:tham gia|vào|hủy|rời|xin|đã|được|chưa|mời|không))|(?<=(?:quyền chủ kèo cho|Chủ kèo đã mời) )${name}(?=\\.| rời)`);
    for (const r of this.all<{ id: string; data: string }>("SELECT id, data FROM messages WHERE user='system' AND instr(data, ?)>0", JSON.stringify(u.name).slice(1, -1))) {
      const m = JSON.parse(r.data) as Message;
      this.sql.exec("UPDATE messages SET data=? WHERE id=?", JSON.stringify({ ...m, text: m.text?.replace(wrote, who) }), r.id);
    }
    for (const r of this.all<{ id: string; text: string }>("SELECT id, text FROM notices WHERE instr(text, ?)>0", u.name)) {
      if (r.text.startsWith(`${u.name} (`) || r.text.startsWith(`${u.name} tạo bình chọn`)) this.sql.exec("DELETE FROM notices WHERE id=?", r.id); // quotes a chat message
      else this.sql.exec("UPDATE notices SET text=? WHERE id=?", r.text.replace(wrote, who), r.id);
    }
    const box = this.userData(u).mail ?? "-", marks = [u.phone, this.userData(u).mail].filter((x): x is string => !!x);
    for (const r of this.all<{ id: string; kind: string; reach: string; text: string }>("SELECT id, kind, reach, text FROM inbox")) {
      const theirs = (!!u.phone && normalizePhone(r.reach) === u.phone) || r.reach.trim().toLowerCase() === box;
      if (theirs && r.kind !== "report") {
        this.sql.exec("DELETE FROM support_msgs WHERE thread IN (SELECT v FROM settings WHERE k=?)", `inbox_thread:${r.id}`);
        this.sql.exec("DELETE FROM settings WHERE k=?", `inbox_thread:${r.id}`);
        this.sql.exec("DELETE FROM inbox WHERE id=?", r.id);
      } else if (theirs || marks.some((x) => r.text.includes(x))) {
        const text = marks.reduce((s, x) => s.replaceAll(`${u.name} (${x})`, "tài khoản đã xóa").replaceAll(x, "đã xóa"), r.text);
        this.sql.exec("UPDATE inbox SET text=? WHERE id=?", text, r.id);
        if (theirs) this.sql.exec("UPDATE inbox SET name='Tài khoản đã xóa', reach='' WHERE id=?", r.id);
      }
    }
    // A venue nobody has approved goes with its owner. A published one stays for the players, without the personal number.
    this.sql.exec("DELETE FROM venues WHERE owner=? AND status='pending_review'", u.id);
    for (const v of this.all("SELECT * FROM venues WHERE owner=?", u.id).map((r) => this.toVenue(r))) this.putVenue({ ...v, phone: u.phone && normalizePhone(v.phone) === u.phone ? "" : v.phone, zalo: u.phone && normalizePhone(v.zalo ?? "") === u.phone ? undefined : v.zalo });
  }
  private dropUser(id: string): string | undefined {
    for (const r of this.all("SELECT data FROM matches WHERE date>=? AND data LIKE ?", this.today(), `%"${id}"%`)) {
      const m = JSON.parse(r.data as string) as Match;
      const u = this.user(id);
      if (m.hostId === id) this.cancelMatch(m, "Kèo đã hủy vì chủ kèo không còn dùng trang.");
      else if (u) this.join(m, u, "declined", undefined, true);
    }
    for (const g of this.all("SELECT * FROM chats WHERE members LIKE ?", `%"${id}"%`).map((r) => this.toChat(r))) this.setMembers(g.id, g.memberIds.filter((x) => x !== id));
    for (const b of this.all("SELECT data FROM bookings WHERE user=?", id).map((r) => JSON.parse(r.data as string) as Booking)) {
      const open = b.date >= this.today() && (b.status === "held" || b.status === "pending" || b.status === "confirmed");
      this.putBooking({ ...b, userId: null, guestName: "Tài khoản đã xóa", guestPhone: undefined, ...(open ? { status: "cancelled" as const, cancelReason: "Người chơi đã xóa tài khoản" } : {}) });
    }
    this.sql.exec("DELETE FROM invites WHERE to_id=? OR from_id=?", id, id);
    this.sql.exec("DELETE FROM notices WHERE user=?", id);
    this.sql.exec("DELETE FROM sessions WHERE user=?", id);
    // What they wrote to the admin carries their name and number, so it goes too. Reports about them stay, without either.
    const gone = this.user(id);
    if (gone) { this.forget(gone); this.sql.exec("DELETE FROM tg_wait WHERE phone=?", gone.phone); }
    this.sql.exec("DELETE FROM inbox WHERE id IN (SELECT substr(k, 14) FROM settings WHERE k LIKE 'inbox_thread:%' AND v=?)", id);
    this.sql.exec("DELETE FROM settings WHERE k LIKE 'inbox_thread:%' AND v=?", id);
    this.sql.exec("DELETE FROM support_msgs WHERE thread=? OR user=?", id, id);
    this.sql.exec("DELETE FROM rsvp_log WHERE user_id=?", id);
    this.sql.exec("UPDATE venues SET owner='' WHERE owner=?", id);
    this.sql.exec("DELETE FROM users WHERE id=?", id);
    const face = gone && this.userData(gone).avatar;
    return face ? this.dropAvatar(face) : undefined;
  }

  /* ── photos ── */
  addImage(mime: string, bytes: ArrayBuffer, by: string): AdminImage {
    if (by !== "admin" && (this.one("SELECT count(*) n FROM images WHERE uploader=?", by)!.n as number) >= 60) throw new Fail("Bạn đã tải lên 60 ảnh. Liên hệ admin nếu cần thêm.");
    const id = uid("img");
    this.sql.exec("INSERT INTO images VALUES(?,?,?,?,?,?)", id, mime, bytes, bytes.byteLength, by, this.now());
    return { id, url: `/api/img/${id}`, size: bytes.byteLength, at: this.now(), by };
  }
  /** A photo that went to the photo store: only its address stays here, so the admin can find it again. */
  noteImage(url: string, size: number, by: string) {
    if (INSIDE.test(url)) this.sql.exec("INSERT OR IGNORE INTO images VALUES(?,?,NULL,?,?,?)", url.slice("/api/img/".length), "", int(size, 0, MAX_IMAGE * 4), by, this.now());
  }
  image(id: string) { return this.one<{ mime: string; bytes: ArrayBuffer }>("SELECT mime, bytes FROM images WHERE id=?", id); }

  /* ── the admin ── */
  admin(): AdminData {
    return {
      users: this.all<User>("SELECT * FROM users ORDER BY created DESC").map((u) => ({ id: u.id, phone: u.phone ?? "", mail: this.userData(u).mail, google: !!this.userData(u).google, name: u.name, area: u.area, areas: this.areasOf(u), showPhone: this.showPhoneOf(u), avatar: this.userData(u).avatar, bio: this.userData(u).bio, role: u.role, verified: u.verified ?? undefined, banned: !!u.banned, open: !!u.open, skills: this.skillsOf(u), created: u.created, seen: u.seen })),
      venues: this.all("SELECT * FROM venues ORDER BY status='pending_review' DESC, at DESC").map((r) => this.toVenue(r)),
      matches: this.all("SELECT data FROM matches ORDER BY date DESC LIMIT 500").map((r) => JSON.parse(r.data as string) as Match),
      bookings: this.all("SELECT data FROM bookings ORDER BY date DESC LIMIT 500").map((r) => JSON.parse(r.data as string) as Booking),
      inbox: this.all("SELECT * FROM inbox ORDER BY done, at DESC LIMIT 500").map((r) => {
        const th = this.one<{ v: string }>("SELECT v FROM settings WHERE k=?", `inbox_thread:${r.id}`)?.v;
        const rep = th ? this.one<{ text: string; at: number }>("SELECT text, at FROM support_msgs WHERE thread=? AND sender='admin' ORDER BY at DESC LIMIT 1", th) : undefined;
        return { id: r.id, kind: r.kind, name: r.name, reach: r.reach, text: r.text, at: r.at, done: !!r.done, thread: th, reply: rep?.text, replyAt: rep?.at } as Inbox;
      }),
      images: this.all("SELECT id, size, at, uploader FROM images ORDER BY at DESC").map((r) => ({ id: r.id as string, url: `/api/img/${r.id}`, size: r.size as number, at: r.at as number, by: r.uploader as string })),
      groups: this.all("SELECT * FROM chats WHERE match_id='' ORDER BY at DESC LIMIT 500").map((r) => { const g = this.toChat(r); return { id: g.id, name: g.name, hostId: g.hostId, memberIds: g.memberIds, at: r.at as number }; }),
      contact: this.contact(),
      brand: this.brand(),
    };
  }

  async manage(c: Op): Promise<Record<string, unknown>> {
    const id = String(c.id ?? "");
    const d = (c.data ?? {}) as Record<string, unknown>;
    switch (c.op) {
      case "put-venue": {
        const old = id ? this.venue(id) : undefined;
        if (id && !old) throw new Fail("Sân không còn.", "gone", 404);
        const v = this.cleanVenue({ ...old, ...d, slug: id || undefined });
        if (v.ownerId && !this.user(v.ownerId)) throw new Fail("Không có người dùng này để làm chủ sân.");
        this.putVenue(v);
        if (old?.status === "pending_review" && v.status === "published" && v.ownerId) this.notify(v.ownerId, `${v.name} đã được duyệt và đang hiển thị`, `/san/xem/?slug=${v.slug}`);
        return { id: v.slug };
      }
      case "del-venue": this.sql.exec("DELETE FROM venues WHERE slug=?", id); return {};
      case "put-user": {
        const verified = d.verified === "admin" || d.verified === "sms" ? d.verified : undefined;
        const role: Role = d.role === "owner" ? "owner" : "player";
        const email = d.mail ? cleanEmail(d.mail) : undefined;
        if (d.mail && !email) throw new Fail("Email chưa đúng.");
        const box = email && this.by("mail", email);
        if (box && box.id !== id) throw new Fail("Email này thuộc tài khoản khác.");
        const face = d.avatar ? photo(d.avatar) : undefined;
        if (d.avatar && !face) throw new Fail("Ảnh này không dùng được. Chọn ảnh khác nhé.");
        const areas = Array.isArray(d.areas) ? [...new Set(d.areas.map((a) => str(a, 60)).filter(Boolean))].slice(0, 3) : undefined;
        const bio = str(d.bio, 160).replace(/[<>]/g, "").replace(/\s+/g, " ") || undefined;
        if (!id) {
          if (!d.phone && !email) throw new Fail("Nhập số điện thoại hoặc email.");
          const made = await this.addUser({ phone: d.phone ? this.phone(d.phone) : null, mail: email ?? undefined, name: this.name(d.name), pass: d.phone || d.pass ? this.pass(d.pass) : undefined, verified: d.phone ? verified : undefined, role, area: areas?.[0] ?? (str(d.area, 60) || undefined) });
          this.sql.exec("UPDATE users SET open=?, data=? WHERE id=?", d.open === false ? 0 : 1, JSON.stringify({ ...this.userData(this.user(made)!), areas, bio, avatar: face, showPhone: !!d.showPhone }), made);
          return { id: made };
        }
        const u = this.user(id);
        if (!u) throw new Fail("Người dùng không còn.", "gone", 404);
        const was = this.userData(u);
        const next: UserData = {
          ...was,
          ...(d.mail === undefined ? {} : { mail: email ?? undefined }),
          ...(areas ? { areas } : {}),
          ...(d.bio === undefined ? {} : { bio }),
          ...(d.showPhone === undefined ? {} : { showPhone: !!d.showPhone }),
          ...(d.avatar === undefined ? {} : { avatar: face ?? undefined }),
        };
        // Someone who signs in by email may not have given a number yet.
        const typed = d.phone === undefined ? u.phone : d.phone;
        const phone = typed ? this.phone(typed) : null;
        if (!phone && u.phone && !next.mail && !next.google) throw new Fail("Người này chỉ vào bằng số điện thoại. Thêm email trước khi bỏ số.");
        if (!phone && !next.mail && !next.google) throw new Fail("Người này chỉ vào bằng email. Thêm số điện thoại trước khi bỏ email.");
        if (phone && this.one("SELECT 1 x FROM users WHERE phone=? AND id<>?", phone, id)) throw new Fail("Số này thuộc tài khoản khác.");
        const hash = d.pass ? await hashPass(this.pass(d.pass), u.salt) : u.hash;
        this.sql.exec("UPDATE users SET phone=?, name=?, area=?, role=?, verified=?, banned=?, open=?, hash=? WHERE id=?", phone, this.name(d.name ?? u.name), areas ? (areas[0] ?? "") : str(d.area ?? u.area, 60), role, phone ? (verified ?? null) : null, d.banned ? 1 : 0, d.open ? 1 : 0, hash, id);
        // The chat proved the old number, not the new one.
        if (phone !== u.phone) next.tg = undefined;
        this.sql.exec("UPDATE users SET data=? WHERE id=?", JSON.stringify(next), id);
        if (d.banned || d.pass) this.sql.exec("DELETE FROM sessions WHERE user=?", id);
        return { id, ...(was.avatar && was.avatar !== next.avatar ? { gone: this.dropAvatar(was.avatar) } : {}) };
      }
      case "del-user": return { gone: this.dropUser(id) };
      case "drop-avatar": {
        const u = this.user(id);
        const { avatar, ...rest } = u ? this.userData(u) : {};
        if (!u || !avatar) return {};
        this.sql.exec("UPDATE users SET data=? WHERE id=?", JSON.stringify(rest), id);
        return { gone: this.dropAvatar(avatar) };
      }
      case "drop-user-skills": {
        // Only the profile goes: areas and the recovery code live in the same column.
        const u = this.user(id);
        if (u) this.sql.exec("UPDATE users SET data=? WHERE id=?", JSON.stringify({ ...this.userData(u), skills: {} }), id);
        return {};
      }
      case "put-skills": {
        const u = this.user(id);
        if (!u || !isSport(d.sport)) throw new Fail("Người dùng không còn.", "gone", 404);
        const data = JSON.parse(u.data) as { skills?: Me["skills"] };
        const a = d.remove ? null : cleanAnswers(d.sport, d);
        if (!d.remove && !a) throw new Fail("Chọn trình độ, vị trí và ít nhất một điểm mạnh.");
        const { [d.sport]: _, ...rest } = data.skills ?? {};
        this.sql.exec("UPDATE users SET data=? WHERE id=?", JSON.stringify({ ...data, skills: a ? { ...rest, [d.sport]: assess(d.sport, a) } : rest }), id);
        return {};
      }
      case "put-match": {
        if (!id) {
          const host = this.user(String(d.hostId ?? ""));
          if (!host) throw new Fail("Chọn người làm chủ kèo.");
          return { id: this.openMatch(d, host) };
        }
        const m = this.match(id);
        if (!m) throw new Fail("Kèo không còn.", "gone", 404);
        const host = this.user(String(d.hostId ?? m.hostId));
        if (!host && d.hostId && d.hostId !== m.hostId) throw new Fail("Chọn người làm chủ kèo.");
        const newHost = host && host.id !== m.hostId ? host : undefined;
        const next = this.cleanMatch({ ...m, ...d }, newHost?.id ?? m.hostId, m);
        // The host always plays, so a new one needs a place first.
        if (newHost && !m.members.some((x) => x.userId === newHost.id && x.status === "going")) {
          if (next.members.filter((x) => x.status === "going").length >= next.max) throw new Fail("Kèo đã đủ người. Tăng số người trước khi đổi sang chủ kèo mới.");
          next.members = [...m.members.filter((x) => x.userId !== newHost.id), { userId: newHost.id, status: "going", joinedAt: this.now() }];
          this.setMembers(m.chatId, [...(this.chat(m.chatId)?.memberIds ?? []), newHost.id]);
        }
        this.putMatch({ ...next, leaveRequests: m.leaveRequests });
        if (newHost) {
          this.sql.exec("UPDATE chats SET host=? WHERE id=?", newHost.id, m.chatId);
          this.system(m.chatId, `Admin đã chuyển quyền chủ kèo cho ${newHost.name}.`);
          this.notify(newHost.id, `Bạn là chủ kèo ${this.when(next)}`, `/keo/xem/?id=${m.id}`);
        }
        if (d.cancelled && !m.cancelled) this.cancelMatch(this.match(id)!, "Admin đã hủy kèo này.");
        return {};
      }
      case "match-add": case "match-drop": {
        const m = this.match(id), x = this.user(String(d.userId ?? ""));
        if (!m || !x) throw new Fail("Kèo hoặc người này không còn.", "gone", 404);
        if (m.cancelled) throw new Fail("Kèo này đã hủy.");
        if (c.op === "match-drop") {
          if (x.id === m.hostId) throw new Fail("Đây là chủ kèo. Đổi chủ kèo trước.");
          this.join(m, x, "declined");
          this.notify(x.id, `Bạn không còn trong kèo ${this.when(m)}`, `/keo/xem/?id=${id}`);
          return {};
        }
        if (m.members.some((y) => y.userId === x.id && y.status === "going")) throw new Fail(`${x.name} đang ở trong kèo rồi.`);
        if (m.members.filter((y) => y.status === "going").length >= m.max) throw new Fail("Kèo đã đủ người. Tăng số người trước.");
        this.join(m, x, "going");
        this.notify(x.id, `Admin đã thêm bạn vào kèo ${this.when(m)}`, `/keo/xem/?id=${id}`);
        return {};
      }
      case "put-group": {
        const g = this.chat(id);
        if (!g || g.matchId) throw new Fail("Nhóm không còn.", "gone", 404);
        const name = d.name === undefined ? g.name : str(d.name, 60);
        if (name.length < 2) throw new Fail("Nhập tên nhóm.");
        // Takes people out; nobody is put into a private group from here.
        const stay = Array.isArray(d.memberIds) ? g.memberIds.filter((x) => (d.memberIds as unknown[]).includes(x)) : g.memberIds;
        const host = d.hostId === undefined ? g.hostId : String(d.hostId);
        if (host !== g.hostId && !stay.includes(host)) throw new Fail("Trưởng nhóm phải là người trong nhóm.");
        this.sql.exec("UPDATE chats SET name=?, host=? WHERE id=?", name, stay.includes(host) ? host : (stay[0] ?? ""), id);
        this.setMembers(id, stay);
        for (const x of g.memberIds) if (!stay.includes(x)) this.notify(x, `Bạn không còn trong nhóm ${name}`, "/nhom/");
        return {};
      }
      case "del-group": {
        const g = this.chat(id);
        if (g?.matchId) throw new Fail("Nhóm này của một kèo. Xóa trong phần Kèo.");
        for (const q of ["DELETE FROM messages WHERE chat=?", "DELETE FROM polls WHERE chat=?", "DELETE FROM chats WHERE id=?"]) this.sql.exec(q, id);
        return {};
      }
      case "del-match": {
        const m = this.match(id);
        if (m) for (const q of ["DELETE FROM messages WHERE chat=?", "DELETE FROM polls WHERE chat=?", "DELETE FROM chats WHERE id=?"]) this.sql.exec(q, m.chatId);
        this.sql.exec("DELETE FROM invites WHERE match_id=?", id);
        this.sql.exec("DELETE FROM matches WHERE id=?", id);
        return {};
      }
      case "put-booking": {
        const b = this.booking(id);
        if (!b) throw new Fail("Lượt đặt không còn.", "gone", 404);
        const v = this.venue(b.venueSlug);
        const court = d.courtId === undefined ? b.courtId : (v && bookableCourts(v).find((x) => x.id === d.courtId)?.id);
        const date = str(d.date ?? b.date, 10), start = int(d.start ?? b.start, 0, 1410), slots = int(d.slots ?? b.slots, 1, 48);
        const moved = court !== b.courtId || date !== b.date || start !== b.start || slots !== b.slots;
        if (moved) {
          if (!v || !court || start % 30 || !/^\d{4}-\d\d-\d\d$/.test(date) || Number.isNaN(Date.parse(date))) throw new Fail("Ngày giờ chưa đúng, chọn lại nhé.");
          if (this.busy(v.slug, court, date, start, slots, id)) throw new Fail("Giờ này đã có người đặt.");
        }
        const status = d.status === "confirmed" || d.status === "cancelled" || d.status === "completed" ? d.status : b.status;
        this.putBooking({ ...b, courtId: court!, date, start, slots, status, ...(d.guestName !== undefined ? { guestName: str(d.guestName, 60) || undefined } : {}), ...(d.guestPhone !== undefined ? { guestPhone: str(d.guestPhone, 20) || undefined } : {}), ...(status === "cancelled" ? { cancelReason: str(d.reason, 200) || "Admin hủy" } : {}) });
        if (b.userId && status !== b.status) this.notify(b.userId, `Lượt đặt ${this.when(b)} ${status === "confirmed" ? "đã được xác nhận" : status === "cancelled" ? "đã bị hủy" : "đã hoàn tất"}`, `/dat-san/?id=${b.id}`);
        else if (b.userId && moved) this.notify(b.userId, `Lượt đặt được đổi sang ${this.when({ date, start })}`, `/dat-san/?id=${b.id}`);
        return {};
      }
      case "add-booking": {
        const v = this.venue(String(d.venueSlug ?? ""));
        if (!v) throw new Fail("Chọn sân.");
        return { id: this.book(v, d, null) };
      }
      case "del-booking": this.sql.exec("DELETE FROM bookings WHERE id=?", id); return {};
      case "put-inbox": this.sql.exec("UPDATE inbox SET done=? WHERE id=?", d.done ? 1 : 0, id); return {};
      case "reply-inbox": {
        const item = this.one("SELECT * FROM inbox WHERE id=?", id);
        if (!item) throw new Fail("Tin nhắn không còn.", "gone", 404);
        const replyText = str(d.reply, 2000);
        if (replyText.length < 1) throw new Fail("Nhập nội dung trả lời.");
        const th = this.one<{ v: string }>("SELECT v FROM settings WHERE k=?", `inbox_thread:${id}`)?.v ?? id;
        this.sql.exec("INSERT INTO support_msgs VALUES(?,?,?,?,?,?,?,?)", uid("sm"), th, "", "Admin", String(item.reach ?? ""), "admin", replyText, this.now());
        this.sql.exec("UPDATE inbox SET done=1 WHERE id=?", id);
        const owner = this.user(th);
        if (owner) this.notify(owner.id, "Admin đã trả lời tin nhắn hỗ trợ của bạn", "/lien-he/");
        return isEmail(String(item.reach ?? "")) ? { mail: { to: item.reach, text: replyText } } : {};
      }
      case "del-inbox": this.sql.exec("DELETE FROM inbox WHERE id=?", id); return {};
      case "del-image": {
        const url = photo(`/api/img/${id}`);
        if (!url) throw new Fail("Ảnh không còn.", "gone", 404);
        const used = this.all("SELECT * FROM venues WHERE data LIKE ?", `%${url}"%`).map((r) => this.toVenue(r));
        const last = used.find((v) => v.photos.length > 0 && v.photos.every((p) => p === url));
        if (last) throw new Fail(`Đây là ảnh duy nhất của ${last.name}. Thêm ảnh khác cho sân trước khi xóa.`);
        for (const v of used) this.putVenue({ ...v, photos: v.photos.filter((p) => p !== url), priceBoards: v.priceBoards?.filter((p) => p !== url) });
        for (const x of this.all<User>("SELECT * FROM users WHERE data LIKE ?", `%${url}"%`)) if (this.userData(x).avatar === url) this.sql.exec("UPDATE users SET data=? WHERE id=?", JSON.stringify({ ...this.userData(x), avatar: undefined }), x.id);
        const { logo, logoDark, ...brand } = this.brand();
        if (logo === url || logoDark === url) this.sql.exec("INSERT OR REPLACE INTO settings VALUES('brand',?)", JSON.stringify({ ...brand, ...(logo === url ? {} : { logo }), ...(logoDark === url ? {} : { logoDark }) }));
        // The photos the site came with are part of its pages, so only what was uploaded here is also deleted from the photo store.
        const uploaded = !!this.one("SELECT 1 x FROM images WHERE id=?", id);
        this.sql.exec("DELETE FROM images WHERE id=?", id);
        return uploaded ? { gone: url } : {};
      }
      case "put-brand": {
        const line = (x: unknown, max: number) => str(x, max).replace(/[<>\n]/g, " ").replace(/\s+/g, " ").trim() || undefined;
        const v: Brand = { name: line(d.name, 40), hero: line(d.hero, 80), tagline: line(d.tagline, 160), logo: photo(d.logo) ?? undefined, logoDark: photo(d.logoDark) ?? undefined };
        if (v.name && v.name.length < 2) throw new Fail("Tên trang cần ít nhất 2 ký tự.");
        if ((d.logo && !v.logo) || (d.logoDark && !v.logoDark)) throw new Fail("Ảnh này không dùng được. Chọn ảnh khác nhé.");
        this.sql.exec("INSERT OR REPLACE INTO settings VALUES('brand',?)", JSON.stringify(v));
        return {};
      }
      case "put-contact": {
        const fb = str(d.facebook, 200);
        if (fb && !/^https:\/\//.test(fb)) throw new Fail("Đường dẫn Facebook phải bắt đầu bằng https://");
        const v: Contact = { zalo: str(d.zalo, 30), phone: str(d.phone, 30), email: str(d.email, 100), facebook: fb, hours: str(d.hours, 80) };
        this.sql.exec("INSERT OR REPLACE INTO settings VALUES('contact',?)", JSON.stringify(v));
        return {};
      }
    }
    throw new Fail("Không có việc này.", "op", 404);
  }
}

const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json" } });

export class Site {
  private db: SiteDb;
  private out: Outbox;
  constructor(private ctx: { storage: { sql: Sql; getAlarm(): Promise<number | null>; setAlarm(t: number): Promise<void> } }, private env: SyncEnv = {}) {
    this.db = new SiteDb(ctx.storage.sql);
    this.out = new Outbox(ctx.storage.sql);
  }
  /** Changes leave a few seconds after they are made, so nobody waits for them. */
  private async later(ms = 3000) { if (syncReady(this.env) && this.out.left() && !(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + ms); }
  async alarm() { if (!(await this.out.flush(this.env)).ok) await this.later(5 * MIN); }
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    try {
      if (url.pathname === "/who") return json({ id: (await this.db.who(req.headers.get("x-session") ?? undefined))?.id });
      if (url.pathname === "/tg") {
        const t = (await req.json()) as { op: "start" | "open" | "contact"; phone: string; chat: string; nonce: string; fresh?: boolean };
        return json(t.op === "start" ? this.db.tgStart(t.phone, !!t.fresh) : { result: t.op === "open" ? this.db.tgOpen(t.nonce, t.chat) : this.db.tgContact(t.chat, t.phone) });
      }
      if (url.pathname === "/brand") return json(this.db.brand());
      if (url.pathname === "/note-image") { const i = (await req.json()) as { url: string; size: number; by: string }; this.db.noteImage(i.url, i.size, i.by); return json({}); }
      if (url.pathname === "/sync") return json({ ready: syncReady(this.env), ...(await this.out.flush(this.env)) });
      if (url.pathname === "/image") {
        if (req.method === "GET") {
          const i = this.db.image(url.searchParams.get("id") ?? "");
          return i ? new Response(i.bytes, { headers: { "content-type": i.mime } }) : json({ error: "Ảnh không còn." }, 404);
        }
        const by = url.searchParams.get("admin") ? "admin" : (await this.db.who(req.headers.get("x-session") ?? undefined))?.id;
        if (!by) throw new Fail("Bạn cần đăng nhập trước.", "login", 401);
        return json(this.db.addImage(req.headers.get("content-type")!, await req.arrayBuffer(), by));
      }
      const c = (await req.json()) as Call;
      if (url.pathname === "/venues") return json(this.db.snapshot(null, false).venues);
      if (url.pathname === "/admin") {
        const out = c.op === "all" ? {} : await this.db.manage(c);
        if (c.op !== "all") { this.db.rev++; await this.later(); }
        return json({ ...out, all: this.db.admin() });
      }
      const out = c.op === "sync" ? {} : await this.db.run(c);
      if (c.op !== "sync") this.db.rev++;
      await this.later();
      const u = await this.db.who(out.token === undefined ? c.token : (out.token ?? undefined));
      if (c.op === "sync" && c.rev === this.db.rev && (c.as ?? "") === (u?.id ?? "")) return json({ same: true });
      // The venue list is most of the answer and rarely changes, so a browser that already has it does not get it again.
      const { venues, ...rest } = this.db.snapshot(u, !!c.sms, c.look, c.thread, !!c.tg, !!c.mail, c.googleId);
      const venueTag = tagOf(JSON.stringify(venues));
      return json({ ...out, rev: this.db.rev, venueTag, snap: c.venueTag === venueTag ? rest : { ...rest, venues } });
    } catch (e) {
      if (e instanceof Fail) return json({ error: e.message, code: e.code }, e.status);
      console.error(JSON.stringify({ at: "site.error", kind: e instanceof Error ? e.message : "unknown" }));
      return json({ error: "Máy chủ gặp lỗi, thử lại sau ít phút nhé." }, 500);
    }
  }
}
