import { Children, cloneElement, isValidElement } from "react";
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

/** Asks for the branch only when the switcher is on "Both", or when editing a record. */
export function BranchField({ chosen, edit }: { chosen: BranchId | "ALL"; edit?: BranchId }) {
  if (!edit && chosen !== "ALL") {
    return (
      <>
        <input type="hidden" name="branch" value={chosen} />
        <p className="col-span-full text-sm text-[#6E6455]">
          Saving to <strong className="text-[#1E1B16]">{BRANCH_NAMES[chosen]}</strong>
        </p>
      </>
    );
  }
  return (
    <Field label="Branch">
      <select name="branch" required data-keep defaultValue={edit ?? ""} className={inputClass}>
        <option value="" disabled>Choose branch</option>
        {BRANCHES.map((b) => (
          <option key={b} value={b}>{BRANCH_NAMES[b]}</option>
        ))}
      </select>
    </Field>
  );
}

/** Optional fields, tucked away on phones. Always shown on wider screens. */
export function More({ open, children }: { open?: boolean; children: React.ReactNode }) {
  return (
    <div className="group col-span-full lg:contents">
      <label className="flex min-h-11 cursor-pointer items-center text-[15px] font-semibold text-[#0E5C34] lg:hidden">
        <input type="checkbox" defaultChecked={open} className="more-toggle peer sr-only" />
        <span className="rounded peer-focus-visible:outline-2">
          <span className="group-has-[.more-toggle:checked]:hidden">+ More details</span>
          <span className="hidden group-has-[.more-toggle:checked]:inline">− Fewer details</span>
        </span>
      </label>
      <div className="hidden grid-cols-1 gap-3 group-has-[.more-toggle:checked]:grid sm:grid-cols-2 lg:contents">{children}</div>
    </div>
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

/**
 * Collapsible add/edit form; opens itself when editing. Never printed.
 * On phones it opens full screen, and the `primary` one is a button fixed above the bottom bar.
 */
export function FormPanel({
  title,
  open,
  primary,
  cancelHref,
  children,
}: {
  title: string;
  open?: boolean;
  primary?: boolean;
  cancelHref?: string;
  children: React.ReactNode;
}) {
  return (
    <details
      key={open ? "open" : "closed"}
      open={open}
      className={`sheet rounded-lg border border-[#E0CD98] bg-[#FFFDF8] shadow-sm print:hidden ${primary ? "primary" : ""}`}
    >
      <summary className="cursor-pointer px-4 py-3.5 text-[17px] font-semibold text-[#0E5C34] lg:px-5">{title}</summary>
      <div className="border-t border-[#F0E6CF] p-4 lg:p-5">
        {children}
        {open && cancelHref && (
          <Link href={cancelHref} className={`${linkClass} mt-4 inline-block`}>Cancel editing</Link>
        )}
      </div>
    </details>
  );
}

type CellProps = { label?: string; card?: "title" | "main" };

/**
 * A table on wide screens and on paper. On phones each row becomes a card headed by the `title`
 * column, with the `main` column shown large. `fit` keeps a small table as a table.
 */
export function Table({
  head,
  children,
  numeric = [],
  title = 0,
  main,
  fit,
}: {
  head: string[];
  children: React.ReactNode;
  numeric?: number[];
  title?: number;
  main?: number;
  fit?: boolean;
}) {
  // Every cell needs its column heading to label itself inside a card.
  const rows = fit
    ? children
    : Children.map(children, (row) =>
        isValidElement<{ children?: React.ReactNode }>(row)
          ? cloneElement(
              row,
              undefined,
              Children.map(row.props.children, (cell, i) =>
                isValidElement<CellProps>(cell)
                  ? cloneElement(cell, { label: head[i], card: i === title ? "title" : i === main ? "main" : undefined })
                  : cell,
              ),
            )
          : row,
      );

  return (
    <div className={`overflow-x-auto ${fit ? "fit" : "cards"}`}>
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
        <tbody className="divide-y divide-[#F0E6CF]">{rows}</tbody>
      </table>
    </div>
  );
}

export function Td({
  children,
  num,
  strong,
  className = "",
  skip,
  cta,
  label,
  card,
}: CellProps & {
  children?: React.ReactNode;
  num?: boolean;
  strong?: boolean;
  className?: string;
  /** Leave out of the phone card, e.g. a zero amount. */
  skip?: boolean;
  /** The row's main button: full width on a phone. */
  cta?: boolean;
}) {
  const empty = children === undefined || children === null || children === false || children === "";
  return (
    <td
      data-label={label}
      data-card={card}
      data-empty={empty || undefined}
      className={`px-2 py-2.5 align-top first:pl-0 ${num ? "text-right tabular-nums" : ""} ${strong ? "font-bold" : ""} ${skip ? "phone-hide" : ""} ${cta ? "cta" : ""} ${className}`}
    >
      {!empty && <div>{children}</div>}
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
