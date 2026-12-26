import { describe, expect, it } from "vitest";
import {
  buildImport,
  guessColumns,
  guessDateOrder,
  guessSpendingSign,
  parseAmount,
  parseCsv,
  parseDate,
  toTable,
} from "./csvImport";
import type { ExpenseEntry } from "@/types/budget";

const categories = [
  { id: "groceries", name: "Groceries", limit: 1, color: "#fff" },
  { id: "dining", name: "Dining", limit: 1, color: "#fff" },
  { id: "transport", name: "Transport", limit: 1, color: "#fff" },
];

function run(csv: string, expenses: ExpenseEntry[] = []) {
  const table = toTable(parseCsv(csv));
  const columns = guessColumns(table);
  const { order } = guessDateOrder(table.rows.map((r) => r[columns.date]));
  const sign = guessSpendingSign(table, columns);
  return buildImport(table, columns, order, sign, categories, expenses);
}

const logged = (patch: Partial<ExpenseEntry>): ExpenseEntry => ({
  id: "e",
  monthKey: "2026-06",
  date: "2026-06-01",
  amount: 1,
  merchant: "",
  categoryId: "dining",
  createdAt: 0,
  ...patch,
});

describe("parsing", () => {
  it("handles quotes, line breaks in cells and other delimiters", () => {
    expect(parseCsv('\uFEFFa,"b ""x"", c"\r\n1,"two\nlines"\n')).toEqual([
      ["a", 'b "x", c'],
      ["1", "two\nlines"],
    ]);
    expect(parseCsv("a;b;c\n1,5;2;3")).toEqual([["a", "b", "c"], ["1,5", "2", "3"]]);
  });

  it.each([
    ["$1,234.56", 1234.56],
    ["1.234,56 €", 1234.56],
    ["(12.00)", -12],
    ["−7.5", -7.5],
    ["12.00-", -12],
    ["1,234", 1234],
    ["12,50", 12.5],
    ["", null],
    ["n/a", null],
  ])("reads amount %s", (raw, value) => {
    expect(parseAmount(raw)).toBe(value);
  });

  it("reads dates in each order and rejects impossible ones", () => {
    expect(parseDate("06/07/2026", "mdy")).toBe("2026-06-07");
    expect(parseDate("06/07/26", "dmy")).toBe("2026-07-06");
    expect(parseDate("2026-06-07T10:00:00", "mdy")).toBe("2026-06-07");
    expect(parseDate("20260607", "mdy")).toBe("2026-06-07");
    expect(parseDate("7 Jun 2026", "mdy")).toBe("2026-06-07");
    expect(parseDate("Jun 7, 2026", "mdy")).toBe("2026-06-07");
    expect(parseDate("02/30/2026", "mdy")).toBeNull();
  });

  it("only claims to know the date order when a day is above 12", () => {
    expect(guessDateOrder(["01/02/2026"])).toEqual({ order: "mdy", certain: false });
    expect(guessDateOrder(["01/02/2026", "25/02/2026"])).toEqual({ order: "dmy", certain: true });
  });
});

describe("buildImport", () => {
  it("reads a checking account where spending is negative", () => {
    const result = run(
      `Details,Posting Date,Description,Amount,Type,Balance
DEBIT,06/14/2026,TRADER JOE'S #123,-45.10,DEBIT_CARD,900.00
CREDIT,06/15/2026,PAYROLL,2000.00,ACH,2900.00
DEBIT,06/16/2026,UBER EATS,-20.00,DEBIT_CARD,2880.00`,
    );
    expect(result).toEqual({
      rows: [
        { date: "2026-06-14", merchant: "TRADER JOE'S #123", amount: 45.1, categoryId: "groceries", duplicate: false },
        { date: "2026-06-16", merchant: "UBER EATS", amount: 20, categoryId: "dining", duplicate: false },
      ],
      moneyIn: 1,
      unreadable: 0,
    });
  });

  it("reads a card where spending is positive, below account details", () => {
    const result = run(
      `Account,1234
Date,Description,Amount
2026-06-01,Blue Bottle,4.50
2026-06-02,Blue Bottle,4.50
2026-06-03,Payment thank you,-100.00
Total,,`,
    );
    expect(result.rows.map((r) => r.amount)).toEqual([4.5, 4.5]);
    expect(result.moneyIn).toBe(1);
    expect(result.unreadable).toBe(1);
  });

  it("uses a separate debit column", () => {
    const result = run(
      `Transaction Date,Posted Date,Card No.,Description,Category,Debit,Credit
2026-06-01,2026-06-02,1111,CORNER STORE,Misc,12.00,
2026-06-03,2026-06-04,1111,REFUND,Misc,,5.00`,
    );
    expect(result.rows).toMatchObject([{ merchant: "CORNER STORE", amount: 12, categoryId: "other" }]);
    expect(result.moneyIn).toBe(1);
  });

  it("flags as many duplicates as are already logged", () => {
    const csv = `Date,Description,Amount
2026-06-01,CAFE X,-4.50
2026-06-01,CAFE X,-4.50`;
    const result = run(csv, [logged({ amount: 4.5, merchant: "coffee" })]);
    expect(result.rows.map((r) => r.duplicate)).toEqual([true, false]);
  });

  it("learns the category from the latest expense at the same merchant", () => {
    const csv = "Date,Description,Amount\n2026-06-09,SQ *JOES SHOP #99 NYC,-4.50";
    const result = run(csv, [
      logged({ merchant: "Joes Shop", categoryId: "transport" }),
      logged({ merchant: "Joes Shop", categoryId: "dining" }),
    ]);
    expect(result.rows[0].categoryId).toBe("transport");
  });
});
