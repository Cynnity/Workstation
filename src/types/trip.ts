export type TripCategory =
  | "Sightseeing"
  | "Food"
  | "Transit"
  | "Hotel"
  | "Shopping"
  | "Activity";

export interface TripStop {
  id: string;
  /** e.g. "09:30" or "" */
  time: string;
  title: string;
  category: TripCategory;
  /** Estimated cost, in the trip's own currency. See TripState. */
  costJpy: number;
  lat: number;
  lng: number;
  notes?: string;
  visited: boolean;
  /** As written in Japanese, to show to drivers and passers-by */
  nameJa?: string;
  addressJa?: string;
}

/** The last way back to the hotel, checked for that date */
export interface LastTrain {
  /** Japan time. Before 05:00 means after midnight, still the same night out. */
  time: string;
  from: string;
  notes?: string;
}

export interface TripDay {
  id: string;
  dayNumber: number;
  /** Optional YYYY-MM-DD */
  date: string;
  city: string;
  color: string;
  stops: TripStop[];
  lastTrain?: LastTrain;
}

/** Emergency money can be spent, but isn't something to plan a stop for */
export type TripExpenseCategory = TripCategory | "Emergency";

/** What the budget is divided into. "Fun" is sightseeing and activities. */
export type TripBudgetGroup = "Hotel" | "Transit" | "Food" | "Fun" | "Shopping" | "Emergency";

export interface TripExpense {
  id: string;
  /** YYYY-MM-DD, or "" if not known */
  date: string;
  title: string;
  category: TripExpenseCategory;
  amountJpy: number;
  /** Set when it was paid in dollars. Then this counts, not the yen. */
  amountUsd?: number;
  dayId?: string;
  createdAt: number;
}

export type TripBookingType = "Flight" | "Hotel" | "Train" | "Bus" | "Event" | "Other";

export const TRIP_BOOKING_TYPES: TripBookingType[] = [
  "Flight",
  "Hotel",
  "Train",
  "Bus",
  "Event",
  "Other",
];

export interface TripBooking {
  id: string;
  type: TripBookingType;
  title: string;
  /** Confirmation or reservation code */
  confirmation: string;
  /** YYYY-MM-DD, or "" if not known yet */
  date: string;
  /** Local time as printed on the booking, or "" */
  time: string;
  /** Check-out or arrival date */
  endDate?: string;
  /** As printed, e.g. "Car 5, seat 12E" */
  seat?: string;
  /** Planned, but not bought yet */
  pending?: boolean;
  /** Screenshots, each saved as its own file (see lib/tickets) */
  tickets?: string[];
  /** The ticket's own web page */
  url?: string;
  notes?: string;
  nameJa?: string;
  addressJa?: string;
}

export interface TripPackingItem {
  id: string;
  text: string;
  group: string;
  packed: boolean;
}

/**
 * One trip, in a file of its own. `costJpy`, `amountJpy` and `jpyPerUsd` got
 * their names when Japan was the only trip. They mean the trip's own currency,
 * and keep their names so trips that were saved before stay as they are.
 */
export interface TripState {
  version: 1;
  tripName: string;
  /** Total trip budget in USD */
  totalBudgetUsd: number;
  /** USD set aside for each part of the trip, including what is already paid */
  categoryBudgets?: Partial<Record<TripBudgetGroup, number>>;
  /** Two letters, such as "FR". Missing means Japan, with yen and Tokyo time (see lib/tripPlace). */
  country?: string;
  currency?: string;
  timeZone?: string;
  /** What 1 USD is worth in the trip's currency (synced from currency cache or offline default) */
  jpyPerUsd: number;
  days: TripDay[];
  expenses: TripExpense[];
  /** Missing in files saved before bookings existed */
  bookings?: TripBooking[];
  packing?: TripPackingItem[];
  /** Rules and ideas as plain text: headings, with "- " lines below them */
  notes?: string;
  updatedAt: number;
}

export const TRIP_CATEGORY_COLORS: Record<TripExpenseCategory, string> = {
  Sightseeing: "#e07a8f",
  Food: "#d99b43",
  Transit: "#5fa8c9",
  Hotel: "#a98fd1",
  Shopping: "#62b587",
  Activity: "#d4735a",
  Emergency: "#c2565f",
};

export const TRIP_DAY_COLORS = [
  "#e07a8f",
  "#5fa8c9",
  "#d99b43",
  "#62b587",
  "#a98fd1",
  "#d4735a",
];

export const ALL_TRIP_CATEGORIES: TripCategory[] = [
  "Sightseeing",
  "Food",
  "Transit",
  "Hotel",
  "Shopping",
  "Activity",
];

export const ALL_EXPENSE_CATEGORIES: TripExpenseCategory[] = [...ALL_TRIP_CATEGORIES, "Emergency"];

/** What to look for on a map. The Japanese name finds the place more reliably. */
export const mapQuery = (stop: Pick<TripStop, "title" | "nameJa">, city: string) =>
  stop.nameJa || `${stop.title} ${city.split("·")[0].trim()}`;

export function googleMapsUrl(stop: Pick<TripStop, "title" | "nameJa">, city: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery(stop, city))}`;
}

export const isInJapan = ({ lat, lng }: { lat: number; lng: number }) =>
  lat > 20 && lat < 46 && lng > 122 && lng < 154;
