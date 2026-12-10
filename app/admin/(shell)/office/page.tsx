import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PageHeader, Stat } from "@/components/office/ui";
import { money, monthLabel, monthRange, qty, todayISO } from "@/lib/office/core";
import { branchList, branchWhere, getBranchChoice, getCash, getOwedByStaff, getStock } from "@/lib/office/data";

export default async function OfficeHomePage() {
  const branch = await getBranchChoice();
  const month = todayISO().slice(0, 7);
  const date = monthRange(month);
  const where = branchWhere(branch);
  const [staff, owed, cash, stock, sales, bought] = await Promise.all([
    prisma.staff.findMany({ where, select: { id: true } }),
    getOwedByStaff(),
    Promise.all(branchList(branch).map((b) => getCash(b, month))),
    getStock(branch, month),
    prisma.saleEntry.aggregate({ where: { ...where, date }, _sum: { cashMinor: true, transferMinor: true, posMinor: true } }),
    prisma.purchaseLine.aggregate({ where: { purchase: { ...where, date } }, _sum: { totalMinor: true } }),
  ]);

  const owedTotal = staff.reduce((sum, s) => sum + (owed.get(s.id)?.loan ?? 0) + (owed.get(s.id)?.charge ?? 0), 0);
  const atHand = cash.reduce((sum, c) => sum + c.atHand, 0);
  const low = stock.filter((s) => s.low);
  const s = sales._sum;

  return (
    <>
      <PageHeader title="Back office" subtitle={monthLabel(month)} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Sales this month" value={money((s.cashMinor ?? 0) + (s.transferMinor ?? 0) + (s.posMinor ?? 0))} />
        <Stat label="Purchases this month" value={money(bought._sum.totalMinor ?? 0)} />
        <Stat label="Expense cash at hand" value={money(atHand)} tone={atHand < 0 ? "bad" : undefined} />
        <Stat label="Owed by staff" value={money(owedTotal)} />
      </div>

      {low.length > 0 && (
        <Link href="/admin/office/stock" className="rounded-lg border border-[#B7202B]/40 bg-[#B7202B]/5 p-4 text-sm text-[#1E1B16]">
          <strong className="text-[#B7202B]">Running low:</strong>{" "}
          {low.map((i) => `${i.name} (${qty(i.inStore)} ${i.unit})`).join(", ")}
        </Link>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {[
          ["Record a purchase", "/admin/office/purchases"],
          ["Record today's sales", "/admin/office/sales"],
          ["Record a loan or charge", "/admin/office/loans"],
          ["Cash received from the boss", "/admin/office/cash"],
          ["Pay salaries", "/admin/office/payroll"],
          ["Use or count stock", "/admin/office/stock"],
        ].map(([label, href]) => (
          <Link
            key={href}
            href={href}
            className="flex items-center justify-between rounded-lg border border-[#E0CD98] bg-[#FFFDF8] px-5 py-4 text-[17px] font-semibold text-[#1E1B16] shadow-sm hover:border-[#D4A32C]"
          >
            {label}
            <span className="text-[#6E6455]">→</span>
          </Link>
        ))}
      </div>
    </>
  );
}
