export type MemberStatus = "going" | "declined" | "waitlist";
export type Member = { userId: string; status: MemberStatus; joinedAt: number; pos?: string; /** Took one of the positions the host asked for. */ filled?: boolean };

/** Apply a member's RSVP. Full → waitlist. Leaving "going" promotes the earliest waitlisted member. */
export function rsvp(members: Member[], max: number, userId: string, want: "going" | "declined", now: number, pos?: string) {
  const rest = members.filter((m) => m.userId !== userId);
  const prev = members.find((m) => m.userId === userId);
  const going = rest.filter((m) => m.status === "going").length;
  const status: MemberStatus = want === "going" && going >= max ? "waitlist" : want;
  const keepTime = prev && (prev.status === status || (prev.status === "waitlist" && status === "waitlist"));
  let next = [...rest, { userId, status, joinedAt: keepTime ? prev!.joinedAt : now, ...(want === "declined" ? {} : pos ? { pos, filled: true } : prev?.pos ? { pos: prev.pos, filled: prev.filled } : {}) }];
  let promoted: string | null = null;
  if (prev?.status === "going" && status !== "going") {
    const first = next.filter((m) => m.status === "waitlist").sort((a, b) => a.joinedAt - b.joinedAt)[0];
    if (first) {
      promoted = first.userId;
      next = next.map((m) => (m.userId === first.userId ? { ...m, status: "going" } : m));
    }
  }
  return { members: next, status, promoted };
}
