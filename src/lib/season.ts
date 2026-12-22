/** Holiday decorations (snow, festive bar) show until this moment, then switch off by themselves: end of Jan 7, 2027, US Eastern. */
export const HOLIDAY_UNTIL = Date.parse("2027-01-08T05:00:00Z");

export const isHolidaySeason = (now = Date.now()) => now < HOLIDAY_UNTIL;
