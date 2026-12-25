import { parsePhoneNumberFromString } from "libphonenumber-js";

export function normalizePhone(raw: unknown, defaultCountry: "BD" = "BD"): string | null {
  if (!raw) return null;
  const cleaned = String(raw).trim().replace(/[^\d+]/g, "");
  if (!cleaned) return null;

  const parsed = parsePhoneNumberFromString(cleaned, defaultCountry);
  if (!parsed || !parsed.isValid()) return null;
  return parsed.number; // E.164 format e.g. +8801712345678
}