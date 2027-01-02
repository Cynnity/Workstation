export interface TripEntry {
  id: string;
  /** Under `data/`. Each trip is a file of its own. */
  file: string;
  /** As it was last seen, for when the trip itself isn't loaded */
  name: string;
  start?: string;
  end?: string;
  color: string;
  addedAt: number;
  /** Hidden, and can be put back */
  deletedAt?: number;
}

/** Only the list. It can be made again from the trip files. */
export interface TripsState {
  version: 1;
  updatedAt: number;
  trips: TripEntry[];
}
