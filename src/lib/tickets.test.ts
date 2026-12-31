import { describe, expect, it } from "vitest";
import type { TripBooking } from "@/types/trip";
import { mergeBookings } from "./tripEdits";
import { fitWithin } from "./pictures";
import { hasTicket, ticketLink } from "./tickets";

const booking = (patch: Partial<TripBooking>): TripBooking => ({
  id: "a", type: "Event", title: "Museum", confirmation: "", date: "2030-05-01", time: "10:00", ...patch,
});

describe("tickets", () => {
  it("shrinks big pictures and leaves small ones alone", () => {
    expect(fitWithin(1290, 2796, 1600)).toEqual({ width: 738, height: 1600 });
    expect(fitWithin(600, 800, 1600)).toEqual({ width: 600, height: 800 });
  });

  it("only opens web pages", () => {
    expect(ticketLink("tickets.example.com/abc?x=1")).toBe("https://tickets.example.com/abc?x=1");
    expect(ticketLink(" https://example.com/ ")).toBe("https://example.com/");
    for (const bad of ["", undefined, "javascript:alert(1)", "data:text/html,x", "hello"]) {
      expect(ticketLink(bad)).toBeUndefined();
    }
  });

  it("knows which bookings have one", () => {
    expect(hasTicket(booking({}))).toBe(false);
    expect(hasTicket(booking({ tickets: [] }))).toBe(false);
    expect(hasTicket(booking({ tickets: ["t1"] }))).toBe(true);
    expect(hasTicket(booking({ url: "example.com/t" }))).toBe(true);
  });

  it("stay on the booking when the trip is imported again", () => {
    const [merged] = mergeBookings(
      [booking({ tickets: ["t1"], url: "https://example.com/t" })],
      [booking({ id: "b", notes: "New note" })],
    );
    expect(merged).toMatchObject({ id: "a", tickets: ["t1"], url: "https://example.com/t", notes: "New note" });
  });
});
