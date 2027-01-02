import { expect, it } from "vitest";
import { decodeText } from "./textFile";

const bytes = (...list: number[]) => new Uint8Array(list).buffer;

it("reads text files however they were saved", () => {
  expect(decodeText(new TextEncoder().encode("café 東京").buffer)).toBe("café 東京");
  // Older Windows encoding
  expect(decodeText(bytes(0x63, 0x61, 0x66, 0xe9))).toBe("café");
  // "Unicode" in Notepad, both byte orders
  expect(decodeText(bytes(0xff, 0xfe, 0x61, 0x00, 0x09, 0x00))).toBe("a\t");
  expect(decodeText(bytes(0xfe, 0xff, 0x00, 0x61, 0x00, 0x09))).toBe("a\t");
  expect(decodeText(bytes(0xef, 0xbb, 0xbf, 0x61))).toBe("a");
});
