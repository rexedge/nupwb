import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ActionForm } from "@/components/office/ActionForm";
import { DeleteButton } from "@/components/office/DeleteButton";
import { PrintButton } from "@/components/office/PrintButton";
import {
  BranchField, Empty, Field, FormPanel, More, MonthPicker, PageHeader, Panel, Table, Td, inputClass, linkClass,
} from "@/components/office/ui";
import {
  BRANCH_NAMES, CATEGORIES, UNITS, formatDay, money, monthRange, qty, todayISO, validMonth,
} from "@/lib/office/core";
import { branchWhere, getBranchChoice, getStock } from "@/lib/office/data";
import { deleteMovement, deleteStockItem, recordMovement, saveStockItem } from "../actions";

const MOVEMENT_NAMES = {
  USED: "Used",
  SPOILT: "Spoilt or damaged",
  TRANSFER_OUT: "Moved out",
  TRANSFER_IN: "Moved in",
  COUNT: "Stock count",
} as const;

export default async function StockPage({ searchParams }: { searchParams: Promise<{ month?: string; edit?: string }> }) {
  const [params, branch] = await Promise.all([searchParams, getBranchChoice()]);
  const month = validMonth(params.month);
  const [stock, movements, editing] = await Promise.all([
    getStock(branch, month),
    prisma.stockMovement.findMany({
      where: { date: monthRange(month), stockItem: branchWhere(branch) },
      include: { stockItem: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    params.edit ? prisma.stockItem.findUnique({ where: { id: params.edit } }) : null,
  ]);
  const value = stock.reduce((s, i) => s + i.valueMinor, 0);
  const alphabetical = [...stock].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader title="Stock" subtitle={`Estimated value: ${money(value)}`}>
        <MonthPicker path="/admin/office/stock" month={month} />
        <PrintButton />
      </PageHeader>

      <FormPanel title="+ Used, spoilt, moved or counted" primary>
        <ActionForm action={recordMovement} submitLabel="Save">
          <Field label="Item">
            <select name="stockItemId" required defaultValue="" className={inputClass}>
              <option value="" disabled>Choose item</option>
              {alphabetical.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({BRANCH_NAMES[i.branch]}, {qty(i.inStore)} {i.unit})
                </option>
              ))}
            </select>
          </Field>
          <Field label="What happened">
            <select name="type" data-keep className={inputClass}>
              <option value="USED">Used</option>
              <option value="SPOILT">Spoilt or damaged</option>
              <option value="TRANSFER">Moved to the other branch</option>
              <option value="COUNT">Stock count (what is there now)</option>
            </select>
          </Field>
          <Field label="Quantity">
            <input name="quantity" required inputMode="decimal" className={inputClass} />
          </Field>
          <More>
            <Field label="Date">
              <input type="date" name="date" required data-keep defaultValue={todayISO()} className={inputClass} />
            </Field>
            <Field label="Note / reason">
              <input name="note" className={inputClass} />
            </Field>
          </More>
        </ActionForm>
      </FormPanel>

      <FormPanel title={editing ? `Edit ${editing.name}` : "+ New stock item"} open={Boolean(editing)} cancelHref="/admin/office/stock">
        <ActionForm
          key={editing?.id ?? "new"}
          action={saveStockItem}
          submitLabel={editing ? "Save changes" : "Add item"}
          doneHref={editing ? "/admin/office/stock" : undefined}
        >
          <input type="hidden" name="id" value={editing?.id ?? ""} />
          {editing ? <input type="hidden" name="branch" value={editing.branch} /> : <BranchField chosen={branch} />}
          <Field label="Item">
            <input name="name" required defaultValue={editing?.name} className={inputClass} />
          </Field>
          <Field label="Counted in">
            <input name="unit" required list="stock-units" defaultValue={editing?.unit ?? "bag"} className={inputClass} />
          </Field>
          <datalist id="stock-units">{UNITS.map((u) => <option key={u} value={u} />)}</datalist>
          <More open={Boolean(editing)}>
            <Field label="Category">
              <select name="category" defaultValue={editing?.category ?? "Foodstuff"} className={inputClass}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Warn when below">
              <input name="lowLevel" inputMode="decimal" defaultValue={editing?.lowLevel ?? ""} className={inputClass} />
            </Field>
          </More>
        </ActionForm>
        {editing && (
          <div className="mt-3">
            <DeleteButton
              action={deleteStockItem}
              id={editing.id}
              label="Delete this item"
              confirmText={`Delete ${editing.name} and its stock records? Purchases are kept.`}
            />
          </div>
        )}
      </FormPanel>

      <Panel title="In store">
        {stock.length === 0 ? (
          <Empty>No stock items yet. Record a purchase with &ldquo;Keep in stock&rdquo; ticked, or use &ldquo;+ New stock item&rdquo;.</Empty>
        ) : (
          <Table head={["Item", "Branch", "In store", "Bought", "Used", "Value", ""]} numeric={[2, 3, 4, 5]} main={2}>
            {stock.map((i) => (
              <tr key={i.id}>
                <Td strong>
                  {i.name}
                  {i.low && (
                    <span className="ml-2 rounded-full bg-[#B7202B] px-2 py-0.5 text-[11px] font-bold uppercase text-[#FBF6EC]">Low</span>
                  )}
                </Td>
                <Td skip={branch !== "ALL"}>{BRANCH_NAMES[i.branch]}</Td>
                <Td num strong>{qty(i.inStore)} {i.unit}</Td>
                <Td num skip={i.boughtThisMonth === 0}>{qty(i.boughtThisMonth)}</Td>
                <Td num skip={i.usedThisMonth === 0}>{qty(i.usedThisMonth)}</Td>
                <Td num>{money(i.valueMinor)}</Td>
                <Td className="text-right print:hidden">
                  <Link href={`/admin/office/stock?edit=${i.id}`} className={linkClass}>Edit</Link>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>

      <Panel title="Used, spoilt, moved and counted this month">
        {movements.length === 0 ? (
          <Empty>Nothing recorded.</Empty>
        ) : (
          <Table head={["Date", "Item", "Branch", "What", "Change", "Note", ""]} numeric={[4]} title={1} main={4}>
            {movements.map((m) => (
              <tr key={m.id}>
                <Td>{formatDay(m.date)}</Td>
                <Td strong>{m.stockItem.name}</Td>
                <Td skip={branch !== "ALL"}>{BRANCH_NAMES[m.stockItem.branch]}</Td>
                <Td>{MOVEMENT_NAMES[m.type]}</Td>
                <Td num className={m.type === "COUNT" && m.delta < 0 ? "font-bold text-[#B7202B]" : ""}>
                  {m.delta > 0 ? "+" : ""}
                  {qty(m.delta)} {m.stockItem.unit}
                  {m.type === "COUNT" && m.delta !== 0 && (
                    <div className="text-xs">{m.delta < 0 ? "shortage" : "surplus"}</div>
                  )}
                </Td>
                <Td>{m.note}</Td>
                <Td className="text-right">
                  <DeleteButton action={deleteMovement} id={m.id} confirmText="Delete this stock record?" />
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </>
  );
}
