import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ActionForm } from "@/components/office/ActionForm";
import { DeleteButton } from "@/components/office/DeleteButton";
import { PrintButton } from "@/components/office/PrintButton";
import {
  BranchField, Empty, Field, FormPanel, More, MonthPicker, PageHeader, Panel, Table, Td, inputClass, linkClass,
} from "@/components/office/ui";
import { BRANCH_NAMES, formatDay, isoDay, money, monthRange, todayISO, validMonth } from "@/lib/office/core";
import { branchList, branchWhere, getBranchChoice, getCash } from "@/lib/office/data";
import { deleteReceipt, saveReceipt } from "../actions";

export default async function CashPage({ searchParams }: { searchParams: Promise<{ month?: string; edit?: string }> }) {
  const [params, branch] = await Promise.all([searchParams, getBranchChoice()]);
  const month = validMonth(params.month);
  const branches = branchList(branch);
  const [receipts, editing, cash] = await Promise.all([
    prisma.cashReceipt.findMany({
      where: { ...branchWhere(branch), date: monthRange(month) },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    params.edit ? prisma.cashReceipt.findUnique({ where: { id: params.edit } }) : null,
    Promise.all(branches.map((b) => getCash(b, month))),
  ]);

  const rows = [
    ["Brought forward from last month", "broughtForward", 1],
    ["Received from the boss", "received", 1],
    ["Spent on purchases", "spent", -1],
    ["Loans given to staff", "loansGiven", -1],
    ["Repaid by staff in cash", "repaidInCash", 1],
  ] as const;

  return (
    <>
      <PageHeader title="Expense cash">
        <MonthPicker path="/admin/office/cash" month={month} />
        <PrintButton />
      </PageHeader>

      <FormPanel title={editing ? "Edit cash received" : "+ Cash received"} open={Boolean(editing)} primary cancelHref={`/admin/office/cash?month=${month}`}>
        <ActionForm
          key={editing?.id ?? "new"}
          action={saveReceipt}
          submitLabel={editing ? "Save changes" : "Save"}
          doneHref={editing ? `/admin/office/cash?month=${month}` : undefined}
        >
          <input type="hidden" name="id" value={editing?.id ?? ""} />
          <BranchField chosen={branch} edit={editing?.branch} />
          <Field label="Amount (₦)">
            <input name="amount" required inputMode="decimal" defaultValue={editing ? editing.amountMinor / 100 : ""} className={inputClass} />
          </Field>
          <More open={Boolean(editing)}>
            <Field label="Date">
              <input type="date" name="date" required data-keep defaultValue={editing ? isoDay(editing.date) : todayISO()} className={inputClass} />
            </Field>
            <Field label="Given by">
              <input name="givenBy" defaultValue={editing?.givenBy ?? ""} className={inputClass} />
            </Field>
            <Field label="Note">
              <input name="note" defaultValue={editing?.note ?? ""} className={inputClass} />
            </Field>
          </More>
        </ActionForm>
      </FormPanel>

      <Panel title="Cash at hand">
        <Table head={["", ...branches.map((b) => BRANCH_NAMES[b])]} numeric={branches.map((_, i) => i + 1)} fit>
          {rows.map(([label, key, sign]) => (
            <tr key={key}>
              <Td>{label}</Td>
              {cash.map((c, i) => (
                <Td key={branches[i]} num>{money(sign * c[key] || 0)}</Td>
              ))}
            </tr>
          ))}
          <tr>
            <Td strong>Cash at hand</Td>
            {cash.map((c, i) => (
              <Td key={branches[i]} num strong className={c.atHand < 0 ? "text-[#B7202B]" : ""}>{money(c.atHand)}</Td>
            ))}
          </tr>
        </Table>
        {cash.some((c) => c.atHand < 0) && (
          <p className="mt-2 text-sm text-[#B7202B]">
            A negative figure means more was spent than recorded as received. Check for cash not yet entered.
          </p>
        )}
      </Panel>

      <Panel title="Cash received this month">
        {receipts.length === 0 ? (
          <Empty>Nothing recorded.</Empty>
        ) : (
          <Table head={["Date", "Branch", "Given by", "Note", "Amount", ""]} numeric={[4]} main={4}>
            {receipts.map((r) => (
              <tr key={r.id}>
                <Td>{formatDay(r.date)}</Td>
                <Td skip={branch !== "ALL"}>{BRANCH_NAMES[r.branch]}</Td>
                <Td>{r.givenBy}</Td>
                <Td>{r.note}</Td>
                <Td num strong>{money(r.amountMinor)}</Td>
                <Td className="text-right">
                  <span className="inline-flex gap-3">
                    <Link href={`/admin/office/cash?month=${month}&edit=${r.id}`} className={`${linkClass} print:hidden`}>Edit</Link>
                    <DeleteButton action={deleteReceipt} id={r.id} confirmText="Delete this entry?" />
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
