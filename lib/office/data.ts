// Read side of the back office. Every balance here is derived from records.
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { BRANCH_COOKIE, BRANCHES, monthRange, type BranchChoice, type BranchId, type Owed } from "./core";

export async function getBranchChoice(): Promise<BranchChoice> {
  const value = (await cookies()).get(BRANCH_COOKIE)?.value;
  return BRANCHES.includes(value as BranchId) ? (value as BranchId) : "ALL";
}

export function branchWhere(choice: BranchChoice): { branch?: BranchId } {
  return choice === "ALL" ? {} : { branch: choice };
}

export function branchList(choice: BranchChoice): readonly BranchId[] {
  return choice === "ALL" ? BRANCHES : [choice];
}

/** Outstanding loan and charge balance per staff id. */
export async function getOwedByStaff(): Promise<Map<string, Owed>> {
  const [debts, repaid] = await Promise.all([
    prisma.staffDebt.groupBy({ by: ["staffId", "kind"], _sum: { amountMinor: true } }),
    prisma.staffRepayment.groupBy({ by: ["staffId", "kind"], _sum: { amountMinor: true } }),
  ]);
  const owed = new Map<string, Owed>();
  const add = (staffId: string, kind: "LOAN" | "CHARGE", amount: number) => {
    const row = owed.get(staffId) ?? { loan: 0, charge: 0 };
    row[kind === "LOAN" ? "loan" : "charge"] += amount;
    owed.set(staffId, row);
  };
  for (const d of debts) add(d.staffId, d.kind, d._sum.amountMinor ?? 0);
  for (const r of repaid) add(r.staffId, r.kind, -(r._sum.amountMinor ?? 0));
  return owed;
}

export type CashPosition = {
  broughtForward: number;
  received: number;
  spent: number;
  loansGiven: number;
  repaidInCash: number;
  atHand: number;
};

/**
 * The manager's expense cash for one branch in one month:
 * brought forward + received − cash purchases − loans given + cash repayments.
 */
export async function getCash(branch: BranchId, month: string): Promise<CashPosition> {
  const range = monthRange(month);
  const flows = async (date: { gte?: Date; lt: Date }) => {
    const [received, spent, loans, repaid] = await Promise.all([
      prisma.cashReceipt.aggregate({ where: { branch, date }, _sum: { amountMinor: true } }),
      prisma.purchaseLine.aggregate({
        where: { purchase: { branch, date, paidBy: "CASH" } },
        _sum: { totalMinor: true },
      }),
      prisma.staffDebt.aggregate({
        where: { kind: "LOAN", date, staff: { branch } },
        _sum: { amountMinor: true },
      }),
      prisma.staffRepayment.aggregate({
        where: { source: "CASH", date, staff: { branch } },
        _sum: { amountMinor: true },
      }),
    ]);
    return {
      received: received._sum.amountMinor ?? 0,
      spent: spent._sum.totalMinor ?? 0,
      loansGiven: loans._sum.amountMinor ?? 0,
      repaidInCash: repaid._sum.amountMinor ?? 0,
    };
  };
  const [before, during] = await Promise.all([flows({ lt: range.gte }), flows(range)]);
  const net = (f: typeof during) => f.received - f.spent - f.loansGiven + f.repaidInCash;
  const broughtForward = net(before);
  return { ...during, broughtForward, atHand: broughtForward + net(during) };
}

export type StockRow = {
  id: string;
  branch: BranchId;
  name: string;
  unit: string;
  category: string;
  lowLevel: number | null;
  inStore: number;
  boughtThisMonth: number;
  usedThisMonth: number;
  valueMinor: number;
  low: boolean;
};

/** Stock in store as at the end of `month`, with that month's bought/used totals. Low items first. */
export async function getStock(choice: BranchChoice, month: string): Promise<StockRow[]> {
  const range = monthRange(month);
  const items = await prisma.stockItem.findMany({
    where: branchWhere(choice),
    include: {
      movements: { where: { date: { lt: range.lt } }, select: { delta: true, type: true, date: true } },
      purchaseLines: {
        where: { purchase: { date: { lt: range.lt } } },
        select: { quantity: true, unitPriceMinor: true, purchase: { select: { date: true, createdAt: true } } },
      },
    },
    orderBy: [{ name: "asc" }],
  });

  const round = (n: number) => Math.round(n * 1000) / 1000;
  return items
    .map((item) => {
      const bought = item.purchaseLines.reduce((s, l) => s + l.quantity, 0);
      const inStore = round(bought + item.movements.reduce((s, m) => s + m.delta, 0));
      const latest = [...item.purchaseLines].sort(
        (a, b) => +b.purchase.date - +a.purchase.date || +b.purchase.createdAt - +a.purchase.createdAt,
      )[0];
      return {
        id: item.id,
        branch: item.branch,
        name: item.name,
        unit: item.unit,
        category: item.category,
        lowLevel: item.lowLevel,
        inStore,
        boughtThisMonth: round(
          item.purchaseLines.filter((l) => l.purchase.date >= range.gte).reduce((s, l) => s + l.quantity, 0),
        ),
        usedThisMonth: round(
          -item.movements.filter((m) => m.type === "USED" && m.date >= range.gte).reduce((s, m) => s + m.delta, 0),
        ),
        valueMinor: latest ? Math.round(Math.max(0, inStore) * latest.unitPriceMinor) : 0,
        low: item.lowLevel !== null && inStore < item.lowLevel,
      };
    })
    .sort((a, b) => Number(b.low) - Number(a.low));
}
