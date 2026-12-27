import { describe, expect, it } from "vitest";
import { bookingsOn, dailyYen, hotelFor, lastTrainAt, nextStop, placeName, toJapanesePlace, tonightsLastTrain } from "./travel";
import type { TripBooking, TripDay } from "@/types/trip";

const booking = (id: string, extra: Partial<TripBooking>) =>
  ({ id, type: "Hotel", title: id, confirmation: "", date: "", time: "", ...extra }) as TripBooking;

describe("bookings by date", () => {
  const list = [
    booking("tokyo", { date: "2027-04-10", endDate: "2027-04-12" }),
    booking("kyoto", { date: "2027-04-12", endDate: "2027-04-13" }),
    booking("train", { type: "Train", date: "2027-04-12" }),
    booking("undated", {}),
  ];

  it("lists both hotels on a moving day but sleeps in the new one", () => {
    expect(bookingsOn(list, "2027-04-12").map((b) => b.id)).toEqual(["tokyo", "kyoto", "train"]);
    expect(hotelFor(list, "2027-04-11")?.id).toBe("tokyo");
    expect(hotelFor(list, "2027-04-12")?.id).toBe("kyoto");
    expect(hotelFor(list, "2027-04-13")).toBeNull();
    expect(bookingsOn(list, "")).toEqual([]);
  });
});

describe("side trips", () => {
  it("sleeps at the side trip while the base stays booked", () => {
    const list = [
      booking("base", { date: "2028-05-03", endDate: "2028-05-22" }),
      booking("side", { date: "2028-05-13", endDate: "2028-05-14" }),
    ];
    expect(["2028-05-12", "2028-05-13", "2028-05-14", "2028-05-22"].map((d) => hotelFor(list, d)?.id)).toEqual([
      "base", "side", "base", undefined,
    ]);
  });
});

describe("nextStop", () => {
  it("skips visited stops", () => {
    const day = { stops: [{ id: "a", visited: true }, { id: "b", visited: false }] };
    expect(nextStop(day as TripDay)?.id).toBe("b");
    expect(nextStop({ stops: [] } as unknown as TripDay)).toBeNull();
  });
});

describe("dailyYen", () => {
  it("shares what is left between the remaining days", () => {
    const days = ["2027-04-10", "2027-04-11", "2027-04-12"].map((date) => ({ date }) as TripDay);
    const expenses = [
      { date: "2027-04-10", amountJpy: 10_000 },
      { date: "2027-04-11", amountJpy: 3_000 },
    ];
    expect(dailyYen(50_000, expenses, days, "2027-04-11")).toEqual({
      spent: 3_000, allowance: 20_000,
    });
  });
});

describe("placeName", () => {
  it.each([
    ["Tsukiji Outer Market Lunch", "Tsukiji Outer Market"],
    ["Kiyomizu-dera & Gion", "Kiyomizu-dera"],
    ["Dotonbori Neon Walk", "Dotonbori"],
    ["Osaka Castle Park", "Osaka Castle Park"],
    ["Lunch", "Lunch"],
  ])("%s", (title, name) => expect(placeName(title)).toBe(name));
});

describe("toJapanesePlace", () => {
  it("turns the address around", () => {
    expect(
      toJapanesePlace({
        name: "ホテルグレイスリー新宿",
        display_name: "ホテルグレイスリー新宿, 1, 歌舞伎町一丁目, 歌舞伎町, 新宿区, 東京, 160-0021, 日本",
        address: {
          administrative: "歌舞伎町一丁目", quarter: "歌舞伎町", city: "新宿区",
          postcode: "160-0021", country: "日本",
        },
      }),
    ).toEqual({
      name: "ホテルグレイスリー新宿",
      address: "〒160-0021\n東京新宿区歌舞伎町一丁目1",
    });
  });

  it("rejects places without a Japanese name", () => {
    expect(toJapanesePlace({ name: "Bar Goto", display_name: "Bar Goto, 東京" })).toBeNull();
  });
});

describe("last train", () => {
  const day = (date: string, time?: string): TripDay => ({
    id: date, dayNumber: 1, date, city: "", color: "", stops: [],
    ...(time && { lastTrain: { time, from: "Ueno" } }),
  });
  const japan = (local: string) => Date.parse(`${local}:00+09:00`);

  it("after midnight belongs to the night before", () => {
    expect(lastTrainAt(day("2027-04-10", "00:05"))).toBe(japan("2027-04-11T00:05"));
    expect(lastTrainAt(day("2027-04-10", "23:41"))).toBe(japan("2027-04-10T23:41"));
    expect(lastTrainAt(day("", "23:41"))).toBeNull();
    expect(lastTrainAt(day("2027-04-10"))).toBeNull();
  });

  it("counts down in the evening and over midnight", () => {
    const list = [day("2027-04-10", "00:05"), day("2027-04-11", "23:41")];
    expect(tonightsLastTrain(list, japan("2027-04-10T17:00"))).toBeNull();
    expect(tonightsLastTrain(list, japan("2027-04-10T23:05"))?.minutes).toBe(60);
    expect(tonightsLastTrain(list, japan("2027-04-11T00:01"))).toMatchObject({ day: list[0], minutes: 4 });
    expect(tonightsLastTrain(list, japan("2027-04-11T00:10"))?.minutes).toBeLessThan(0);
    expect(tonightsLastTrain(list, japan("2027-04-11T00:40"))).toBeNull();
  });
});
