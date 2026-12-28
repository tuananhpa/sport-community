/** Shapes shared by the server (worker/site.ts) and the browser copy (store.ts). */
import type { Person, SportId, Venue } from "./data";
import type { Member } from "./match";
import type { Need, SportProfile } from "./skills";

export type Role = "player" | "owner";
export type Me = {
  id: string;
  name: string;
  /** Empty for someone who came in by email or Google and has not given a number yet. */
  phone: string;
  mail?: string;
  google?: boolean;
  role: Role;
  area: string;
  /** Up to 3 preferred playing areas. */
  areas: string[];
  /** Whether other players can see this phone number on the profile. */
  showPhone: boolean;
  /** "sms": answered a code. "admin": checked by the admin. */
  verified?: "sms" | "admin";
  /** The site can send codes, and this number has not answered one yet: look, but do not join or host. */
  mustVerify?: boolean;
  skills: Partial<Record<SportId, SportProfile>>;
  /** Shown to hosts who look for players. */
  open: boolean;
  avatar?: string;
  bio?: string;
  /** Codes can go straight to this person's Telegram. */
  telegram?: boolean;
  hasPass?: boolean;
};

export type BookingStatus = "held" | "pending" | "confirmed" | "cancelled" | "expired" | "completed";
export type Booking = {
  id: string;
  venueSlug: string;
  courtId: string;
  date: string;
  start: number;
  slots: number;
  total: number;
  deposit: number;
  status: BookingStatus;
  createdAt: number;
  expiresAt: number;
  /** Null for walk-ins and for other people's bookings. */
  userId: string | null;
  guestName?: string;
  guestPhone?: string;
  payCode: string;
  source: "app" | "manual" | "block";
  cancelReason?: string;
};

export type Match = {
  id: string;
  hostId: string;
  /** Public phone number of the match host. */
  hostPhone?: string;
  sport: SportId;
  venueSlug?: string;
  place?: string;
  date: string;
  start: number;
  duration: number;
  min: number;
  max: number;
  level: string;
  fee: number;
  visibility: "public" | "private";
  note: string;
  members: Member[];
  chatId: string;
  cancelled?: boolean;
  /** Positions the host is short of. */
  needs?: Need[];
  /** Members requesting to leave within 1 hour before kickoff. */
  leaveRequests?: { userId: string; at: number }[];
  /** Only the host sees who was asked and what they said. */
  invited?: { userId: string; pos?: string; status: InviteStatus }[];
};
export type InviteStatus = "sent" | "yes" | "no";
export type Invite = { id: string; matchId: string; fromId: string; pos?: string; status: InviteStatus; at: number };

export type Chat = { id: string; name: string; matchId?: string; memberIds: string[]; hostId: string };
export type Message = { id: string; chatId: string; userId: string; text?: string; pollId?: string; expenseId?: string; system?: boolean; at: number };
export type Poll = { id: string; chatId: string; question: string; options: { id: string; text: string; votes: string[] }[]; multi: boolean; closed: boolean; by: string };
export type Notice = { id: string; userId: string; text: string; href: string; at: number; read: boolean };
export type SupportMessage = { id: string; sender: "user" | "admin"; text: string; at: number };
/** What the admin can change about the site itself. An empty field keeps the built-in one. */
export type Brand = { name?: string; logo?: string; /** For dark backgrounds, when the first one would not show. */ logoDark?: string; hero?: string; tagline?: string };
/** How to reach the admin. Empty until the admin fills it in. */
export type Contact = { zalo?: string; phone?: string; email?: string; facebook?: string; hours?: string };

export type Snapshot = {
  me: Me | null;
  sms: boolean;
  /** Codes can be sent over Telegram. */
  tg: boolean;
  /** Codes can be sent by email. */
  mail: boolean;
  /** The site's own id at Google, when signing in with Google is on. */
  google?: string;
  venues: Venue[];
  people: Person[];
  matches: Match[];
  invites: Invite[];
  chats: Chat[];
  messages: Message[];
  polls: Poll[];
  bookings: Booking[];
  notices: Notice[];
  support: SupportMessage[];
  contact: Contact;
  brand: Brand;
};

/* The admin page */
export type AdminUser = { id: string; phone: string; mail?: string; google?: boolean; name: string; area: string; areas?: string[]; showPhone?: boolean; role: Role; verified?: "sms" | "admin"; banned: boolean; open: boolean; skills: Me["skills"]; avatar?: string; bio?: string; created: number; seen: number };
export type Inbox = { id: string; kind: "contact" | "report" | "lead"; name: string; reach: string; text: string; at: number; done: boolean; thread?: string; reply?: string; replyAt?: number };
export type AdminImage = { id: string; url: string; size: number; at: number; by: string };
/** A group people made themselves. The admin sees who is in it, never what they write. */
export type AdminGroup = { id: string; name: string; hostId: string; memberIds: string[]; at: number };
export type AdminData = { users: AdminUser[]; venues: Venue[]; matches: Match[]; bookings: Booking[]; inbox: Inbox[]; images: AdminImage[]; groups: AdminGroup[]; contact: Contact; brand: Brand };
