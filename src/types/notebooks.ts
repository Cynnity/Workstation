export type PageKind = "note" | "sketch" | "pdf";

/**
 * One page of a class's notebook. What's on it is a file of its own: a note is
 * `pages/<id>.md`, a sketch is `data/sketch-<id>.json`, and the highlights of a
 * PDF are `data/pdf-notes-<id>.json`.
 */
export interface NotebookPage {
  id: string;
  /** The notebook it's in */
  bookId: string;
  kind: PageKind;
  title: string;
  /** First words of a note, for the list and for search */
  excerpt?: string;
  createdAt: number;
  pdf?: PdfInfo;
  /** Deleted pages keep their file, so they can be put back */
  deletedAt?: number;
}

/** Which PDF a page is about. The PDF itself only is on the devices where it was picked. */
export interface PdfInfo {
  /** SHA-256 of its contents, to tell that it's the same one on another device */
  print: string;
  /** Name of the file */
  name: string;
  pages: number;
}

/** Has the same id as the class in My Hub, and stays when that class is gone. */
export interface Notebook {
  id: string;
  name: string;
}

/** In `data/notebooks.json`. */
export interface NotebooksState {
  version: 1;
  updatedAt: number;
  books: Notebook[];
  pages: NotebookPage[];
}

export type InkColor = "ink" | "red" | "orange" | "green" | "blue";
export type ShapeKind = "line" | "arrow" | "box" | "circle";
export type PartKind =
  | "resistor"
  | "capacitor"
  | "inductor"
  | "battery"
  | "voltage"
  | "current"
  | "ac"
  | "ground"
  | "switch"
  | "diode"
  | "led"
  | "lamp"
  | "npn"
  | "pnp"
  | "opamp"
  | "and"
  | "or"
  | "not";

interface MarkBase {
  id: string;
  color: InkColor;
  /** How thick the line is */
  size: number;
}
export interface PenMark extends MarkBase {
  kind: "pen";
  /** "x,y x,y …" in whole page units. Text, so a sync never mixes two lines into one. */
  points: string;
}
export interface ShapeMark extends MarkBase {
  kind: ShapeKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}
export interface PartMark extends MarkBase {
  kind: "part";
  part: PartKind;
  x: number;
  y: number;
  /** Quarter turns to the right */
  turn: 0 | 1 | 2 | 3;
  /** Such as "R1 10 kΩ" */
  label?: string;
}
export type Mark = PenMark | ShapeMark | PartMark;

/** What was drawn on one sketch, in `data/sketch-<id>.json`. */
export interface SketchState {
  version: 1;
  updatedAt: number;
  marks: Mark[];
}

export type HighlightColor = "yellow" | "green" | "blue" | "pink";

export interface Highlight {
  id: string;
  /** Counted from 1 */
  page: number;
  /** "x,y,w,h …" in ten-thousandths of the page. Missing for a note about a whole page. */
  area?: string;
  /** The words that were highlighted */
  text: string;
  color: HighlightColor;
  note?: string;
  createdAt: number;
}

/** In `data/pdf-notes-<id>.json`. */
export interface PdfNotesState {
  version: 1;
  updatedAt: number;
  highlights: Highlight[];
}
