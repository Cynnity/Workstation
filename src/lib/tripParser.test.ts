import { test, expect } from "vitest";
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
