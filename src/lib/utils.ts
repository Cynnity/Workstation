export { cn } from "cn"

/** Category, rank and status colors need adjusting to be readable as text. */
export function inkOf(color: string): string {
  return `color-mix(in srgb, ${color} var(--tint-ink), var(--tint-toward))`;
}
