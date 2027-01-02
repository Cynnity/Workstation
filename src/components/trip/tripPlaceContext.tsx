import { createContext, useContext, useMemo, type ReactNode } from "react";
import { currencyWord, placeOf, rateOf, roundMoney, tripMoney, tripSymbol, type TripPlace } from "@/lib/tripPlace";
import type { TripState } from "@/types/trip";

interface TripTools {
  place: TripPlace;
  /** Of the trip's currency for 1 USD */
  rate: number;
  symbol: string;
  /** "yen", for use in a label */
  word: string;
  /** False for yen, which has no cents */
  cents: boolean;
  /** "¥1,200" */
  money: (amount: number) => string;
  round: (amount: number) => number;
  /** "$7.92", or nothing when the trip is in dollars anyway */
  inUsd: (amount: number, cents?: boolean) => string | null;
}

const TripPlaceContext = createContext<TripTools | null>(null);

/** Where the shown trip goes, and how to write its money. */
export function useTripPlace(): TripTools {
  const tools = useContext(TripPlaceContext);
  if (!tools) throw new Error("useTripPlace needs a TripPlaceProvider");
  return tools;
}

export function TripPlaceProvider({ state, children }: { state: TripState; children: ReactNode }) {
  const { country, currency, timeZone } = state;
  const rate = rateOf(state);
  const tools = useMemo((): TripTools => {
    const place = placeOf({ country, currency, timeZone });
    return {
      place,
      rate,
      symbol: tripSymbol(place.currency),
      word: currencyWord(place.currency),
      cents: roundMoney(0.5, place.currency) === 0.5,
      money: (amount) => tripMoney(amount, place.currency),
      round: (amount) => roundMoney(amount, place.currency),
      inUsd: (amount, cents = true) =>
        place.currency === "USD"
          ? null
          : `$${(amount / rate).toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })}`,
    };
  }, [country, currency, timeZone, rate]);
  return <TripPlaceContext.Provider value={tools}>{children}</TripPlaceContext.Provider>;
}
