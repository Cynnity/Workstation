import { describe, expect, it } from "vitest";
import { FALLBACK_RATES_USD } from "./currency";
import { COUNTRIES, framePoints, isAtPlace, placeOf, roundMoney, tripMoney, tripSymbol, zonedTime } from "./tripPlace";

describe("where a trip goes", () => {
  it("is Japan when nothing is saved, as in trips from before there were others", () => {
    expect(placeOf({})).toEqual({ country: "JP", name: "Japan", currency: "JPY", timeZone: "Asia/Tokyo", japan: true });
  });
  it("fills in what a country uses, and keeps what was chosen", () => {
    expect(placeOf({ country: "FR" })).toMatchObject({ name: "France", currency: "EUR", timeZone: "Europe/Paris", japan: false });
    expect(placeOf({ country: "US", currency: "USD", timeZone: "America/Denver" }).timeZone).toBe("America/Denver");
    expect(placeOf({ country: "ZZ", currency: "EUR", timeZone: "Europe/Rome" })).toMatchObject({ name: "ZZ", currency: "EUR" });
  });
  it("only lists time zones and currencies a browser knows", () => {
    for (const c of COUNTRIES) {
      for (const timeZone of c.timeZones) expect(() => new Intl.DateTimeFormat("en", { timeZone })).not.toThrow();
      expect(() => tripMoney(1, c.currency)).not.toThrow();
      // Without one a new trip made offline would count its money as dollars
      expect(FALLBACK_RATES_USD[c.currency], c.currency).toBeGreaterThan(0);
    }
    expect(new Set(COUNTRIES.map((c) => c.code)).size).toBe(COUNTRIES.length);
  });
  it("doesn't count a stop that has no position", () => {
    const paris = placeOf({ country: "FR" });
    expect(isAtPlace(paris, { lat: 48.8, lng: 2.3 })).toBe(true);
    expect(isAtPlace(paris, { lat: 0, lng: 0 })).toBe(false);
    expect(isAtPlace(placeOf({}), { lat: 47.4, lng: -122.3 })).toBe(false);
  });
});

describe("money", () => {
  it("writes yen as before, and cents only when there are any", () => {
    expect(tripMoney(1234.4, "JPY")).toBe("¥1,234");
    expect(tripMoney(12, "EUR")).toBe("€12");
    expect(tripMoney(1012.5, "EUR")).toBe("€1,012.50");
    expect(tripMoney(5, "USD")).toBe("$5");
    expect(tripMoney(5, "CAD")).toBe("CA$5");
    expect(tripMoney(300, "THB")).toBe("฿300");
    expect([tripSymbol("JPY"), tripSymbol("GBP"), tripSymbol("CAD")]).toEqual(["¥", "£", "CA$"]);
  });
  it("rounds to what the currency has", () => {
    expect(roundMoney(12.345, "EUR")).toBe(12.35);
    expect(roundMoney(12.5, "JPY")).toBe(13);
    expect(roundMoney(12.5, "KRW")).toBe(13);
  });
});

describe("a time at the place itself", () => {
  const at = (date: string, time: string, zone: string) => new Date(zonedTime(date, time, zone)).toISOString();
  it("knows summer time", () => {
    expect(at("2027-01-15", "09:30", "Asia/Tokyo")).toBe("2027-01-15T00:30:00.000Z");
    expect(at("2027-01-15", "09:30", "Europe/Paris")).toBe("2027-01-15T08:30:00.000Z");
    expect(at("2027-07-15", "09:30", "Europe/Paris")).toBe("2027-07-15T07:30:00.000Z");
    // The night the clocks change, and right after
    expect(at("2027-03-28", "01:30", "Europe/Paris")).toBe("2027-03-28T00:30:00.000Z");
    expect(at("2027-03-28", "03:30", "Europe/Paris")).toBe("2027-03-28T01:30:00.000Z");
  });
  it("is not a number for something that isn't a date", () => {
    expect(zonedTime("", "09:30", "Asia/Tokyo")).toBeNaN();
  });
});

describe("what the map shows first", () => {
  const paris = [{ lat: 48.86, lng: 2.34 }, { lat: 48.85, lng: 2.29 }, { lat: 45.76, lng: 4.84 }];
  const home = { lat: 28.43, lng: -81.31 };
  it("leaves the airport back home and stops without a position out", () => {
    expect(framePoints(placeOf({ country: "FR" }), [home, ...paris, { lat: 0, lng: 0 }])).toEqual(paris);
    expect(framePoints(placeOf({}), [home, { lat: 35.7, lng: 139.7 }])).toEqual([{ lat: 35.7, lng: 139.7 }]);
  });
  it("still shows home when there's nothing else", () => {
    expect(framePoints(placeOf({}), [home])).toEqual([home]);
  });
});
