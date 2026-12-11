import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ActionForm } from "@/components/office/ActionForm";
import { DeleteButton } from "@/components/office/DeleteButton";
import { PrintButton } from "@/components/office/PrintButton";
import { Empty, Field, FormPanel, More, MonthPicker, PageHeader, Panel, Stat, Table, Td, inputClass, linkClass } from "@/components/office/ui";
import { BRANCH_NAMES, formatDay, isoDay, money, monthRange, todayISO, validMonth } from "@/lib/office/core";
import { branchList, branchWhere, getBranchChoice } from "@/lib/office/data";
import { deleteSale, saveSale } from "../actions";

type Money = { cashMinor: number; transferMinor: number; posMinor: number };
const totalOf = (s: Money) => s.cashMinor + s.transferMinor + s.posMinor;
const add = (a: Money, b: Money): Money => ({
  cashMinor: a.cashMinor + b.cashMinor,
  transferMinor: a.transferMinor + b.transferMinor,
  posMinor: a.posMinor + b.posMinor,
});
const zero: Money = { cashMinor: 0, transferMinor: 0, posMinor: 0 };

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ month?: string; edit?: string }> }) {
  const [params, branch] = await Promise.all([searchParams, getBranchChoice()]);
  const month = validMonth(params.month);
  const [sales, staff, editing] = await Promise.all([
    prisma.saleEntry.findMany({
      where: { ...branchWhere(branch), date: monthRange(month) },
      include: { staff: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    prisma.staff.findMany({ where: branchWhere(branch), orderBy: { name: "asc" } }),
    params.edit ? prisma.saleEntry.findUnique({ where: { id: params.edit } }) : null,
  ]);

  const month_ = sales.reduce<Money>(add, zero);

  const people = new Map<string, Money & { name: string; branch: string; days: Set<string> }>();
  const days = new Map<string, Money & { date: Date }>();
  for (const s of sales) {
    const key = s.staffId ?? `branch:${s.branch}`;
    const person = people.get(key) ?? {
      ...zero,
      name: s.staff?.name ?? "Whole branch",
      branch: BRANCH_NAMES[s.branch],
      days: new Set<string>(),
    };
    Object.assign(person, add(person, s));
    person.days.add(isoDay(s.date));
    people.set(key, person);

    const day = days.get(isoDay(s.date)) ?? { ...zero, date: s.date };
    Object.assign(day, add(day, s));
    days.set(isoDay(s.date), day);
  }

  const sellers = staff.filter((s) => s.active || s.id === editing?.staffId);
  const amountField = (name: string, label: string, minor?: number) => (
    <Field label={label}>
      <input name={name} inputMode="decimal" defaultValue={minor ? minor / 100 : ""} className={inputClass} />
    </Field>
  );

  return (
    <>
      <PageHeader title="Sales">
        <MonthPicker path="/admin/office/sales" month={month} />
        <PrintButton />
      </PageHeader>

      <div className="grid grid-cols-3 gap-2 lg:grid-cols-4 lg:gap-3">
        <div className="col-span-3 grid lg:col-span-1">
          <Stat label="Total this month" value={money(totalOf(month_))} />
        </div>
        <Stat label="Cash" value={money(month_.cashMinor)} />
        <Stat label="Transfer" value={money(month_.transferMinor)} />
        <Stat label="POS" value={money(month_.posMinor)} />
      </div>

      <FormPanel title={editing ? "Edit sales" : "+ Record sales"} open={Boolean(editing)} primary cancelHref={`/admin/office/sales?month=${month}`}>
        <ActionForm
          key={editing?.id ?? "new"}
          action={saveSale}
          submitLabel={editing ? "Save changes" : "Save sales"}
          doneHref={editing ? `/admin/office/sales?month=${month}` : undefined}
        >
          <input type="hidden" name="id" value={editing?.id ?? ""} />
          <Field label="Sold by">
            <select
              name="seller"
              required
              defaultValue={editing ? (editing.staffId ? `staff:${editing.staffId}` : `branch:${editing.branch}`) : ""}
              className={inputClass}
            >
              <option value="" disabled>Choose</option>
              {branchList(branch).map((b) => (
                <optgroup key={b} label={BRANCH_NAMES[b]}>
                  <option value={`branch:${b}`}>Whole branch (not split)</option>
                  {sellers.filter((s) => s.branch === b).map((s) => (
                    <option key={s.id} value={`staff:${s.id}`}>{s.name}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
          <Field label="Date">
            <input type="date" name="date" required data-keep defaultValue={editing ? isoDay(editing.date) : todayISO()} className={inputClass} />
          </Field>
          {amountField("cash", "Cash (₦)", editing?.cashMinor)}
          {amountField("transfer", "Transfer (₦)", editing?.transferMinor)}
          {amountField("pos", "POS (₦)", editing?.posMinor)}
          <More open={Boolean(editing?.note)}>
            <Field label="Note">
              <input name="note" defaultValue={editing?.note ?? ""} className={inputClass} />
            </Field>
          </More>
        </ActionForm>
      </FormPanel>

      {sales.length === 0 ? (
        <Panel>
          <Empty>No sales recorded this month.</Empty>
        </Panel>
      ) : (
        <>
          <Panel title="By staff">
            <Table head={["Staff", "Branch", "Days", "Cash", "Transfer", "POS", "Total"]} numeric={[2, 3, 4, 5, 6]} main={6}>
              {[...people].sort((a, b) => totalOf(b[1]) - totalOf(a[1])).map(([key, p]) => (
                <tr key={key}>
                  <Td strong>{p.name}</Td>
                  <Td skip={branch !== "ALL"}>{p.branch}</Td>
                  <Td num>{p.days.size}</Td>
                  <Td num skip={p.cashMinor === 0}>{money(p.cashMinor)}</Td>
                  <Td num skip={p.transferMinor === 0}>{money(p.transferMinor)}</Td>
                  <Td num skip={p.posMinor === 0}>{money(p.posMinor)}</Td>
                  <Td num strong>{money(totalOf(p))}</Td>
                </tr>
              ))}
            </Table>
          </Panel>

          <Panel title="By day">
            <Table head={["Date", "Cash", "Transfer", "POS", "Total"]} numeric={[1, 2, 3, 4]} main={4}>
              {[...days].map(([key, d]) => (
                <tr key={key}>
                  <Td strong>{formatDay(d.date)}</Td>
                  <Td num skip={d.cashMinor === 0}>{money(d.cashMinor)}</Td>
                  <Td num skip={d.transferMinor === 0}>{money(d.transferMinor)}</Td>
                  <Td num skip={d.posMinor === 0}>{money(d.posMinor)}</Td>
                  <Td num strong>{money(totalOf(d))}</Td>
                </tr>
              ))}
            </Table>
          </Panel>

          <Panel title="Entries">
            <Table head={["Date", "Staff", "Branch", "Total", "Note", ""]} numeric={[3]} title={1} main={3}>
              {sales.map((s) => (
                <tr key={s.id}>
                  <Td>{formatDay(s.date)}</Td>
                  <Td strong>{s.staff?.name ?? "Whole branch"}</Td>
                  <Td skip={branch !== "ALL"}>{BRANCH_NAMES[s.branch]}</Td>
                  <Td num strong>{money(totalOf(s))}</Td>
                  <Td>{s.note}</Td>
                  <Td className="text-right">
                    <span className="inline-flex gap-3">
                      <Link href={`/admin/office/sales?month=${month}&edit=${s.id}`} className={`${linkClass} print:hidden`}>Edit</Link>
                      <DeleteButton action={deleteSale} id={s.id} confirmText="Delete this sales entry?" />
                    </span>
                  </Td>
                </tr>
              ))}
            </Table>
          </Panel>
        </>
      )}
    </>
  );
}
