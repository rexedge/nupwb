// Pure helpers and money rules for the back office. No database access, safe to import in
// client components.

export const BRANCHES = ["NWOKE_UDI", "NNAOCHIE"] as const;
export type BranchId = (typeof BRANCHES)[number];
export const BRANCH_NAMES: Record<BranchId, string> = { NWOKE_UDI: "Nwoke Udi", NNAOCHIE: "Nnaochie" };
export type BranchChoice = BranchId | "ALL";
export const BRANCH_COOKIE = "nupwb_office_branch";

export const CATEGORIES = [
  "Foodstuff",
  "Drinks",
  "Gas and fuel",
  "Repairs",
  "Light and water",
  "Transport",
  "Cleaning supplies",
  "Other",
] as const;

export const UNITS = [
  "bag", "tuber", "basket", "crate", "carton", "bottle", "litre", "kg", "piece", "jerrycan", "paint bucket",
];

export const PAY_METHODS = { CASH: "Expense cash", TRANSFER: "Transfer", POS: "POS" } as const;

/** Largest single amount accepted: ₦20,000,000 (kobo must fit a 32-bit column). */
export const MAX_MINOR = 2_000_000_000;

/** Parses a typed naira amount ("50,000", "1500.50") into kobo. Empty -> null; invalid -> NaN. */
export function parseNaira(raw: string): number | null {
  const text = raw.replace(/[₦,\s]/g, "");
  if (!text) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return NaN;
  return Math.round(Number(text) * 100);
}

/** Kobo -> display string; keeps kobo only when there are any. */
export function money(minor: number): string {
  const sign = minor < 0 ? "−" : "";
  return `${sign}₦${(Math.abs(minor) / 100).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
}

export function qty(n: number): string {
  return n.toLocaleString("en-NG", { maximumFractionDigits: 3 });
}

export function lineTotal(quantity: number, unitPriceMinor: number): number {
  return Math.round(quantity * unitPriceMinor);
}

// --- Dates -------------------------------------------------------------------
// Dates are calendar days, stored as UTC midnight. "Today" is today in Nigeria.

export function todayISO(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
}

export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function formatDay(date: Date): string {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function validMonth(value: string | undefined): string {
  return value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : todayISO().slice(0, 7);
}

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

export function monthLabel(month: string): string {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** [start, end) of a month, for date filters. */
export function monthRange(month: string): { gte: Date; lt: Date } {
  return { gte: new Date(`${month}-01T00:00:00Z`), lt: new Date(`${shiftMonth(month, 1)}-01T00:00:00Z`) };
}

// --- Payroll -----------------------------------------------------------------

export type Owed = { loan: number; charge: number };

export type PayrollInput = {
  salaryMinor: number;
  extraMinor: number;
  /** null = take the whole balance */
  loanDeductionMinor: number | null;
  chargeDeductionMinor: number | null;
};

/**
 * Deductions for an unpaid payroll line. Loans come off first, then charges; neither can exceed
 * what is owed, and together they never push the amount due below zero.
 */
export function payrollDraft(line: PayrollInput, owed: Owed) {
  const gross = line.salaryMinor + line.extraMinor;
  const owedLoan = Math.max(0, owed.loan);
  const owedCharge = Math.max(0, owed.charge);
  const loan = Math.min(line.loanDeductionMinor ?? owedLoan, owedLoan, gross);
  const charge = Math.min(line.chargeDeductionMinor ?? owedCharge, owedCharge, gross - loan);
  return { loan, charge, due: gross - loan - charge, stillOwed: owedLoan + owedCharge - loan - charge };
}
