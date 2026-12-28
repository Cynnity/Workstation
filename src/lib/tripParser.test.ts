import { describe, expect, it, test } from "vitest";
import { parseTripTxt, GEMINI_PROMPT_TEMPLATE, createStarterJapanTrip } from "@/lib/tripParser";
import { buildTripIcs, canExportTripIcs } from "@/lib/tripIcs";
import { convertWeight } from "@/lib/ranks";
import { formatCurrency, getPredictedIncome, createStarterBudgetState } from "@/lib/budget";
import { writeLatest } from "@/lib/writeQueue";

test("gemini template round trip", () => {
  const r = parseTripTxt(GEMINI_PROMPT_TEMPLATE.split("Rules:")[0]);
  const d = r.days[0];
  expect(d.date).toBe("2027-04-10");
  expect(d.stops.map((s) => [s.time, s.category, s.costJpy])).toEqual([
    ["09:00","Sightseeing",0],["12:00","Food",1600],["14:30","Shopping",5000],["19:00","Hotel",0]]);
});
test("markdown itinerary", () => {
  const r = parseTripTxt(`# My Trip
### **Day 1: Tokyo**
- **7:30 PM**: Kabuki Theatre show (¥4,000) - Ginza
- 10:00 AM Ramen at Ichiran (1,500 yen) - Shibuya
---
## Day 2 - Kyoto (April 11)
| Time | Title | Category | Cost |
|---|---|---|---|
| 9:00 PM | Barber | Activity | ¥1600 |
8:00 | Tsukiji Market | Sightseeing | ~1200`);
  console.log(JSON.stringify(r.days, null, 1));
  const kyoto = r.days.find((d) => d.city.startsWith("Kyoto"))!;
  const tokyo = r.days.find((d) => d.city === "Tokyo" && d.stops.length > 1)!;
  expect(tokyo.stops.map((s) => [s.time, s.category, s.costJpy])).toEqual([["19:30","Sightseeing",4000],["10:00","Food",1500]]);
  expect(kyoto.stops.map((s) => [s.time, s.title, s.category, s.costJpy])).toEqual([["21:00","Barber","Activity",1600],["08:00","Tsukiji Market","Sightseeing",1200]]);
  expect(r.days.length).toBe(2);
});
test("ics", () => {
  const t = createStarterJapanTrip();
  t.days[1].date = ""; t.days[1].stops[0].time = "23:30";
  const ics = buildTripIcs(t);
  expect(ics).toContain("DTSTART;TZID=Asia/Tokyo:20270411T233000");
  expect(ics).toContain("DTEND;TZID=Asia/Tokyo:20270412T003000");
  for (const l of ics.split("\r\n")) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  expect(canExportTripIcs({ ...t, days: t.days.map((d) => ({ ...d, date: "" })) })).toBe(false);
});
test("weights round trip", () => {
  for (let lb = 2.5; lb <= 600; lb += 2.5) expect(convertWeight(convertWeight(lb,"lb","kg"),"kg","lb")).toBe(lb);
});
test("budget", () => {
  expect(formatCurrency(-0.2)).toBe("$0");
  const s = { ...createStarterBudgetState(), monthlyIncomeByMonth: { "2026-10": 5000 } };
  expect(getPredictedIncome(s, "2026-12")).toBe(5000);
  expect(getPredictedIncome(s, "2026-09")).toBe(3800);
});
test("writeLatest coalesces, keeps order, survives failure", async () => {
  const log: number[] = [];
  const w = (n: number) => writeLatest("f", async () => { await new Promise((r) => setTimeout(r, 5)); if (n === 1) throw new Error("x"); log.push(n); });
  await Promise.all([w(1), w(2), w(3)]);
  expect(log).toEqual([3]);
  await expect(writeLatest("f", async () => { throw new Error("y"); })).rejects.toThrow("y");
});

describe("importing a full plan", () => {
  it("reads bookings, packing and Japanese names", () => {
    const trip = parseTripTxt(`\uFEFFTRIP: Japan
DAY 1 | 2027-04-10 | Tokyo
15:00 | Hotel Gracery | Hotel | 0 | 35.6949,139.7020 | Drop bags | ホテルグレイスリー新宿 | 東京都新宿区歌舞伎町1-19-1
18:00 | Tiny bar | Food | 2000 | | No address yet
20:00 | Oops | Activity | 0 | 48.8584,2.2945 | |
BOOKING | Hotel | Hotel Gracery | X7Q2 | 2027-04-10 | 15:00 | 2027-04-13 | Breakfast included
BOOKING | Ferry | Miyajima boat | | | |
PACK | Documents | Passport`);
    expect(trip.totalStops).toBe(3);
    expect(trip.days[0].stops[0]).toMatchObject({
      nameJa: "ホテルグレイスリー新宿",
      addressJa: "東京都新宿区歌舞伎町1-19-1",
    });
    expect(trip.bookings).toMatchObject([
      { type: "Hotel", confirmation: "X7Q2", date: "2027-04-10", time: "15:00", endDate: "2027-04-13" },
      { type: "Other", title: "Miyajima boat", confirmation: "", date: "" },
    ]);
    expect(trip.packing).toMatchObject([{ group: "Documents", text: "Passport", packed: false }]);
    expect(trip.warnings).toEqual([
      "Map position outside Japan: Oops.",
      "Map position is a guess for Tiny bar.",
    ]);
  });

  it("keeps free days and reads to-dos and notes", () => {
    const trip = parseTripTxt(`DAY 1 | 2028-05-04 | Tokyo
DAY 2 | 2028-05-05 | Tokyo
10:30 | Museum | Activity | 0 | 35.65,139.79 |
 | To Kyoto | Transit | 0 | 34.98,135.75 | Seat E
TASK | 2028-04-20 | | Call the airline | Ask about seats
TASK | 2028-05-01 | 6:40 AM | Check in
NOTE | Rules | No taxis
NOTE | Ideas | Haircut
NOTE | Rules | One plan a day`);
    expect(trip.days.map((d) => [d.date, d.stops.length])).toEqual([["2028-05-04", 0], ["2028-05-05", 2]]);
    expect(trip.days[1].stops[1]).toMatchObject({ time: "", title: "To Kyoto", category: "Transit", lat: 34.98, notes: "Seat E" });
    expect(trip.tasks).toEqual([
      { id: "trip-Call-the-airline", title: "Call the airline", date: "2028-04-20", details: "Ask about seats" },
      { id: "trip-Check-in", title: "Check in", date: "2028-05-01", time: "06:40", details: "" },
    ]);
    expect(trip.notes).toBe("Rules\n- No taxis\n- One plan a day\n\nIdeas\n- Haircut");
  });

  it("understands headings the way Gemini writes them", () => {
    const { days } = parseTripTxt(`Here is your trip!
### **Day 1: Friday, April 9, 2027 - Arrival in Tokyo**
* 3:00 PM - Check in
## Day 2 (April 10, 2027): Asakusa
* 9:00 AM - Senso-ji Temple
**Day 3 – Kyoto**
* 10:00 AM - Nishiki Market`);
    expect(days.map((d) => [d.date, d.city])).toEqual([
      ["2027-04-09", "Arrival in Tokyo"],
      ["2027-04-10", "Asakusa"],
      ["", "Kyoto"],
    ]);
    expect(days.map((d) => d.stops.length)).toEqual([1, 1, 1]);
  });
});

describe("last trains and tickets", () => {
  it("reads them from the file", () => {
    const { days, bookings, totalStops } = parseTripTxt(`DAY 1 | 2027-04-10 | Tokyo
09:00 | Senso-ji | Sightseeing | 0 | 35.7148,139.7967 | Early
LAST_TRAIN | 00:05 | Ueno | Platform 1
DAY 2 | 2027-04-11 | Tokyo
LAST_TRAIN | soon | Ueno
BOOKING | Bus | Nagoya to Takayama | | 2027-04-12 | 08:40 | | Back row | | | Seat 4A | not booked
BOOKING | Event | Concert | AB1 | 2027-04-13 | 17:00 | | | | | | booked`);
    expect(totalStops).toBe(1);
    expect(days[0].lastTrain).toEqual({ time: "00:05", from: "Ueno", notes: "Platform 1" });
    expect(days[1].lastTrain).toBeUndefined();
    expect(bookings[0]).toMatchObject({ type: "Bus", seat: "Seat 4A", pending: true, notes: "Back row" });
    expect(bookings[1].type).toBe("Event");
    expect(bookings[1].pending).toBeUndefined();
  });
});

describe("money already spent", () => {
  it("reads dollars and yen from the file", () => {
    const { expenses, totalStops, warnings } = parseTripTxt(`DAY 1 | 2027-04-10 | Tokyo
EXPENSE | 2026-11-09 | Museum ticket | Activity | $1,033.04
EXPENSE | 2026-12-01 | Train to Nagoya | Transit | 11,300
EXPENSE | | Room | Hotel | ¥9000
EXPENSE | 2026-12-02 | Lunch | Food | later`);
    expect(expenses).toEqual([
      { date: "2026-11-09", title: "Museum ticket", category: "Activity", amountUsd: 1033.04 },
      { date: "2026-12-01", title: "Train to Nagoya", category: "Transit", amountJpy: 11300 },
      { date: "", title: "Room", category: "Hotel", amountJpy: 9000 },
    ]);
    expect(totalStops).toBe(0);
    expect(warnings).toContain("No amount found for Lunch.");
  });
});

describe("budget for each part of the trip", () => {
  it("reads the amounts and emergency spending", () => {
    const { categoryBudgets, budgetUsd, expenses, totalStops, warnings } = parseTripTxt(`BUDGET_USD: 3500
BUDGET | Food | $1,200
BUDGET | hotels | 900
BUDGET | Activities | 300.50
BUDGET | Emergency | 0
BUDGET | Pets | 40
BUDGET | Shopping | lots
DAY 1 | 2027-04-10 | Tokyo
EXPENSE | 2027-04-10 | Doctor | Emergency | 8000`);
    expect(budgetUsd).toBe(3500);
    expect(categoryBudgets).toEqual({ Food: 1200, Hotel: 900, Fun: 300.5, Emergency: 0 });
    expect(expenses[0].category).toBe("Emergency");
    expect(totalStops).toBe(0);
    expect(warnings).toContain("Budget line not understood: Pets, Shopping.");
  });
});
