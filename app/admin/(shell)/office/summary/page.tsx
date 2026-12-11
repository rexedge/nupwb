import { prisma } from "@/lib/prisma";
import { ActionForm } from "@/components/office/ActionForm";
import { PrintButton } from "@/components/office/PrintButton";
import {
  BranchField, Empty, Field, FormPanel, MonthPicker, PageHeader, Panel, Table, Td, inputClass,
} from "@/components/office/ui";
import { BRANCH_NAMES, CATEGORIES, money, monthLabel, monthRange, validMonth, type BranchId } from "@/lib/office/core";
import { branchList, getBranchChoice, getCash, getStock } from "@/lib/office/data";
import { saveBudget } from "../actions";

async function figures(branch: BranchId, month: string) {
  const date = monthRange(month);
  const [sales, bought, lines, cash, stock, repaid, budgets] = await Promise.all([
    prisma.saleEntry.aggregate({ where: { branch, date }, _sum: { cashMinor: true, transferMinor: true, posMinor: true } }),
    prisma.purchaseLine.groupBy({ by: ["category"], where: { purchase: { branch, date } }, _sum: { totalMinor: true } }),
    // Salaries count in the month they are for, even when paid in the next one.
    prisma.payrollLine.aggregate({ where: { sheet: { branch, month }, paidAt: { not: null } }, _sum: { paidMinor: true, loanDeductionMinor: true } }),
    getCash(branch, month),
    getStock(branch, month),
    prisma.staffRepayment.aggregate({ where: { date, kind: "LOAN", staff: { branch } }, _sum: { amountMinor: true } }),
    prisma.budget.findMany({ where: { branch } }),
  ]);
  const s = sales._sum;
  const spentBy = new Map(bought.map((b) => [b.category, b._sum.totalMinor ?? 0]));
  const salesTotal = (s.cashMinor ?? 0) + (s.transferMinor ?? 0) + (s.posMinor ?? 0);
  const purchases = [...spentBy.values()].reduce((a, b) => a + b, 0);
  // A loan taken off salary was salary paid early, so it is part of what salaries cost.
  const salaries = (lines._sum.paidMinor ?? 0) + (lines._sum.loanDeductionMinor ?? 0);
  return {
    branch,
    spentBy,
    budgets,
    row: {
      sales: salesTotal,
      purchases,
      salaries,
      result: salesTotal - purchases - salaries,
      received: cash.received,
      atHand: cash.atHand,
      loansGiven: cash.loansGiven,
      loansRepaid: repaid._sum.amountMinor ?? 0,
      stockValue: stock.reduce((sum, i) => sum + i.valueMinor, 0),
    },
  };
}

const ROWS = [
  ["sales", "Sales"],
  ["purchases", "Purchases and expenses"],
  ["salaries", "Salaries (paid, plus loans taken off)"],
  ["result", "Result: sales − purchases − salaries"],
  ["received", "Cash received from the boss"],
  ["atHand", "Cash at hand at month end"],
  ["loansGiven", "Staff loans given out"],
  ["loansRepaid", "Staff loans repaid"],
  ["stockValue", "Stock value at month end"],
] as const;

export default async function SummaryPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const [params, branch] = await Promise.all([searchParams, getBranchChoice()]);
  const month = validMonth(params.month);
  const data = await Promise.all(branchList(branch).map((b) => figures(b, month)));
  const both = data.length > 1;
  const head = ["", ...data.map((d) => BRANCH_NAMES[d.branch]), ...(both ? ["Both"] : [])];

  return (
    <>
      <PageHeader title="Monthly summary" subtitle={monthLabel(month)}>
        <MonthPicker path="/admin/office/summary" month={month} />
        <PrintButton />
      </PageHeader>

      <Panel>
        <Table head={head} numeric={head.map((_, i) => i).slice(1)} fit>
          {ROWS.map(([key, label]) => {
            const values = data.map((d) => d.row[key]);
            const all = both ? [...values, values.reduce((a, b) => a + b, 0)] : values;
            const strong = key === "result";
            return (
              <tr key={key}>
                <Td strong={strong}>{label}</Td>
                {all.map((v, i) => (
                  <Td key={i} num strong={strong} className={strong && v < 0 ? "text-[#B7202B]" : ""}>{money(v)}</Td>
                ))}
              </tr>
            );
          })}
        </Table>
      </Panel>

      <FormPanel title="+ Set a monthly budget">
        <ActionForm action={saveBudget} submitLabel="Save budget">
          <BranchField chosen={branch} />
          <Field label="Category">
            <select name="category" className={inputClass}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Monthly limit (₦, 0 removes it)">
            <input name="amount" required inputMode="decimal" className={inputClass} />
          </Field>
        </ActionForm>
      </FormPanel>

      {data.map((d) => (
        <Panel key={d.branch} title={`${BRANCH_NAMES[d.branch]} budget`}>
          {d.budgets.length === 0 ? (
            <Empty>No budget set.</Empty>
          ) : (
            <Table head={["Category", "Budget", "Spent", "Remaining"]} numeric={[1, 2, 3]} main={3}>
              {d.budgets.map((b) => {
                const spent = d.spentBy.get(b.category) ?? 0;
                const left = b.amountMinor - spent;
                return (
                  <tr key={b.id}>
                    <Td strong>{b.category}</Td>
                    <Td num>{money(b.amountMinor)}</Td>
                    <Td num>{money(spent)}</Td>
                    <Td num strong className={left < 0 ? "text-[#B7202B]" : ""}>{left < 0 ? `${money(-left)} over` : money(left)}</Td>
                  </tr>
                );
              })}
            </Table>
          )}
        </Panel>
      ))}
    </>
  );
}
