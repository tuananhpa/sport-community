// VietQR (NAPAS / EMVCo) payload builder. Spec: TLV fields, CRC16-CCITT (0x1021, init 0xFFFF) over the payload incl. "6304".
const tlv = (id: string, value: string) => `${id}${String(value.length).padStart(2, "0")}${value}`;

export function crc16(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** Strip Vietnamese diacritics: many banking apps only accept ASCII in the transfer note. */
export const toAscii = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^\x20-\x7E]/g, "");

export function vietQrPayload(opts: { bin: string; account: string; amount?: number; note?: string }): string {
  const beneficiary = tlv("00", opts.bin) + tlv("01", opts.account);
  const merchant = tlv("00", "A000000727") + tlv("01", beneficiary) + tlv("02", "QRIBFTTA");
  let body =
    tlv("00", "01") +
    tlv("01", opts.amount ? "12" : "11") +
    tlv("38", merchant) +
    tlv("53", "704") +
    (opts.amount ? tlv("54", String(Math.round(opts.amount))) : "") +
    tlv("58", "VN");
  if (opts.note) body += tlv("62", tlv("08", toAscii(opts.note).slice(0, 50)));
  body += "6304";
  return body + crc16(body);
}
