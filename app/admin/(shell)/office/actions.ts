"use server";

import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/app/generated/prisma/client";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import {
  BRANCHES, CATEGORIES, MAX_MINOR, isoDay, lineTotal, money, parseNaira, payrollDraft, qty, shiftMonth, validMonth,
  type BranchId, type Owed,
} from "@/lib/office/core";

export type FormState = { error: string | null; savedAt: number };

class FormError extends Error {}

/** Server actions are reachable by direct POST, so every one checks the session itself. */
async function run(work: () => Promise<void>): Promise<FormState> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!verifySessionToken(token)) redirect("/admin/login");
  try {
    await work();
  } catch (e) {
    if (e instanceof FormError) return { error: e.message, savedAt: 0 };
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === "P2002") return { error: "That name is already used.", savedAt: 0 };
      if (e.code === "P2003") return { error: "This has records linked to it, so it can't be deleted.", savedAt: 0 };
      if (e.code === "P2025" || e.code === "P2034") {
        return { error: "This record just changed. Reload the page and try again.", savedAt: 0 };
      }
    }
    throw e;
  }
  refresh();
  return { error: null, savedAt: Date.now() };
}

// --- Form readers ------------------------------------------------------------

function text(fd: FormData, key: string): string {
  return String(fd.get(key) ?? "").trim();
}

function required(fd: FormData, key: string, label: string): string {
  const value = text(fd, key);
  if (!value) throw new FormError(`${label} is required.`);
  return value;
}

function amount(fd: FormData, key: string, label: string): number | null {
  const value = parseNaira(text(fd, key));
  if (value === null) return null;
  if (Number.isNaN(value)) throw new FormError(`${label} must be an amount, like 50000.`);
  if (value > MAX_MINOR) throw new FormError(`${label} is too large (limit ${money(MAX_MINOR)}).`);
  return value;
}

function positiveAmount(fd: FormData, key: string, label: string): number {
  const value = amount(fd, key, label);
  if (!value) throw new FormError(`${label} is required.`);
  return value;
}

function day(fd: FormData, key = "date"): Date {
  const value = text(fd, key);
  const date = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(+date) || isoDay(date) !== value) {
    throw new FormError("Enter a valid date.");
  }
  return date;
}

function branchOf(fd: FormData): BranchId {
  const value = text(fd, "branch") as BranchId;
  if (!BRANCHES.includes(value)) throw new FormError("Choose a branch.");
  return value;
}

function oneOf<T extends string>(value: string, allowed: readonly T[], label: string): T {
  if (!allowed.includes(value as T)) throw new FormError(`Choose ${label}.`);
  return value as T;
}

function quantity(raw: string, label: string, allowZero = false): number {
  const value = Number(raw.replace(/,/g, ""));
  if (!raw.trim() || !Number.isFinite(value) || value < 0 || (!allowZero && value === 0) || value > 1_000_000) {
    throw new FormError(`${label} must be a number${allowZero ? "" : " above zero"}.`);
  }
  return value;
}

type Tx = Prisma.TransactionClient;
const serializable = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable };

async function owedBy(tx: Tx, staffId: string): Promise<Owed> {
  const [debts, repaid] = await Promise.all([
    tx.staffDebt.groupBy({ by: ["kind"], where: { staffId }, _sum: { amountMinor: true } }),
    tx.staffRepayment.groupBy({ by: ["kind"], where: { staffId }, _sum: { amountMinor: true } }),
  ]);
  const total = (rows: typeof debts, kind: string) => rows.find((r) => r.kind === kind)?._sum.amountMinor ?? 0;
  return {
    loan: total(debts, "LOAN") - total(repaid as typeof debts, "LOAN"),
    charge: total(debts, "CHARGE") - total(repaid as typeof debts, "CHARGE"),
  };
}

/** A debt can't be removed or shrunk below what has already been paid back against it. */
async function assertNotOverRepaid(tx: Tx, staffId: string) {
  const owed = await owedBy(tx, staffId);
  if (owed.loan < 0 || owed.charge < 0) {
    throw new FormError("Part of this has already been paid back. Undo that payment first.");
  }
}

// --- Staff -------------------------------------------------------------------

export async function saveStaff(_prev: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = text(fd, "id");
    const data = {
      name: required(fd, "name", "Name"),
      branch: branchOf(fd),
      role: text(fd, "role") || null,
      phone: text(fd, "phone") || null,
      salaryMinor: positiveAmount(fd, "salary", "Monthly salary"),
      startDate: text(fd, "startDate") ? day(fd, "startDate") : null,
      active: text(fd, "status") !== "left",
    };
    if (id) await prisma.staff.update({ where: { id }, data });
    else await prisma.staff.create({ data });
  });
}

export async function deleteStaff(id: string): Promise<FormState> {
  return run(async () => {
    await prisma.staff.delete({ where: { id } });
    // Their own page no longer exists, so refreshing it would show "not found".
    redirect("/admin/office/staff");
  });
}

// --- Loans, charges, repayments ----------------------------------------------

export async function saveDebt(_prev: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = text(fd, "id");
    const data = {
      staffId: required(fd, "staffId", "Staff"),
      kind: oneOf(text(fd, "kind"), ["LOAN", "CHARGE"] as const, "loan or charge"),
      amountMinor: positiveAmount(fd, "amount", "Amount"),
      date: day(fd),
      note: text(fd, "note") || null,
    };
    if (data.kind === "CHARGE" && !data.note) throw new FormError("Write the reason for the charge.");
    await prisma.$transaction(async (tx) => {
      if (!id) {
        await tx.staffDebt.create({ data });
        return;
      }
      const before = await tx.staffDebt.findUniqueOrThrow({ where: { id } });
      await tx.staffDebt.update({ where: { id }, data });
      await assertNotOverRepaid(tx, before.staffId);
    }, serializable);
  });
}

export async function deleteDebt(id: string): Promise<FormState> {
  return run(async () => {
    await prisma.$transaction(async (tx) => {
      const debt = await tx.staffDebt.delete({ where: { id } });
      await assertNotOverRepaid(tx, debt.staffId);
    }, serializable);
  });
}

export async function saveRepayment(_prev: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const staffId = required(fd, "staffId", "Staff");
    const kind = oneOf(text(fd, "kind"), ["LOAN", "CHARGE"] as const, "loan or charge");
    const amountMinor = positiveAmount(fd, "amount", "Amount");
    const date = day(fd);
    await prisma.$transaction(async (tx) => {
      const owed = await owedBy(tx, staffId);
      const balance = kind === "LOAN" ? owed.loan : owed.charge;
      if (amountMinor > balance) {
        throw new FormError(`Only ${money(balance)} is owed in ${kind === "LOAN" ? "loans" : "charges"}.`);
      }
      await tx.staffRepayment.create({ data: { staffId, kind, amountMinor, date, source: "CASH" } });
    }, serializable);
  });
}

export async function deleteRepayment(id: string): Promise<FormState> {
  return run(async () => {
    await prisma.staffRepayment.delete({ where: { id, source: "CASH" } });
  });
}

// --- Payroll -----------------------------------------------------------------

/** Creates the sheet, or adds any active staff who aren't on it yet. */
export async function buildPayrollSheet(_prev: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const branch = branchOf(fd);
    const month = validMonth(text(fd, "month"));
    const nextMonth = new Date(`${shiftMonth(month, 1)}-01T00:00:00Z`);
    const staff = await prisma.staff.findMany({
      where: { branch, active: true, OR: [{ startDate: null }, { startDate: { lt: nextMonth } }] },
    });
    if (staff.length === 0) throw new FormError("Add this branch's staff first.");
    const sheet = await prisma.payrollSheet.upsert({
      where: { branch_month: { branch, month } },
      update: {},
      create: { branch, month },
    });
    await prisma.payrollLine.createMany({
      data: staff.map((s) => ({ sheetId: sheet.id, staffId: s.id, salaryMinor: s.salaryMinor })),
      skipDuplicates: true,
    });
  });
}

export async function adjustPayrollLine(_prev: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = required(fd, "id", "Line");
    await prisma.payrollLine.update({
      where: { id, paidAt: null },
      data: {
        salaryMinor: positiveAmount(fd, "salary", "Salary"),
        extraMinor: amount(fd, "extra", "Extra pay") ?? 0,
        loanDeductionMinor: amount(fd, "loan", "Loan deduction"),
        chargeDeductionMinor: amount(fd, "charge", "Charge deduction"),
      },
    });
  });
}

/**
 * Records money paid to a staff member. The first payment fixes the deductions and writes them as
 * repayments; later payments only add to the amount paid.
 */
export async function payPayrollLine(_prev: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = required(fd, "id", "Line");
    const typed = amount(fd, "paid", "Amount paid");
    const date = day(fd);
    const method = oneOf(text(fd, "method"), ["CASH", "TRANSFER"] as const, "cash or transfer");
    await prisma.$transaction(async (tx) => {
      const line = await tx.payrollLine.findUniqueOrThrow({ where: { id } });
      const first = !line.paidAt;
      const deductions = first
        ? payrollDraft(line, await owedBy(tx, line.staffId))
        : { loan: line.loanDeductionMinor ?? 0, charge: line.chargeDeductionMinor ?? 0 };
      const due = line.salaryMinor + line.extraMinor - deductions.loan - deductions.charge;
      const remaining = due - line.paidMinor;
      if (!first && remaining <= 0) throw new FormError("This salary is already fully paid.");
      const paying = typed ?? remaining;
      if (paying > remaining) throw new FormError(`Only ${money(remaining)} is left to pay.`);

      await tx.payrollLine.update({
        where: { id },
        data: {
          loanDeductionMinor: deductions.loan,
          chargeDeductionMinor: deductions.charge,
          paidMinor: line.paidMinor + paying,
          paidAt: date,
          method,
        },
      });
      if (first) {
        const rows = ([["LOAN", deductions.loan], ["CHARGE", deductions.charge]] as const)
          .filter(([, value]) => value > 0)
          .map(([kind, value]) => ({
            staffId: line.staffId, kind, amountMinor: value, date, source: "PAYROLL" as const, payrollLineId: id,
          }));
        await tx.staffRepayment.createMany({ data: rows });
      }
    }, serializable);
  });
}

export async function undoPayrollPayment(id: string): Promise<FormState> {
  return run(async () => {
    await prisma.$transaction([
      prisma.staffRepayment.deleteMany({ where: { payrollLineId: id } }),
      prisma.payrollLine.update({
        where: { id },
        data: { paidMinor: 0, paidAt: null, method: null, loanDeductionMinor: null, chargeDeductionMinor: null },
      }),
    ]);
  });
}

export async function removePayrollLine(id: string): Promise<FormState> {
  return run(async () => {
    await prisma.payrollLine.delete({ where: { id, paidAt: null } });
  });
}

// --- Purchases, cash, suppliers ----------------------------------------------

type RawLine = {
  item?: string; category?: string; quantity?: string; unit?: string; price?: string; stock?: boolean;
};

export async function savePurchase(_prev: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = text(fd, "id");
    const branch = branchOf(fd);
    const header = {
      branch,
      date: day(fd),
      place: text(fd, "place") || null,
      supplierId: text(fd, "supplierId") || null,
      paidBy: oneOf(text(fd, "paidBy"), ["CASH", "TRANSFER", "POS"] as const, "how it was paid"),
      note: text(fd, "note") || null,
    };

    let raw: RawLine[];
    try {
      raw = JSON.parse(text(fd, "lines"));
    } catch {
      throw new FormError("Add at least one item.");
    }
    const filled = (Array.isArray(raw) ? raw : []).filter((l) => l.item?.trim() || l.price?.trim());
    if (filled.length === 0) throw new FormError("Add at least one item.");

    const lines = filled.map((l, position) => {
      const item = l.item?.trim();
      if (!item) throw new FormError(`Line ${position + 1}: write the item.`);
      const count = quantity(l.quantity ?? "", `${item}: quantity`);
      const unitPriceMinor = parseNaira(l.price ?? "");
      if (!unitPriceMinor || Number.isNaN(unitPriceMinor)) throw new FormError(`${item}: enter the unit price.`);
      const totalMinor = lineTotal(count, unitPriceMinor);
      if (totalMinor > MAX_MINOR) throw new FormError(`${item}: the total is too large.`);
      return {
        item,
        category: oneOf(l.category ?? "", CATEGORIES, "a category"),
        quantity: count,
        unit: l.unit?.trim() || "piece",
        unitPriceMinor,
        totalMinor,
        position,
        keepInStock: Boolean(l.stock),
      };
    });

    await prisma.$transaction(async (tx) => {
      const data = [];
      for (const { keepInStock, ...line } of lines) {
        let stockItemId: string | null = null;
        if (keepInStock) {
          const found =
            (await tx.stockItem.findFirst({
              where: { branch, name: { equals: line.item, mode: "insensitive" } },
            })) ??
            (await tx.stockItem.create({
              data: { branch, name: line.item, unit: line.unit, category: line.category },
            }));
          if (found.unit.toLowerCase() !== line.unit.toLowerCase()) {
            throw new FormError(
              `${found.name} is counted in "${found.unit}" in stock. Enter it in that unit, or untick "keep in stock".`,
            );
          }
          stockItemId = found.id;
        }
        data.push({ ...line, stockItemId });
      }
      if (id) {
        await tx.purchaseLine.deleteMany({ where: { purchaseId: id } });
        await tx.purchase.update({ where: { id }, data: { ...header, lines: { create: data } } });
      } else {
        await tx.purchase.create({ data: { ...header, lines: { create: data } } });
      }
    });
  });
}

export async function deletePurchase(id: string): Promise<FormState> {
  return run(async () => {
    await prisma.purchase.delete({ where: { id } });
  });
}

export async function saveReceipt(_prev: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = text(fd, "id");
    const data = {
      branch: branchOf(fd),
      date: day(fd),
      amountMinor: positiveAmount(fd, "amount", "Amount"),
      givenBy: text(fd, "givenBy") || null,
      note: text(fd, "note") || null,
    };
    if (id) await prisma.cashReceipt.update({ where: { id }, data });
    else await prisma.cashReceipt.create({ data });
  });
}

export async function deleteReceipt(id: string): Promise<FormState> {
  return run(async () => {
    await prisma.cashReceipt.delete({ where: { id } });
  });
}

export async function saveSupplier(_prev: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = text(fd, "id");
    const data = {
      name: required(fd, "name", "Name"),
      phone: text(fd, "phone") || null,
      supplies: text(fd, "supplies") || null,
    };
    if (id) await prisma.supplier.update({ where: { id }, data });
    else await prisma.supplier.create({ data });
  });
}

export async function deleteSupplier(id: string): Promise<FormState> {
  return run(async () => {
    await prisma.supplier.delete({ where: { id } });
  });
}

// --- Stock -------------------------------------------------------------------

export async function saveStockItem(_prev: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = text(fd, "id");
    const name = required(fd, "name", "Item");
    const unit = required(fd, "unit", "Unit");
    const data = {
      name,
      unit,
      category: oneOf(text(fd, "category"), CATEGORIES, "a category"),
      lowLevel: text(fd, "lowLevel") ? quantity(text(fd, "lowLevel"), "Low-stock level", true) : null,
    };
    const existing = id
      ? await prisma.stockItem.findUniqueOrThrow({
          where: { id },
          include: { _count: { select: { movements: true, purchaseLines: true } } },
        })
      : null;
    const branch = existing?.branch ?? branchOf(fd);
    const clash = await prisma.stockItem.findFirst({
      where: { branch, name: { equals: name, mode: "insensitive" }, NOT: id ? { id } : undefined },
    });
    if (clash) throw new FormError(`${clash.name} is already on the stock list.`);
    if (existing) {
      const used = existing._count.movements + existing._count.purchaseLines > 0;
      if (used && existing.unit !== unit) throw new FormError("The unit can't change once there are records.");
      await prisma.stockItem.update({ where: { id }, data });
    } else {
      await prisma.stockItem.create({ data: { ...data, branch } });
    }
  });
}

export async function deleteStockItem(id: string): Promise<FormState> {
  return run(async () => {
    await prisma.stockItem.delete({ where: { id } });
  });
}

async function inStore(tx: Tx, stockItemId: string, upTo?: Date): Promise<number> {
  const date = upTo ? { lte: upTo } : undefined;
  const [moved, bought] = await Promise.all([
    tx.stockMovement.aggregate({ where: { stockItemId, date }, _sum: { delta: true } }),
    tx.purchaseLine.aggregate({
      where: { stockItemId, purchase: date ? { date } : undefined },
      _sum: { quantity: true },
    }),
  ]);
  return Math.round(((moved._sum.delta ?? 0) + (bought._sum.quantity ?? 0)) * 1000) / 1000;
}

export async function recordMovement(_prev: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const stockItemId = required(fd, "stockItemId", "Item");
    const type = oneOf(text(fd, "type"), ["USED", "SPOILT", "TRANSFER", "COUNT"] as const, "what happened");
    const count = quantity(text(fd, "quantity"), "Quantity", type === "COUNT");
    const date = day(fd);
    const note = text(fd, "note") || null;
    if (type === "SPOILT" && !note) throw new FormError("Write why it was spoilt or damaged.");

    await prisma.$transaction(async (tx) => {
      const item = await tx.stockItem.findUniqueOrThrow({ where: { id: stockItemId } });
      if (type === "COUNT") {
        const delta = Math.round((count - (await inStore(tx, stockItemId, date))) * 1000) / 1000;
        await tx.stockMovement.create({ data: { stockItemId, type, delta, date, note } });
        return;
      }
      const have = await inStore(tx, stockItemId);
      if (count > have) {
        throw new FormError(`Only ${qty(have)} ${item.unit} in store. Record the purchase or do a stock count first.`);
      }
      if (type !== "TRANSFER") {
        await tx.stockMovement.create({ data: { stockItemId, type, delta: -count, date, note } });
        return;
      }
      const to = BRANCHES.find((b) => b !== item.branch)!;
      const target =
        (await tx.stockItem.findFirst({ where: { branch: to, name: { equals: item.name, mode: "insensitive" } } })) ??
        (await tx.stockItem.create({
          data: { branch: to, name: item.name, unit: item.unit, category: item.category },
        }));
      if (target.unit !== item.unit) {
        throw new FormError(`The other branch counts ${target.name} in "${target.unit}".`);
      }
      const transferId = randomUUID();
      await tx.stockMovement.createMany({
        data: [
          { stockItemId, type: "TRANSFER_OUT", delta: -count, date, note, transferId },
          { stockItemId: target.id, type: "TRANSFER_IN", delta: count, date, note, transferId },
        ],
      });
    }, serializable);
  });
}

export async function deleteMovement(id: string): Promise<FormState> {
  return run(async () => {
    const movement = await prisma.stockMovement.findUniqueOrThrow({ where: { id } });
    await prisma.stockMovement.deleteMany({
      where: movement.transferId ? { transferId: movement.transferId } : { id },
    });
  });
}

// --- Sales and budgets -------------------------------------------------------

export async function saveSale(_prev: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = text(fd, "id");
    // One picker covers both: "staff:<id>" or "branch:<BRANCH>" for sales not split by person.
    const [kind, value] = required(fd, "seller", "Staff or branch").split(":");
    let branch: BranchId;
    let staffId: string | null = null;
    if (kind === "staff") {
      const staff = await prisma.staff.findUniqueOrThrow({ where: { id: value } });
      branch = staff.branch;
      staffId = staff.id;
    } else {
      branch = oneOf(value, BRANCHES, "a branch");
    }
    const data = {
      branch,
      staffId,
      date: day(fd),
      cashMinor: amount(fd, "cash", "Cash") ?? 0,
      transferMinor: amount(fd, "transfer", "Transfer") ?? 0,
      posMinor: amount(fd, "pos", "POS") ?? 0,
      note: text(fd, "note") || null,
    };
    if (data.cashMinor + data.transferMinor + data.posMinor === 0) {
      throw new FormError("Enter the amount sold.");
    }
    if (id) await prisma.saleEntry.update({ where: { id }, data });
    else await prisma.saleEntry.create({ data });
  });
}

export async function deleteSale(id: string): Promise<FormState> {
  return run(async () => {
    await prisma.saleEntry.delete({ where: { id } });
  });
}

export async function saveBudget(_prev: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const branch = branchOf(fd);
    const category = oneOf(text(fd, "category"), CATEGORIES, "a category");
    const amountMinor = amount(fd, "amount", "Budget") ?? 0;
    if (amountMinor === 0) {
      await prisma.budget.deleteMany({ where: { branch, category } });
      return;
    }
    await prisma.budget.upsert({
      where: { branch_category: { branch, category } },
      update: { amountMinor },
      create: { branch, category, amountMinor },
    });
  });
}
