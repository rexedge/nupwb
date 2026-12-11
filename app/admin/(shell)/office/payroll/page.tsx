import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ActionForm } from "@/components/office/ActionForm";
import { DeleteButton } from "@/components/office/DeleteButton";
import { PrintButton } from "@/components/office/PrintButton";
import { Empty, Field, More, MonthPicker, PageHeader, Panel, Table, Td, inputClass, linkClass, quietButton } from "@/components/office/ui";
import {
  BRANCH_NAMES, formatDay, money, monthLabel, monthRange, payrollDraft, shiftMonth, todayISO, validMonth,
} from "@/lib/office/core";
import { branchList, getBranchChoice, getOwedByStaff } from "@/lib/office/data";
import { adjustPayrollLine, buildPayrollSheet, payPayrollLine, removePayrollLine, undoPayrollPayment } from "../actions";

export default async function PayrollPage({ searchParams }: { searchParams: Promise<{ month?: string; line?: string }> }) {
  const [params, branch] = await Promise.all([searchParams, getBranchChoice()]);
  // Salaries are paid in the first week of the next month, so early in a month open the last one.
  const today = todayISO();
  const month = params.month
    ? validMonth(params.month)
    : Number(today.slice(8)) <= 10
      ? shiftMonth(today.slice(0, 7), -1)
      : today.slice(0, 7);
  const branches = branchList(branch);

  const [sheets, owed, sales, activeStaff] = await Promise.all([
    prisma.payrollSheet.findMany({
      where: { month, branch: { in: [...branches] } },
      include: { lines: { include: { staff: true }, orderBy: { staff: { name: "asc" } } } },
    }),
    getOwedByStaff(),
    prisma.saleEntry.groupBy({
      by: ["staffId"],
      where: { date: monthRange(month) },
      _sum: { cashMinor: true, transferMinor: true, posMinor: true },
    }),
    prisma.staff.findMany({ where: { active: true }, select: { id: true, branch: true, startDate: true } }),
  ]);
  const soldBy = new Map(
    sales.map((s) => [s.staffId, (s._sum.cashMinor ?? 0) + (s._sum.transferMinor ?? 0) + (s._sum.posMinor ?? 0)]),
  );
  const nextMonth = monthRange(month).lt;

  const compute = (line: (typeof sheets)[number]["lines"][number]) => {
    const o = owed.get(line.staffId) ?? { loan: 0, charge: 0 };
    if (line.paidAt) {
      const loan = line.loanDeductionMinor ?? 0;
      const charge = line.chargeDeductionMinor ?? 0;
      const due = line.salaryMinor + line.extraMinor - loan - charge;
      return { loan, charge, due, stillOwed: o.loan + o.charge, balance: due - line.paidMinor };
    }
    const draft = payrollDraft(line, o);
    return { ...draft, balance: draft.due };
  };

  const selected = sheets.flatMap((s) => s.lines).find((l) => l.id === params.line);
  const current = selected ? compute(selected) : null;
  const back = `/admin/office/payroll?month=${month}`;

  return (
    <>
      <PageHeader title="Payroll" subtitle={`Salaries for ${monthLabel(month)}`}>
        <MonthPicker path="/admin/office/payroll" month={month} />
        <PrintButton />
      </PageHeader>

      {selected && current && (
        <div className="overlay print:hidden">
          <Panel title={`${selected.staff.name}: ${monthLabel(month)}`} action={<Link href={back} className={linkClass}>Close</Link>}>
            <div className="flex flex-col gap-5">
              <p className="text-sm text-[#1E1B16]">
                Salary {money(selected.salaryMinor)} + extra {money(selected.extraMinor)} − loan {money(current.loan)} − charge{" "}
                {money(current.charge)} = <strong data-testid="amount-due" className="max-lg:block max-lg:text-3xl">{money(current.due)}</strong>
                {selected.paidAt && <> · paid {money(selected.paidMinor)}, {money(current.balance)} left</>}
              </p>

              {(current.balance > 0 || !selected.paidAt) && (
                <ActionForm
                  key={`pay-${selected.id}-${selected.paidMinor}-${current.due}`}
                  action={payPayrollLine}
                  submitLabel={selected.paidAt ? "Record payment" : "Mark paid"}
                  doneHref={back}
                >
                  <input type="hidden" name="id" value={selected.id} />
                  <Field label="Amount paid (₦)">
                    <input name="paid" inputMode="decimal" defaultValue={current.balance / 100} className={inputClass} />
                  </Field>
                  <Field label="Paid by">
                    <select name="method" defaultValue={selected.method ?? "CASH"} className={inputClass}>
                      <option value="CASH">Cash</option>
                      <option value="TRANSFER">Transfer</option>
                    </select>
                  </Field>
                  <More>
                    <Field label="Date paid">
                      <input type="date" name="date" required defaultValue={today} className={inputClass} />
                    </Field>
                  </More>
                </ActionForm>
              )}

              {!selected.paidAt ? (
                <div className="border-t border-[#F0E6CF] pt-4">
                  <h3 className="mb-2 text-sm font-semibold text-[#6E6455]">Change this month&rsquo;s figures</h3>
                  <ActionForm
                    key={`adjust-${selected.id}`}
                    action={adjustPayrollLine}
                    submitLabel="Save figures"
                    buttonClass={quietButton}
                    className="grid grid-cols-2 gap-3 lg:grid-cols-4"
                  >
                    <input type="hidden" name="id" value={selected.id} />
                    <Field label="Salary (₦)">
                      <input name="salary" data-keep inputMode="decimal" defaultValue={selected.salaryMinor / 100} className={inputClass} />
                    </Field>
                    <Field label="Extra pay (₦)">
                      <input name="extra" data-keep inputMode="decimal" defaultValue={selected.extraMinor / 100} className={inputClass} />
                    </Field>
                    <Field label="Loan to take off (₦)">
                      <input
                        name="loan"
                        data-keep
                        inputMode="decimal"
                        placeholder="All of it"
                        defaultValue={selected.loanDeductionMinor === null ? "" : selected.loanDeductionMinor / 100}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Charge to take off (₦)">
                      <input
                        name="charge"
                        data-keep
                        inputMode="decimal"
                        placeholder="All of it"
                        defaultValue={selected.chargeDeductionMinor === null ? "" : selected.chargeDeductionMinor / 100}
                        className={inputClass}
                      />
                    </Field>
                  </ActionForm>
                  <div className="mt-3">
                    <DeleteButton
                      action={removePayrollLine}
                      id={selected.id}
                      label="Remove from this sheet"
                      confirmText={`Remove ${selected.staff.name} from this month's sheet?`}
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <DeleteButton
                    action={undoPayrollPayment}
                    id={selected.id}
                    label="Undo payment"
                    confirmText="Undo this payment? The loan and charge deductions are put back."
                  />
                </div>
              )}
            </div>
          </Panel>
        </div>
      )}

      {branches.map((b) => {
        const sheet = sheets.find((s) => s.branch === b);
        const missing = activeStaff.filter(
          (s) => s.branch === b && (!s.startDate || s.startDate < nextMonth) && !sheet?.lines.some((l) => l.staffId === s.id),
        ).length;
        const rows = sheet?.lines.map((l) => ({ line: l, ...compute(l) })) ?? [];
        const sum = (pick: (r: (typeof rows)[number]) => number) => rows.reduce((s, r) => s + pick(r), 0);
        const allPaid = rows.length > 0 && rows.every((r) => r.line.paidAt && r.balance <= 0);
        const buildForm = (label: string) => (
          <ActionForm action={buildPayrollSheet} submitLabel={label} className="flex print:hidden">
            <input type="hidden" name="branch" value={b} />
            <input type="hidden" name="month" value={month} />
          </ActionForm>
        );

        return (
          <Panel
            key={b}
            title={`${BRANCH_NAMES[b]} · ${monthLabel(month)}${allPaid ? " · Paid" : ""}`}
            action={rows.length > 0 && missing > 0 ? buildForm(`Add ${missing} new staff`) : undefined}
          >
            {rows.length === 0 ? (
              <div className="flex flex-col items-start gap-2">
                <Empty>No payroll sheet yet.</Empty>
                {buildForm(`Create ${BRANCH_NAMES[b]} sheet`)}
              </div>
            ) : (
              <Table
                head={["Staff", "Sales", "Salary", "Extra", "Loan", "Charge", "Amount due", "Paid", "Still owes", "Signature", ""]}
                numeric={[1, 2, 3, 4, 5, 6, 7, 8]}
                main={6}
              >
                {rows.map(({ line, ...r }) => (
                  <tr key={line.id}>
                    <Td strong><Link href={`/admin/office/staff/${line.staffId}`}>{line.staff.name}</Link></Td>
                    <Td num skip className="text-[#6E6455]">{money(soldBy.get(line.staffId) ?? 0)}</Td>
                    <Td num>{money(line.salaryMinor)}</Td>
                    <Td num skip={line.extraMinor === 0}>{money(line.extraMinor)}</Td>
                    <Td num skip={r.loan === 0}>{money(r.loan)}</Td>
                    <Td num skip={r.charge === 0}>{money(r.charge)}</Td>
                    <Td num strong>{money(r.due)}</Td>
                    <Td num skip={!line.paidAt}>
                      {line.paidAt ? money(line.paidMinor) : "—"}
                      {line.paidAt && <div className="text-xs text-[#6E6455]">{formatDay(line.paidAt)}</div>}
                      {line.paidAt && r.balance > 0 && <div className="text-xs font-bold text-[#B7202B]">{money(r.balance)} left</div>}
                    </Td>
                    <Td num skip={r.stillOwed === 0}>{money(r.stillOwed)}</Td>
                    <Td className="min-w-28" />
                    <Td cta className="text-right">
                      <Link href={`${back}&line=${line.id}`} className={`${linkClass} print:hidden`}>
                        {!line.paidAt ? "Pay" : r.balance > 0 ? "Pay rest" : "View"}
                      </Link>
                    </Td>
                  </tr>
                ))}
                <tr className="font-bold">
                  <Td strong>Total</Td>
                  <Td />
                  <Td num>{money(sum((r) => r.line.salaryMinor))}</Td>
                  <Td num skip={sum((r) => r.line.extraMinor) === 0}>{money(sum((r) => r.line.extraMinor))}</Td>
                  <Td num skip={sum((r) => r.loan) === 0}>{money(sum((r) => r.loan))}</Td>
                  <Td num skip={sum((r) => r.charge) === 0}>{money(sum((r) => r.charge))}</Td>
                  <Td num>{money(sum((r) => r.due))}</Td>
                  <Td num>{money(sum((r) => r.line.paidMinor))}</Td>
                  <Td />
                  <Td />
                  <Td />
                </tr>
              </Table>
            )}
          </Panel>
        );
      })}
    </>
  );
}
