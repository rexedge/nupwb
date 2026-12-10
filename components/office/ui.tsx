import Link from "next/link";
import { BRANCHES, BRANCH_NAMES, monthLabel, shiftMonth, type BranchId } from "@/lib/office/core";

export const inputClass =
  "w-full rounded-md border border-[#E0CD98] bg-[#FFFDF8] px-3 py-2.5 text-base text-[#1E1B16] focus:border-[#0E5C34] focus:outline-none";
export const primaryButton =
  "rounded-md bg-[#0E5C34] px-5 py-2.5 text-sm font-semibold text-[#FBF6EC] hover:bg-[#083D22] disabled:opacity-60";
export const quietButton =
  "rounded-md border border-[#D4A32C] px-3 py-2 text-sm font-semibold text-[#0E5C34] hover:bg-[#D4A32C]/10";
export const linkClass = "text-sm font-semibold text-[#0E5C34] underline-offset-2 hover:underline";

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm font-semibold text-[#1E1B16]">
      {label}
      {children}
    </label>
  );
}

export function BranchField({ value }: { value?: BranchId | "ALL" }) {
  return (
    <Field label="Branch">
      <select name="branch" required data-keep defaultValue={value === "ALL" ? "" : value} className={inputClass}>
        <option value="" disabled>Choose branch</option>
        {BRANCHES.map((b) => (
          <option key={b} value={b}>{BRANCH_NAMES[b]}</option>
        ))}
      </select>
    </Field>
  );
}

export function Panel({ title, action, children }: { title?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-[#E0CD98] bg-[#FFFDF8] p-4 shadow-sm lg:p-5 print:border-0 print:p-0 print:shadow-none">
      {(title || action) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-xs font-semibold uppercase tracking-widest text-[#6E6455]">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Collapsible add/edit form; opens itself when editing. Never printed. */
export function FormPanel({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details
      key={open ? "open" : "closed"}
      open={open}
      className="rounded-lg border border-[#E0CD98] bg-[#FFFDF8] shadow-sm print:hidden"
    >
      <summary className="cursor-pointer px-4 py-3.5 text-[17px] font-semibold text-[#0E5C34] lg:px-5">{title}</summary>
      <div className="border-t border-[#F0E6CF] p-4 lg:p-5">{children}</div>
    </details>
  );
}

export function Table({ head, children, numeric = [] }: { head: string[]; children: React.ReactNode; numeric?: number[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-max border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-[#E0CD98] text-xs uppercase tracking-wide text-[#6E6455]">
            {head.map((h, i) => (
              <th key={i} className={`px-2 py-2 font-semibold first:pl-0 ${numeric.includes(i) ? "text-right" : ""}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F0E6CF]">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, num, strong, className = "" }: { children?: React.ReactNode; num?: boolean; strong?: boolean; className?: string }) {
  return (
    <td className={`px-2 py-2.5 align-top first:pl-0 ${num ? "text-right tabular-nums" : ""} ${strong ? "font-bold" : ""} ${className}`}>
      {children}
    </td>
  );
}

export function Stat({ label, value, tone }: { label: string; value: string; tone?: "bad" }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-[#E0CD98] bg-[#FFFDF8] p-4 shadow-sm">
      <span className={`text-xl font-bold tabular-nums ${tone === "bad" ? "text-[#B7202B]" : "text-[#1E1B16]"}`}>{value}</span>
      <span className="text-xs text-[#6E6455]">{label}</span>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-3 text-sm text-[#6E6455]">{children}</p>;
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#1E1B16]">{title}</h1>
        {subtitle && <p className="text-sm text-[#6E6455]">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

export function MonthPicker({ path, month }: { path: string; month: string }) {
  const arrow = "flex h-10 w-10 items-center justify-center rounded-md border border-[#D4A32C] text-lg font-bold print:hidden";
  return (
    <div className="flex items-center gap-2">
      <Link href={`${path}?month=${shiftMonth(month, -1)}`} aria-label="Previous month" className={arrow}>‹</Link>
      <span className="min-w-36 text-center font-semibold text-[#1E1B16]">{monthLabel(month)}</span>
      <Link href={`${path}?month=${shiftMonth(month, 1)}`} aria-label="Next month" className={arrow}>›</Link>
    </div>
  );
}
