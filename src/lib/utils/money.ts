/**
 * Integer minor-unit (paise/cents) money arithmetic to avoid IEEE-754 floating-point drift.
 */

export function toMinorUnits(amount: number | string): number {
  const str = typeof amount === "number" ? amount.toFixed(2) : amount.trim();
  const negative = str.startsWith("-");
  const clean = negative ? str.slice(1) : str;
  const [wholePart = "0", fracPart = ""] = clean.split(".");
  const whole = Number.parseInt(wholePart || "0", 10);
  const frac = Number.parseInt((fracPart + "00").slice(0, 2), 10);
  if (Number.isNaN(whole) || Number.isNaN(frac)) {
    throw new Error("Invalid monetary amount");
  }
  const minor = whole * 100 + frac;
  return negative ? -minor : minor;
}

export function fromMinorUnits(minor: number): number {
  return Number((minor / 100).toFixed(2));
}

export function addMoney(values: ReadonlyArray<number | string>): number {
  const totalMinor = values.reduce<number>((sum, val) => sum + toMinorUnits(val), 0);
  return fromMinorUnits(totalMinor);
}

export function subtractMoney(left: number | string, right: number | string): number {
  return fromMinorUnits(toMinorUnits(left) - toMinorUnits(right));
}

export function multiplyMoney(amount: number | string, factor: number): number {
  const minor = toMinorUnits(amount);
  return fromMinorUnits(Math.round(minor * factor));
}

export function computeLateFeeAmount(params: {
  principalAmount: number | string;
  lateFeeType: "fixed" | "percent";
  lateFeeValue: number | string;
}): number {
  const principalMinor = toMinorUnits(params.principalAmount);
  if (principalMinor <= 0) {
    return 0;
  }
  if (params.lateFeeType === "fixed") {
    return fromMinorUnits(toMinorUnits(params.lateFeeValue));
  }
  const pct =
    typeof params.lateFeeValue === "number" ? params.lateFeeValue : Number(params.lateFeeValue);
  return fromMinorUnits(Math.round((principalMinor * pct) / 100));
}

export function formatMoney(amount: number | string, currency = "INR"): string {
  const numeric = fromMinorUnits(toMinorUnits(amount));
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(numeric);
  } catch {
    return `${currency} ${numeric.toFixed(2)}`;
  }
}
