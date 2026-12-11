import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { DeleteButton } from "@/components/office/DeleteButton";
import { PrintButton } from "@/components/office/PrintButton";
import { Empty, PageHeader, Panel, Stat, Table, Td, linkClass, quietButton } from "@/components/office/ui";
import { BRANCH_NAMES, formatDay, money, monthLabel } from "@/lib/office/core";
import { deleteDebt, deleteRepayment, deleteStaff } from "../../actions";

export default async function StaffDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const staff = await prisma.staff.findUnique({
    where: { id },
    include: {
      debts: true,
      repayments: true,
      payrollLines: { include: { sheet: true }, orderBy: { sheet: { month: "desc" } } },
      _count: { select: { sales: true } },
    },
  });
  if (!staff) notFound();

  const entries = [
    ...staff.debts.map((d) => ({
      id: d.id,
      date: d.date,
      createdAt: d.createdAt,
      change: d.amountMinor,
      kind: d.kind,
      label: `${d.kind === "LOAN" ? "Loan" : "Charge"}${d.note ? `: ${d.note}` : ""}`,
      debt: true,
      fromPayroll: false,
    })),
    ...staff.repayments.map((r) => ({
      id: r.id,
      date: r.date,
      createdAt: r.createdAt,
      change: -r.amountMinor,
      kind: r.kind,
      label: `${r.source === "PAYROLL" ? "Taken off salary" : "Repaid in cash"} (${r.kind === "LOAN" ? "loan" : "charge"})`,
      debt: false,
      fromPayroll: r.source === "PAYROLL",
    })),
  ].sort((a, b) => +a.date - +b.date || +a.createdAt - +b.createdAt);

  const ledger = entries.map((e, i) => ({ ...e, after: entries.slice(0, i + 1).reduce((s, x) => s + x.change, 0) }));
  const total = (kind: string) => entries.filter((e) => e.kind === kind).reduce((s, e) => s + e.change, 0);
  const noRecords = !entries.length && !staff.payrollLines.length && !staff._count.sales;

  return (
    <>
      <PageHeader
        title={staff.name}
        subtitle={[BRANCH_NAMES[staff.branch], staff.role, staff.phone, !staff.active && "Left"].filter(Boolean).join(" · ")}
      >
        <PrintButton />
        <Link href={`/admin/office/staff?edit=${staff.id}`} className={`${quietButton} print:hidden`}>Edit</Link>
        {noRecords && <DeleteButton action={deleteStaff} id={staff.id} confirmText={`Delete ${staff.name}?`} />}
      </PageHeader>

      <div className="grid grid-cols-3 gap-2 lg:gap-3">
        <Stat label="Monthly salary" value={money(staff.salaryMinor)} />
        <Stat label="Loans owed" value={money(total("LOAN"))} />
        <Stat label="Charges owed" value={money(total("CHARGE"))} />
      </div>

      <Panel
        title="Loans, charges and repayments"
        action={<Link href="/admin/office/loans" className={`${linkClass} print:hidden`}>Record one</Link>}
      >
        {ledger.length === 0 ? (
          <Empty>Nothing recorded.</Empty>
        ) : (
          <Table head={["Date", "Entry", "Amount", "Owed after", ""]} numeric={[2, 3]} title={1} main={2}>
            {ledger.map((e) => (
              <tr key={e.id}>
                <Td>{formatDay(e.date)}</Td>
                <Td>{e.label}</Td>
                <Td num>{money(e.change)}</Td>
                <Td num strong>{money(e.after)}</Td>
                <Td className="text-right">
                  {e.debt ? (
                    <span className="inline-flex gap-3">
                      <Link
                        href={`/admin/office/loans?month=${e.date.toISOString().slice(0, 7)}&edit=${e.id}`}
                        className={`${linkClass} print:hidden`}
                      >
                        Edit
                      </Link>
                      <DeleteButton action={deleteDebt} id={e.id} confirmText="Delete this entry?" />
                    </span>
                  ) : e.fromPayroll ? null : (
                    <DeleteButton action={deleteRepayment} id={e.id} confirmText="Delete this repayment?" />
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>

      <Panel title="Payslips">
        {staff.payrollLines.length === 0 ? (
          <Empty>Not on a payroll sheet yet.</Empty>
        ) : (
          <Table head={["Month", "Salary", "Extra", "Loan", "Charge", "Paid", "Paid on"]} numeric={[1, 2, 3, 4, 5]} main={5}>
            {staff.payrollLines.map((l) => (
              <tr key={l.id}>
                <Td strong>
                  <Link href={`/admin/office/payroll?month=${l.sheet.month}`}>{monthLabel(l.sheet.month)}</Link>
                </Td>
                <Td num>{money(l.salaryMinor)}</Td>
                <Td num>{money(l.extraMinor)}</Td>
                <Td num>{l.paidAt ? money(l.loanDeductionMinor ?? 0) : "—"}</Td>
                <Td num>{l.paidAt ? money(l.chargeDeductionMinor ?? 0) : "—"}</Td>
                <Td num>{l.paidAt ? money(l.paidMinor) : "—"}</Td>
                <Td>{l.paidAt ? formatDay(l.paidAt) : "Not paid"}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </>
  );
}
