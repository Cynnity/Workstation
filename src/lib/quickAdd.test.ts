import { describe, expect, it } from "vitest";
import { parseQuickAdd } from "./quickAdd";

// A Wednesday
const NOW = new Date(2026, 11, 30, 14, 20);
const first = (text: string) => parseQuickAdd(text, NOW).entries[0];

describe("parseQuickAdd tasks", () => {
  it.each([
    ["gym tomorrow 6pm", { title: "Gym", date: "2026-12-31", time: "18:00" }],
    ["call mom at 7", { title: "Call mom", date: "2026-12-30", time: "19:00" }],
    ["dentist fri 9:30am", { title: "Dentist", date: "2027-01-01", time: "09:30" }],
    ["essay due monday", { title: "Essay", date: "2027-01-04" }],
    ["standup next friday 10:15", { title: "Standup", date: "2027-01-08", time: "10:15" }],
    ["flight on Apr 9 at 11:45 am", { title: "Flight", date: "2027-04-09", time: "11:45" }],
    ["book hotel 1/15", { title: "Book hotel", date: "2027-01-15" }],
    ["water plants in 3 days", { title: "Water plants", date: "2027-01-02" }],
    ["check oven in 20 minutes", { title: "Check oven", date: "2026-12-30", time: "14:40" }],
    ["movie tonight", { title: "Movie", date: "2026-12-30", time: "20:00" }],
    ["run saturday morning", { title: "Run", date: "2027-01-02", time: "09:00" }],
    ["morning run tomorrow", { title: "Morning run", date: "2026-12-31" }],
    ["lunch with Sam at noon", { title: "Lunch with Sam", date: "2026-12-30", time: "12:00" }],
  ])("%s", (text, expected) => {
    const entry = first(text);
    expect(entry).toEqual({ kind: "task", ...expected });
  });

  it("repeats", () => {
    expect(first("take vitamins every day at 8am")).toMatchObject({
      title: "Take vitamins", repeat: "daily", time: "08:00",
    });
    expect(first("trash every tuesday")).toMatchObject({
      title: "Trash", repeat: "weekly", date: "2027-01-05",
    });
    expect(first("read every night")).toMatchObject({
      title: "Read", repeat: "daily", time: "20:00",
    });
    expect(first("Weekly review friday")).toEqual({
      kind: "task", title: "Weekly review", date: "2027-01-01",
    });
  });

  it("reminds at a set time, or a sensible one when none is given", () => {
    expect(first("remind me to pack Friday")).toEqual({
      kind: "task", title: "Pack", date: "2027-01-01", time: "09:00", remindBefore: 0,
    });
    expect(first("remind me to call Dad")).toMatchObject({
      title: "Call Dad", date: "2026-12-30", time: "15:00", remindBefore: 0,
    });
    expect(first("exam tomorrow 2pm remind me 30 min before")).toEqual({
      kind: "task", title: "Exam", date: "2026-12-31", time: "14:00", remindBefore: 30,
    });
  });

  it("rolls a late reminder over midnight", () => {
    const late = new Date(2026, 11, 30, 23, 30);
    expect(parseQuickAdd("remind me to sleep", late).entries[0]).toMatchObject({
      date: "2026-12-31", time: "00:00",
    });
  });

  it("leaves ordinary words and numbers alone", () => {
    expect(first("read chapter 7")).toMatchObject({ title: "Read chapter 7" });
    expect(first("buy sun cream")).toMatchObject({ title: "Buy sun cream" });
    expect(first("the cat sat down")).toMatchObject({ title: "The cat sat down" });
    expect(first("may need new shoes")).toMatchObject({ title: "May need new shoes" });
    expect(parseQuickAdd("budget", NOW).confident).toBe(false);
  });
});

describe("parseQuickAdd money", () => {
  it.each([
    ["$14 ramen", "Ramen", 14, "USD"],
    ["ramen $14.50", "Ramen", 14.5, "USD"],
    ["spent 32 on groceries", "Groceries", 32, "USD"],
    ["coffee 5 bucks", "Coffee", 5, "USD"],
    ["¥1,200 ramen", "Ramen", 1200, "JPY"],
    ["taxi 3000 yen", "Taxi", 3000, "JPY"],
    ["$1,150.25 laptop", "Laptop", 1150.25, "USD"],
  ])("%s", (text, merchant, amount, currency) => {
    expect(first(text)).toEqual({
      kind: "expense", merchant, amount, currency, date: "2026-12-30",
    });
  });

  it("dates past spending", () => {
    expect(first("$20 pizza yesterday")).toMatchObject({
      kind: "expense", merchant: "Pizza", date: "2026-12-29",
    });
    expect(first("$20 pizza last friday")).toMatchObject({ date: "2026-12-25" });
  });

  it("treats planned payments as tasks first", () => {
    const { entries } = parseQuickAdd("pay Sam $50 friday", NOW);
    expect(entries[0]).toMatchObject({
      kind: "task", title: "Pay Sam $50", date: "2027-01-01",
    });
    expect(entries[1]).toMatchObject({ kind: "expense", amount: 50 });
  });
});

describe("parseQuickAdd notes", () => {
  it("saves a note as written", () => {
    expect(first("note: tomorrow is a long day")).toEqual({
      kind: "note", text: "Tomorrow is a long day",
    });
  });
});

describe("money on a trip that isn't in Japan", () => {
  const abroad = (text: string, currency: string) => parseQuickAdd(text, NOW, currency).entries[0];
  it("reads the trip's own currency, with cents", () => {
    expect(abroad("€12.50 museum", "EUR")).toMatchObject({ kind: "expense", merchant: "Museum", amount: 12.5, currency: "EUR" });
    expect(abroad("spent 30 euros on lunch", "EUR")).toMatchObject({ merchant: "Lunch", amount: 30, currency: "EUR" });
    expect(abroad("9000 won fried chicken", "KRW")).toMatchObject({ merchant: "Fried chicken", amount: 9000, currency: "KRW" });
    expect(abroad("thb 120 pad thai", "THB")).toMatchObject({ merchant: "Pad thai", amount: 120, currency: "THB" });
  });
  it("keeps dollars in the budget, and yen out of another trip", () => {
    expect(abroad("$20 pizza", "EUR")).toMatchObject({ currency: "USD" });
    expect(abroad("¥800 ramen", "EUR").kind).toBe("task");
  });
});
