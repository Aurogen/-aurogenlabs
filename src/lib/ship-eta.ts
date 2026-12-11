import { DELIVERY_DAYS } from "@/lib/shipping";

/** Same-day cutoff, 12:00 PM Eastern, Monday–Friday (holidays are not counted: dates are estimates). */
const CUTOFF_HOUR_ET = 12;

/** Calendar date + time-of-day in New York for a given instant. */
function etParts(now: Date) {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric", hourCycle: "h23",
  });
  const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, min: +p.minute };
}

const isWeekend = (d: Date) => d.getUTCDay() === 0 || d.getUTCDay() === 6;
function addBusinessDays(d: Date, n: number) {
  const r = new Date(d);
  while (n > 0) { r.setUTCDate(r.getUTCDate() + 1); if (!isWeekend(r)) n--; }
  return r;
}

export interface ShipEta {
  /** Minutes left to ship today, or null when today's cutoff has passed / not a business day. */
  minutesLeft: number | null;
  shipDate: Date;
  arriveFrom: Date;
  arriveTo: Date;
}

/** When an order placed now ships and the UPS Ground delivery window (dates are UTC-midnight ET calendar days). */
export function shipEta(now = new Date()): ShipEta {
  const et = etParts(now);
  const today = new Date(Date.UTC(et.y, et.m - 1, et.d));
  const beforeCutoff = !isWeekend(today) && et.h < CUTOFF_HOUR_ET;
  const shipDate = beforeCutoff ? today : addBusinessDays(today, 1);
  return {
    minutesLeft: beforeCutoff ? CUTOFF_HOUR_ET * 60 - (et.h * 60 + et.min) : null,
    shipDate,
    arriveFrom: addBusinessDays(shipDate, DELIVERY_DAYS.min),
    arriveTo: addBusinessDays(shipDate, DELIVERY_DAYS.max),
  };
}

export function fmtDay(d: Date, lang: "en" | "es") {
  return d.toLocaleDateString(lang === "es" ? "es-US" : "en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

/** "$8.50/mg" for single-mass sizes like "10mg"; null for blends, mL, etc. */
export function pricePerMg(price: number, concentration: string) {
  const m = /^\s*(\d+(?:\.\d+)?)\s*mg\s*$/i.exec(concentration ?? "");
  if (!m || !(+m[1] > 0)) return null;
  return `$${(price / +m[1]).toFixed(2)}/mg`;
}
