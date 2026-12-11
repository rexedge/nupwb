import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ActionForm } from "@/components/office/ActionForm";
import { DeleteButton } from "@/components/office/DeleteButton";
import { PrintButton } from "@/components/office/PrintButton";
import { Empty, Field, FormPanel, More, MonthPicker, PageHeader, Panel, Table, Td, inputClass, linkClass } from "@/components/office/ui";
import { BRANCH_NAMES, formatDay, isoDay, money, monthRange, todayISO, validMonth } from "@/lib/office/core";
import { branchWhere, getBranchChoice, getOwedByStaff } from "@/lib/office/data";
import { deleteDebt, saveDebt, saveRepayment } from "../actions";

export default async function LoansPage({ searchParams }: { searchParams: Promise<{ month?: string; edit?: string }> }) {
  const [params, branch] = await Promise.all([searchParams, getBranchChoice()]);
  const month = validMonth(params.month);
  const where = branchWhere(branch);
  const [staff, owed, entries, editing] = await Promise.all([
    prisma.staff.findMany({
      where,
      orderBy: { name: "asc" },
      include: { debts: { orderBy: { date: "asc" } }, repayments: { select: { kind: true, amountMinor: true } } },
    }),
    getOwedByStaff(),
    prisma.staffDebt.findMany({
      where: { date: monthRange(month), staff: where },
      include: { staff: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    params.edit ? prisma.staffDebt.findUnique({ where: { id: params.edit } }) : null,
  ]);

  const owing = staff
    .map((s) => {
      const o = owed.get(s.id) ?? { loan: 0, charge: 0 };
      // Repayments clear the oldest debts first; find the first one not yet covered.
      let oldest: Date | undefined;
      for (const kind of ["LOAN", "CHARGE"] as const) {
        let paid = s.repayments.filter((r) => r.kind === kind).reduce((sum, r) => sum + r.amountMinor, 0);
        for (const d of s.debts.filter((d) => d.kind === kind)) {
          paid -= d.amountMinor;
          if (paid < 0) {
            if (!oldest || d.date < oldest) oldest = d.date;
            break;
          }
        }
      }
      return { ...s, ...o, total: o.loan + o.charge, oldest };
    })
    .filter((s) => s.total > 0);

  const pickable = staff.filter((s) => s.active || s.id === editing?.staffId || owed.has(s.id));
  const staffOptions = (
    <>
      <option value="" disabled>Choose staff</option>
      {pickable.map((s) => (
        <option key={s.id} value={s.id}>{s.name} ({BRANCH_NAMES[s.branch]})</option>
      ))}
    </>
  );

  return (
    <>
      <PageHeader title="Loans and charges" subtitle={`Owed now: ${money(owing.reduce((s, o) => s + o.total, 0))}`}>
        <PrintButton />
      </PageHeader>

      {staff.length === 0 && (
        <Empty>
          <Link href="/admin/office/staff" className={linkClass}>Add your staff</Link> before recording loans.
        </Empty>
      )}

      <FormPanel title={editing ? "Edit entry" : "+ New loan or charge"} open={Boolean(editing)} primary cancelHref={`/admin/office/loans?month=${month}`}>
        <ActionForm
          key={editing?.id ?? "new"}
          action={saveDebt}
          submitLabel={editing ? "Save changes" : "Save"}
          doneHref={editing ? `/admin/office/loans?month=${month}` : undefined}
        >
          <input type="hidden" name="id" value={editing?.id ?? ""} />
          <Field label="Staff">
            <select name="staffId" required defaultValue={editing?.staffId ?? ""} className={inputClass}>{staffOptions}</select>
          </Field>
          <Field label="Type">
            <select name="kind" defaultValue={editing?.kind ?? "LOAN"} className={inputClass}>
              <option value="LOAN">Loan (money borrowed)</option>
              <option value="CHARGE">Charge (breakage, shortage…)</option>
            </select>
          </Field>
          <Field label="Amount (₦)">
            <input name="amount" required inputMode="decimal" defaultValue={editing ? editing.amountMinor / 100 : ""} className={inputClass} />
          </Field>
          <Field label="Note / reason">
            <input name="note" defaultValue={editing?.note ?? ""} className={inputClass} />
          </Field>
          <More open={Boolean(editing)}>
            <Field label="Date">
              <input type="date" name="date" required data-keep defaultValue={editing ? isoDay(editing.date) : todayISO()} className={inputClass} />
            </Field>
          </More>
        </ActionForm>
      </FormPanel>

      <FormPanel title="+ Staff repaid in cash">
        <ActionForm action={saveRepayment} submitLabel="Save repayment">
          <Field label="Staff">
            <select name="staffId" required defaultValue="" className={inputClass}>{staffOptions}</select>
          </Field>
          <Field label="Paying back">
            <select name="kind" className={inputClass}>
              <option value="LOAN">Loan</option>
              <option value="CHARGE">Charge</option>
            </select>
          </Field>
          <Field label="Amount (₦)">
            <input name="amount" required inputMode="decimal" className={inputClass} />
          </Field>
          <More>
            <Field label="Date">
              <input type="date" name="date" required data-keep defaultValue={todayISO()} className={inputClass} />
            </Field>
          </More>
        </ActionForm>
      </FormPanel>

      <Panel title="Who owes money">
        {owing.length === 0 ? (
          <Empty>Nobody owes anything.</Empty>
        ) : (
          <Table head={["Staff", "Branch", "Loans", "Charges", "Total", "Oldest unpaid"]} numeric={[2, 3, 4]} main={4}>
            {owing.map((s) => (
              <tr key={s.id}>
                <Td strong><Link href={`/admin/office/staff/${s.id}`}>{s.name}</Link></Td>
                <Td skip={branch !== "ALL"}>{BRANCH_NAMES[s.branch]}</Td>
                <Td num skip={s.loan === 0}>{money(s.loan)}</Td>
                <Td num skip={s.charge === 0}>{money(s.charge)}</Td>
                <Td num strong>{money(s.total)}</Td>
                <Td>{s.oldest ? formatDay(s.oldest) : ""}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>

      <Panel title="Given in" action={<MonthPicker path="/admin/office/loans" month={month} />}>
        {entries.length === 0 ? (
          <Empty>No loans or charges this month.</Empty>
        ) : (
          <Table head={["Date", "Staff", "Type", "Note", "Amount", ""]} numeric={[4]} title={1} main={4}>
            {entries.map((e) => (
              <tr key={e.id}>
                <Td>{formatDay(e.date)}</Td>
                <Td strong>{e.staff.name}</Td>
                <Td>{e.kind === "LOAN" ? "Loan" : "Charge"}</Td>
                <Td>{e.note}</Td>
                <Td num strong>{money(e.amountMinor)}</Td>
                <Td className="text-right">
                  <span className="inline-flex gap-3">
                    <Link href={`/admin/office/loans?month=${month}&edit=${e.id}`} className={`${linkClass} print:hidden`}>Edit</Link>
                    <DeleteButton action={deleteDebt} id={e.id} confirmText="Delete this entry?" />
                  </span>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </>
  );
}
