import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { DeleteButton } from "@/components/office/DeleteButton";
import { PrintButton } from "@/components/office/PrintButton";
import { PurchaseForm } from "@/components/office/PurchaseForm";
import { Empty, FormPanel, MonthPicker, PageHeader, Panel, Stat, Table, Td, linkClass } from "@/components/office/ui";
import {
  BRANCH_NAMES, PAY_METHODS, formatDay, isoDay, money, monthRange, qty, todayISO, validMonth,
} from "@/lib/office/core";
import { branchList, branchWhere, getBranchChoice, getCash } from "@/lib/office/data";
import { deletePurchase } from "../actions";

export default async function PurchasesPage({ searchParams }: { searchParams: Promise<{ month?: string; edit?: string }> }) {
  const [params, branch] = await Promise.all([searchParams, getBranchChoice()]);
  const month = validMonth(params.month);
  const [purchases, suppliers, stock, editing, cash] = await Promise.all([
    prisma.purchase.findMany({
      where: { ...branchWhere(branch), date: monthRange(month) },
      include: { lines: { orderBy: { position: "asc" } }, supplier: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    prisma.supplier.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.stockItem.findMany({ select: { branch: true, name: true, unit: true, category: true }, orderBy: { name: "asc" } }),
    params.edit
      ? prisma.purchase.findUnique({ where: { id: params.edit }, include: { lines: { orderBy: { position: "asc" } } } })
      : null,
    Promise.all(branchList(branch).map((b) => getCash(b, month))),
  ]);

  const lines = purchases.flatMap((p) => p.lines);
  const total = lines.reduce((s, l) => s + l.totalMinor, 0);

  const byCategory = new Map<string, number>();
  const byItem = new Map<string, { item: string; unit: string; quantity: number; total: number }>();
  for (const l of lines) {
    byCategory.set(l.category, (byCategory.get(l.category) ?? 0) + l.totalMinor);
    const key = `${l.item.toLowerCase()}|${l.unit.toLowerCase()}`;
    const row = byItem.get(key) ?? { item: l.item, unit: l.unit, quantity: 0, total: 0 };
    row.quantity += l.quantity;
    row.total += l.totalMinor;
    byItem.set(key, row);
  }

  return (
    <>
      <PageHeader title="Purchases and expenses">
        <MonthPicker path="/admin/office/purchases" month={month} />
        <PrintButton />
      </PageHeader>

      <div className="grid grid-cols-2 gap-3">
        <Stat label="Spent this month" value={money(total)} />
        <Link href={`/admin/office/cash?month=${month}`}>
          <Stat label="Expense cash at hand →" value={money(cash.reduce((s, c) => s + c.atHand, 0))} />
        </Link>
      </div>

      <FormPanel title={editing ? "Edit purchase" : "+ Record a purchase"} open={Boolean(editing)} primary cancelHref={`/admin/office/purchases?month=${month}`}>
        <PurchaseForm
          key={editing?.id ?? `new-${branch}`}
          branch={branch}
          today={todayISO()}
          suppliers={suppliers}
          stock={stock}
          edit={
            editing
              ? {
                  id: editing.id,
                  branch: editing.branch,
                  date: isoDay(editing.date),
                  place: editing.place ?? "",
                  supplierId: editing.supplierId ?? "",
                  paidBy: editing.paidBy,
                  note: editing.note ?? "",
                  lines: editing.lines.map((l) => ({
                    item: l.item,
                    category: l.category,
                    quantity: String(l.quantity),
                    unit: l.unit,
                    price: String(l.unitPriceMinor / 100),
                    stock: Boolean(l.stockItemId),
                  })),
                }
              : undefined
          }
        />
      </FormPanel>

      {purchases.length === 0 && (
        <Panel>
          <Empty>No purchases this month.</Empty>
        </Panel>
      )}

      {purchases.map((p) => (
        <Panel
          key={p.id}
          title={[formatDay(p.date), BRANCH_NAMES[p.branch], p.supplier?.name ?? p.place, PAY_METHODS[p.paidBy]]
            .filter(Boolean)
            .join(" · ")}
          action={
            <span className="inline-flex gap-3">
              <Link href={`/admin/office/purchases?month=${month}&edit=${p.id}`} className={`${linkClass} print:hidden`}>Edit</Link>
              <DeleteButton action={deletePurchase} id={p.id} confirmText="Delete this purchase?" />
            </span>
          }
        >
          <Table head={["Item", "Quantity", "Unit price", "Total"]} numeric={[1, 2, 3]} main={3}>
            {p.lines.map((l) => (
              <tr key={l.id}>
                <Td>{l.item}</Td>
                <Td num>{qty(l.quantity)} {l.unit}</Td>
                <Td num>{money(l.unitPriceMinor)}</Td>
                <Td num strong>{money(l.totalMinor)}</Td>
              </tr>
            ))}
            <tr>
              <Td strong>Purchase total</Td>
              <Td />
              <Td />
              <Td num strong>{money(p.lines.reduce((s, l) => s + l.totalMinor, 0))}</Td>
            </tr>
          </Table>
          {p.note && <p className="mt-2 text-sm text-[#6E6455]">{p.note}</p>}
        </Panel>
      ))}

      {lines.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Month by item">
            <Table head={["Item", "Quantity", "Total"]} numeric={[1, 2]} main={2}>
              {[...byItem.values()].sort((a, b) => b.total - a.total).map((r) => (
                <tr key={`${r.item}|${r.unit}`}>
                  <Td>{r.item}</Td>
                  <Td num>{qty(r.quantity)} {r.unit}</Td>
                  <Td num strong>{money(r.total)}</Td>
                </tr>
              ))}
            </Table>
          </Panel>
          <Panel title="Month by category">
            <Table head={["Category", "Total"]} numeric={[1]} fit>
              {[...byCategory].sort((a, b) => b[1] - a[1]).map(([category, sum]) => (
                <tr key={category}>
                  <Td>{category}</Td>
                  <Td num strong>{money(sum)}</Td>
                </tr>
              ))}
            </Table>
          </Panel>
        </div>
      )}
    </>
  );
}
