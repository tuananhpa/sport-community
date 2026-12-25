/** Vietnamese mobile numbers. Shared by the sign-in screen and the OTP worker. */

const RANGES: Record<string, string[]> = {
  Viettel: ["032", "033", "034", "035", "036", "037", "038", "039", "086", "096", "097", "098"],
  VinaPhone: ["081", "082", "083", "084", "085", "088", "091", "094"],
  MobiFone: ["070", "076", "077", "078", "079", "089", "090", "093"],
  Vietnamobile: ["052", "056", "058", "092"],
  Gmobile: ["059", "099"],
  iTel: ["087"],
  Wintel: ["055"],
};

/** "+84 901 234 567", "84901234567" and "0901.234.567" all become "0901234567"; anything else is null. */
export function normalizePhone(raw: string): string | null {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("0084")) d = d.slice(2);
  if (d.startsWith("84") && d.length === 11) d = `0${d.slice(2)}`;
  return /^0\d{9}$/.test(d) && carrierOf(d) ? d : null;
}

/** A venue may be reached on a landline too: 028, 024, 0251… */
export const normalizeContact = (raw: string): string | null => {
  const d = raw.replace(/\D/g, "").replace(/^(?:00)?84(?=2)/, "0");
  return normalizePhone(raw) ?? (/^02\d{8,9}$/.test(d) ? d : null);
};

/** The network a prefix was issued to. Numbers can be ported, so show it as the prefix, never as the current network. */
export function carrierOf(phone: string): string | null {
  const p = phone.slice(0, 3);
  return Object.keys(RANGES).find((k) => RANGES[k].includes(p)) ?? null;
}

/** Repeated or sequential digits people type to get past a form. */
export function looksFake(phone: string): boolean {
  const tail = phone.slice(3);
  return /^(\d)\1{6}$/.test(tail) || tail === "1234567" || tail === "7654321" || tail === "0123456";
}

export const formatPhone = (p: string) => {
  const d = p.replace(/\D/g, "");
  if (d.startsWith("02") && d.length === 11) return d.replace(/(\d{3})(\d{4})(\d{4})/, "$1 $2 $3");
  if (d.startsWith("02") && d.length === 10) return d.replace(/(\d{3})(\d{3})(\d{4})/, "$1 $2 $3");
  return d.replace(/(\d{4})(\d{3})(\d{3})/, "$1 $2 $3");
};
export const maskPhone = (p: string) => `${p.slice(0, 4)} ••• ${p.slice(-3)}`;
