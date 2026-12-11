"use client";

import { useState } from "react";
import { savePurchase } from "@/app/admin/(shell)/office/actions";
import {
  BRANCHES, BRANCH_NAMES, CATEGORIES, PAY_METHODS, UNITS, lineTotal, money, parseNaira, type BranchChoice, type BranchId,
} from "@/lib/office/core";
import { ActionForm } from "./ActionForm";
import { Field, More, inputClass, quietButton } from "./ui";

type Line = { item: string; category: string; quantity: string; unit: string; price: string; stock: boolean };

export type PurchaseDefaults = {
  id: string;
  branch: BranchId;
  date: string;
  place: string;
  supplierId: string;
  paidBy: string;
  note: string;
  lines: Line[];
};

const STOCKED = ["Foodstuff", "Drinks", "Cleaning supplies"];
const emptyLine = (): Line => ({ item: "", category: "Foodstuff", quantity: "1", unit: "bag", price: "", stock: true });

function totalOf(line: Line): number {
  const count = Number(line.quantity.replace(/,/g, ""));
  const price = parseNaira(line.price);
  return price && Number.isFinite(price) && count > 0 ? lineTotal(count, price) : 0;
}

export function PurchaseForm({
  branch,
  today,
  suppliers,
  stock,
  edit,
}: {
  branch: BranchChoice;
  today: string;
  suppliers: { id: string; name: string }[];
  stock: { branch: BranchId; name: string; unit: string; category: string }[];
  edit?: PurchaseDefaults;
}) {
  const [chosen, setChosen] = useState<string>(edit?.branch ?? (branch === "ALL" ? "" : branch));
  const [lines, setLines] = useState<Line[]>(edit?.lines ?? [emptyLine()]);
  const known = stock.filter((s) => s.branch === chosen);

  function update(index: number, patch: Partial<Line>) {
    setLines((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  /** Picking something already in stock fills in how it's counted. */
  function setItem(index: number, item: string) {
    const match = known.find((s) => s.name.toLowerCase() === item.trim().toLowerCase());
    update(index, match ? { item, unit: match.unit, category: match.category, stock: true } : { item });
  }

  const total = lines.reduce((sum, l) => sum + totalOf(l), 0);
  const small = "text-xs font-semibold text-[#6E6455]";

  return (
    <ActionForm
      action={savePurchase}
      submitLabel={edit ? "Save changes" : "Save purchase"}
      doneHref={edit ? `/admin/office/purchases?month=${edit.date.slice(0, 7)}` : undefined}
      onSaved={() => setLines([emptyLine()])}
    >
      <input type="hidden" name="id" value={edit?.id ?? ""} />
      <input type="hidden" name="lines" value={JSON.stringify(lines)} />
      {!edit && branch !== "ALL" ? (
        <>
          <input type="hidden" name="branch" value={branch} />
          <p className="col-span-full text-sm text-[#6E6455]">
            Saving to <strong className="text-[#1E1B16]">{BRANCH_NAMES[branch]}</strong>
          </p>
        </>
      ) : (
        <Field label="Branch">
          <select name="branch" required data-keep value={chosen} onChange={(e) => setChosen(e.target.value)} className={inputClass}>
            <option value="" disabled>Choose branch</option>
            {BRANCHES.map((b) => <option key={b} value={b}>{BRANCH_NAMES[b]}</option>)}
          </select>
        </Field>
      )}
      <Field label="Date">
        <input type="date" name="date" required data-keep defaultValue={edit?.date ?? today} className={inputClass} />
      </Field>
      <More open={Boolean(edit)}>
        <Field label="Paid from">
          <select name="paidBy" defaultValue={edit?.paidBy ?? "CASH"} className={inputClass}>
            {Object.entries(PAY_METHODS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        <Field label="Market or shop">
          <input name="place" defaultValue={edit?.place} className={inputClass} />
        </Field>
        <Field label="Supplier (optional)">
          <select name="supplierId" defaultValue={edit?.supplierId ?? ""} className={inputClass}>
            <option value="">None</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Note">
          <input name="note" defaultValue={edit?.note} className={inputClass} />
        </Field>
      </More>

      <datalist id="stock-names">{known.map((s) => <option key={s.name} value={s.name} />)}</datalist>
      <datalist id="units">{UNITS.map((u) => <option key={u} value={u} />)}</datalist>

      <div className="col-span-full flex flex-col gap-3">
        {lines.map((line, i) => (
          <fieldset key={i} className="grid grid-cols-6 gap-2 rounded-md border border-[#F0E6CF] bg-[#FBF6EC] p-3 lg:grid-cols-12">
            <legend className="sr-only">Item {i + 1}</legend>
            <label className={`${small} col-span-6 lg:col-span-3`}>
              Item
              <input list="stock-names" value={line.item} onChange={(e) => setItem(i, e.target.value)} className={inputClass} />
            </label>
            <label className={`${small} col-span-2 lg:col-span-1`}>
              Qty
              <input inputMode="decimal" value={line.quantity} onChange={(e) => update(i, { quantity: e.target.value })} className={inputClass} />
            </label>
            <label className={`${small} col-span-2`}>
              Unit
              <input list="units" value={line.unit} onChange={(e) => update(i, { unit: e.target.value })} className={inputClass} />
            </label>
            <label className={`${small} col-span-2`}>
              Unit price (₦)
              <input inputMode="decimal" value={line.price} onChange={(e) => update(i, { price: e.target.value })} className={inputClass} />
            </label>
            <label className={`${small} col-span-3 lg:col-span-2`}>
              Category
              <select
                value={line.category}
                onChange={(e) => update(i, { category: e.target.value, stock: STOCKED.includes(e.target.value) })}
                className={inputClass}
              >
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <div className="col-span-3 flex flex-col items-end justify-between lg:col-span-2">
              <span className="text-base font-bold tabular-nums">{money(totalOf(line))}</span>
              <label className="flex items-center gap-1.5 text-xs text-[#6E6455]">
                <input type="checkbox" checked={line.stock} onChange={(e) => update(i, { stock: e.target.checked })} />
                Keep in stock
              </label>
              {lines.length > 1 && (
                <button type="button" onClick={() => setLines((rows) => rows.filter((_, n) => n !== i))} className="text-xs font-semibold text-[#B7202B]">
                  Remove
                </button>
              )}
            </div>
          </fieldset>
        ))}
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={() => setLines((rows) => [...rows, emptyLine()])} className={quietButton}>
            + Add another item
          </button>
          <span className="text-lg font-bold tabular-nums" data-testid="purchase-total">Total {money(total)}</span>
        </div>
      </div>
    </ActionForm>
  );
}
