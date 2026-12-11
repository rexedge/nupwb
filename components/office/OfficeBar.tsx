"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BRANCHES, BRANCH_COOKIE, BRANCH_NAMES, type BranchChoice } from "@/lib/office/core";

const TABS = [
  ["Home", ""], ["Staff", "/staff"], ["Loans", "/loans"], ["Payroll", "/payroll"], ["Purchases", "/purchases"],
  ["Cash", "/cash"], ["Stock", "/stock"], ["Sales", "/sales"], ["Summary", "/summary"], ["Suppliers", "/suppliers"],
];

function remember(branch: BranchChoice) {
  document.cookie = `${BRANCH_COOKIE}=${branch}; path=/admin; max-age=31536000; samesite=lax`;
}

export function OfficeBar({ branch }: { branch: BranchChoice }) {
  const pathname = usePathname();
  const month = useSearchParams().get("month");
  const router = useRouter();

  function choose(next: BranchChoice) {
    remember(next);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3 border-b border-[#E0CD98] bg-[#FBF6EC] px-4 pt-3 max-lg:pb-3 lg:px-8 print:hidden">
      <div className="flex items-center justify-between gap-2">
        {/* Phones have no room for ten tabs: every page goes back to the home buttons instead. */}
        {pathname !== "/admin/office" && (
          <Link href="/admin/office" className="flex min-h-10 items-center text-base font-semibold text-[#0E5C34] lg:hidden">
            ‹ Back
          </Link>
        )}
        <div className="inline-flex rounded-full bg-[#EFE7D6] p-1" role="group" aria-label="Branch">
          {[...BRANCHES, "ALL" as const].map((b) => (
            <button
              key={b}
              type="button"
              aria-pressed={branch === b}
              onClick={() => choose(b)}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold lg:px-4 ${
                branch === b ? "bg-[#0E5C34] text-[#FBF6EC]" : "text-[#6E6455]"
              }`}
            >
              {b === "ALL" ? "Both" : BRANCH_NAMES[b]}
            </button>
          ))}
        </div>
      </div>
      <nav className="hidden gap-1 overflow-x-auto lg:flex" aria-label="Back office">
        {TABS.map(([label, path]) => {
          const href = `/admin/office${path}`;
          const active = path ? pathname.startsWith(href) : pathname === href;
          return (
            <Link
              key={label}
              href={month ? `${href}?month=${month}` : href}
              className={`whitespace-nowrap border-b-[3px] px-3 py-2 text-sm font-semibold ${
                active ? "border-[#D4A32C] text-[#0E5C34]" : "border-transparent text-[#6E6455]"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
