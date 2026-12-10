import { test } from "node:test";
import assert from "node:assert/strict";
import { lineTotal, parseNaira, payrollDraft, shiftMonth } from "./core";

const naira = (n: number) => n * 100;
const line = (salary: number, over: Partial<Parameters<typeof payrollDraft>[0]> = {}) => ({
  salaryMinor: naira(salary),
  extraMinor: 0,
  loanDeductionMinor: null,
  chargeDeductionMinor: null,
  ...over,
});

test("loans and charges come off the salary", () => {
  const d = payrollDraft(line(50_000), { loan: naira(30_000), charge: naira(3_000) });
  assert.equal(d.due, naira(17_000));
  assert.equal(d.stillOwed, 0);
});

test("debt bigger than salary never goes negative and carries over", () => {
  const d = payrollDraft(line(40_000), { loan: naira(55_000), charge: 0 });
  assert.deepEqual(d, { loan: naira(40_000), charge: 0, due: 0, stillOwed: naira(15_000) });
});

test("a lowered deduction leaves the rest owed", () => {
  const d = payrollDraft(line(50_000, { loanDeductionMinor: naira(10_000) }), { loan: naira(30_000), charge: 0 });
  assert.equal(d.due, naira(40_000));
  assert.equal(d.stillOwed, naira(20_000));
});

test("an override cannot take more than is owed", () => {
  const d = payrollDraft(line(50_000, { chargeDeductionMinor: naira(9_000) }), { loan: 0, charge: naira(2_000) });
  assert.equal(d.charge, naira(2_000));
});

test("extra pay is added before deductions", () => {
  const d = payrollDraft(line(40_000, { extraMinor: naira(5_000) }), { loan: naira(44_000), charge: 0 });
  assert.equal(d.due, naira(1_000));
});

test("parsing and totals", () => {
  assert.equal(parseNaira("80,000"), naira(80_000));
  assert.equal(parseNaira(""), null);
  assert.ok(Number.isNaN(parseNaira("-5")));
  assert.equal(lineTotal(4, naira(80_000)), naira(320_000));
  assert.equal(lineTotal(0.5, naira(3_500)), naira(1_750));
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
});
