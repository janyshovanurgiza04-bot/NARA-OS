/** Money is stored and added up as integer minor units. Floats are never used for arithmetic. */
export const CURRENCIES = ["JPY", "USD", "KGS"];

const DIGITS = { JPY: 0, USD: 2, KGS: 2 };
export const MAX_MINOR = 1_000_000_000_000;

/** "1 234,56" → 123456 for USD. Returns null for anything that is not an exact amount. */
export function parseMoney(input, currency) {
  let s = input.replace(/[\s  ]/g, "");
  // Commas followed by exactly three digits are thousands separators; a lone comma is a decimal.
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s))
    s = s.replace(/,/g, "");
  else
    s = s.replace(",", ".");
  const match = /^(\d+)(?:\.(\d+))?$/.exec(s);
  if (!match)
    return null;
  const digits = DIGITS[currency];
  const fraction = match[2] ?? "";
  if (fraction.length > digits)
    return null;
  const minor = Number(match[1] + fraction.padEnd(digits, "0"));
  return Number.isSafeInteger(minor) && minor <= MAX_MINOR ? minor : null;
}

export function formatMoney(minor, currency) {
  const digits = DIGITS[currency];
  const raw = String(Math.abs(minor)).padStart(digits + 1, "0");
  const whole = (digits ? raw.slice(0, -digits) : raw).replace(/\B(?=(\d{3})+$)/g, ",");
  const value = digits ? `${whole}.${raw.slice(-digits)}` : whole;
  const sign = minor < 0 ? "−" : "";
  return currency === "KGS" ? `${sign}${value} сом` : `${sign}${currency === "JPY" ? "¥" : "$"}${value}`;
}

/** Plain editable value for a form input. */
export function minorToInput(minor, currency) {
  const digits = DIGITS[currency];
  const raw = String(minor).padStart(digits + 1, "0");
  return digits ? `${raw.slice(0, -digits)}.${raw.slice(-digits)}` : raw;
}
