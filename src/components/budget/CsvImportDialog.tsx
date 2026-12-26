import { useMemo, useState } from "react";
import { FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency } from "@/lib/budget";
import {
  OTHER_CATEGORY,
  buildImport,
  guessColumns,
  guessDateOrder,
  guessSpendingSign,
  parseCsv,
  toTable,
  type CsvColumns,
  type CsvTable,
  type DateOrder,
  type ImportRow,
  type SpendingSign,
} from "@/lib/csvImport";
import type { BudgetCategory, ExpenseEntry } from "@/types/budget";

const FIELD =
  "w-full min-w-0 rounded-lg border border-white/[0.09] bg-canvas px-2 py-1.5 text-[12px] text-[#ececea] outline-none focus:border-white/[0.25]";
const LABEL = "mb-1 block text-[11px] font-medium text-[#a1a19e]";
const MAX_FILE_BYTES = 5 * 1024 * 1024;

type NewExpense = Pick<
  ExpenseEntry,
  "amount" | "merchant" | "categoryId" | "date"
>;

interface CsvImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: BudgetCategory[];
  expenses: ExpenseEntry[];
  onImport: (expenses: NewExpense[]) => void;
}

interface Settings {
  columns: CsvColumns;
  order: DateOrder;
  orderCertain: boolean;
  sign: SpendingSign;
}

function guessSettings(table: CsvTable, columns: CsvColumns): Settings {
  const { order, certain } = guessDateOrder(
    table.rows.map((r) => r[columns.date] ?? ""),
  );
  return {
    columns,
    order,
    orderCertain: certain,
    sign: guessSpendingSign(table, columns),
  };
}

/** Banks still export in older encodings, which UTF-8 decoding garbles. */
async function readText(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export function CsvImportDialog({
  open,
  onOpenChange,
  categories,
  expenses,
  onImport,
}: CsvImportDialogProps) {
  const [table, setTable] = useState<CsvTable | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The user's own choices, by row number */
  const [picked, setPicked] = useState<Record<number, boolean>>({});
  const [chosen, setChosen] = useState<Record<number, string>>({});

  const preview = useMemo(
    () =>
      table && settings
        ? buildImport(
            table,
            settings.columns,
            settings.order,
            settings.sign,
            categories,
            expenses,
          )
        : null,
    [table, settings, categories, expenses],
  );

  const isPicked = (row: ImportRow, i: number) => picked[i] ?? !row.duplicate;
  const selected = (preview?.rows ?? []).filter(isPicked);
  const total = selected.reduce((sum, r) => sum + r.amount, 0);
  const duplicates = preview?.rows.filter((r) => r.duplicate).length ?? 0;

  function reset() {
    setTable(null);
    setSettings(null);
    setError(null);
    setPicked({});
    setChosen({});
  }

  function handleOpenChange(next: boolean) {
    onOpenChange(next);
    if (!next) reset();
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    reset();
    if (file.size > MAX_FILE_BYTES) {
      setError("This file is over 5 MB. Export a shorter period.");
      return;
    }
    try {
      const parsed = toTable(parseCsv(await readText(file)));
      if (parsed.rows.length === 0) {
        setError(
          "No transactions found. Choose the CSV export from your bank, not a PDF or Excel file.",
        );
        return;
      }
      setTable(parsed);
      setSettings(guessSettings(parsed, guessColumns(parsed)));
    } catch (err) {
      console.warn("[budget] CSV could not be read:", err);
      setError("This file couldn't be read.");
    }
  }

  function changeSettings(patch: Partial<Settings>) {
    setSettings((prev) => prev && { ...prev, ...patch });
    // Row numbers can mean something else now
    setPicked({});
    setChosen({});
  }

  function changeColumn(column: "date" | "description" | "amount", value: string) {
    if (!table || !settings) return;
    const columns = { ...settings.columns, [column]: Number(value) };
    if (column === "amount") columns.debitOnly = false;
    changeSettings(
      column === "description" ? { columns } : guessSettings(table, columns),
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col border-white/[0.1] bg-sidebar text-[#ececea] sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Import bank CSV</DialogTitle>
          <DialogDescription className="text-[#a1a19e]">
            The file is read on this device. Nothing is added until you confirm.
          </DialogDescription>
        </DialogHeader>

        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-white/[0.16] px-4 py-3 text-[12px] font-medium text-[#ececea] focus-within:border-white/[0.4] hover:bg-white/[0.04]">
          <FileUp className="h-4 w-4" />
          {table ? "Choose another file" : "Choose a CSV file"}
          <input
            type="file"
            accept=".csv,text/csv,text/plain"
            className="sr-only"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              // Lets the same file be picked again
              e.target.value = "";
            }}
          />
        </label>
        {error && (
          <p role="alert" className="text-[12px] text-red-300">
            {error}
          </p>
        )}

        {table && settings && preview && (
          <>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {(
                [
                  ["date", "Date column"],
                  ["description", "Merchant column"],
                  ["amount", "Amount column"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="block min-w-0">
                  <span className={LABEL}>{label}</span>
                  <select
                    value={settings.columns[key]}
                    onChange={(e) => changeColumn(key, e.target.value)}
                    className={FIELD}
                  >
                    {table.headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              {!settings.columns.debitOnly && (
                <label className="block min-w-0">
                  <span className={LABEL}>Spending is</span>
                  <select
                    value={settings.sign}
                    onChange={(e) =>
                      changeSettings({ sign: e.target.value as SpendingSign })
                    }
                    className={FIELD}
                  >
                    <option value="negative">Negative (−)</option>
                    <option value="positive">Positive (+)</option>
                  </select>
                </label>
              )}
              {settings.order !== "ymd" && !settings.orderCertain && (
                <label className="block min-w-0">
                  <span className={LABEL}>Dates are</span>
                  <select
                    value={settings.order}
                    onChange={(e) =>
                      changeSettings({ order: e.target.value as DateOrder })
                    }
                    className={FIELD}
                  >
                    <option value="mdy">Month / day / year</option>
                    <option value="dmy">Day / month / year</option>
                  </select>
                </label>
              )}
            </div>

            <p role="status" className="text-[11px] text-[#a1a19e]">
              {[
                `${preview.rows.length} ${preview.rows.length === 1 ? "expense" : "expenses"} found`,
                duplicates > 0 && `${duplicates} possibly logged already, so unticked`,
                preview.moneyIn > 0 && `Deposits and refunds skipped: ${preview.moneyIn}`,
                preview.unreadable > 0 && `Lines that couldn't be read: ${preview.unreadable}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>

            <ul className="min-h-24 flex-1 divide-y divide-white/[0.06] overflow-y-auto rounded-xl border border-white/[0.08]">
              {preview.rows.map((row, i) => (
                <li
                  key={i}
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1 px-3 py-2 sm:grid-cols-[auto_minmax(0,1fr)_9rem_auto]"
                >
                  <input
                    type="checkbox"
                    checked={isPicked(row, i)}
                    onChange={(e) =>
                      setPicked((prev) => ({ ...prev, [i]: e.target.checked }))
                    }
                    aria-label={`Import ${row.merchant}, ${formatCurrency(row.amount, true)}`}
                    className="h-4 w-4 accent-[var(--ws-accent)]"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-[12px] font-medium">
                      {row.merchant}
                    </div>
                    <div className="text-[11px] text-ink-muted">
                      {row.date}
                      {row.duplicate && " · already logged?"}
                    </div>
                  </div>
                  <span className="text-right font-mono text-[12px] sm:order-last">
                    {formatCurrency(row.amount, true)}
                  </span>
                  <select
                    value={chosen[i] ?? row.categoryId}
                    onChange={(e) =>
                      setChosen((prev) => ({ ...prev, [i]: e.target.value }))
                    }
                    aria-label={`Category for ${row.merchant}`}
                    className={`${FIELD} col-span-2 col-start-2 sm:col-span-1 sm:col-start-auto`}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                    <option value={OTHER_CATEGORY}>Other</option>
                  </select>
                </li>
              ))}
            </ul>

            <Button
              disabled={selected.length === 0}
              onClick={() => {
                onImport(
                  preview.rows.flatMap((row, i) =>
                    isPicked(row, i)
                      ? [
                          {
                            date: row.date,
                            merchant: row.merchant,
                            amount: row.amount,
                            categoryId: chosen[i] ?? row.categoryId,
                          },
                        ]
                      : [],
                  ),
                );
                handleOpenChange(false);
              }}
              className="w-full shrink-0 border-transparent text-[#141414]"
              style={{ backgroundColor: "var(--ws-accent)" }}
            >
              Import {selected.length}{" "}
              {selected.length === 1 ? "expense" : "expenses"} (
              {formatCurrency(total, true)})
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
