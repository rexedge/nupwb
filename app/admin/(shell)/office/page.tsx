import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PageHeader, Stat } from "@/components/office/ui";
import { money, monthLabel, monthRange, qty, todayISO } from "@/lib/office/core";
import { branchList, branchWhere, getBranchChoice, getCash, getOwedByStaff, getStock } from "@/lib/office/data";

// The home buttons on phones: label, page, and a 24×24 line icon.
const TILES = [
  ["Pay staff", "payroll", "M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6 12h.5M17.5 12h.5"],
  ["Loans", "loans", "M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"],
  ["Purchases", "purchases", "M5 8h14l-1 13H6zM9 10V6a3 3 0 0 1 6 0v4"],
  ["Sales", "sales", "M3 20h18M6 20v-7M12 20V5M18 20v-10"],
  ["Stock", "stock", "M3 7.5 12 3l9 4.5v9L12 21l-9-4.5zM3 7.5 12 12l9-4.5M12 12v9"],
  ["Cash", "cash", "M7 19V5l10 14V5M4.5 10h15M4.5 14h15"],
  ["Staff", "staff", "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 11a3 3 0 0 0 0-6M17.5 14.5c2.2.7 3.5 2.8 3.5 5.5"],
  ["Summary", "summary", "M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"],
  ["Suppliers", "suppliers", "M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"],
] as const;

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
      <nav className="grid grid-cols-3 gap-2.5 lg:hidden" aria-label="Office pages">
        {TILES.map(([label, page, icon]) => (
          <Link
            key={page}
            href={`/admin/office/${page}`}
            className="flex h-24 flex-col items-center justify-center gap-2 rounded-xl border border-[#E0CD98] bg-[#FFFDF8] text-center text-[15px] font-semibold text-[#1E1B16] shadow-sm active:bg-[#EFE7D6]"
          >
            <svg
              viewBox="0 0 24 24"
              strokeWidth={1.7}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-8 w-8 fill-none stroke-[#0E5C34]"
              aria-hidden
            >
              <path d={icon} />
            </svg>
            {label}
          </Link>
        ))}
      </nav>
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

      <div className="hidden gap-3 lg:grid lg:grid-cols-2">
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
