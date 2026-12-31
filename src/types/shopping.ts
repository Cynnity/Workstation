export interface ShoppingItem {
  id: string;
  name: string;
  /** For one of them. Missing when the price isn't known yet. */
  priceJpy?: number;
  /** Where to buy it, or "" */
  store: string;
  quantity: number;
  notes?: string;
  /** Saved as its own file (see lib/shopping) */
  photo?: string;
  createdAt: number;
}

/**
 * Whether something is bought isn't kept here: it is when its expense is in the
 * trip. That way the list and the budget can't disagree after a sync.
 */
export interface ShoppingState {
  version: 1;
  updatedAt: number;
  items: ShoppingItem[];
}
