import { test, expect as baseExpect, type Page } from "@playwright/test";

const expect = baseExpect.configure({ timeout: 30_000 });

// Writes real records, so point this at a LOCAL database only.
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? "timothy@nupwb.ng";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "pammy2026";

const run = Date.now().toString(36);
const STAFF = `Emeka ${run}`;
const RICE = `Rice ${run}`;

test.describe.configure({ mode: "serial" });

async function signIn(page: Page) {
  await page.goto("/admin/login?next=%2Fadmin%2Foffice");
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.getByLabel("Password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page.getByRole("heading", { name: "Back office" })).toBeVisible();
}

const row = (page: Page, text: string) => page.getByRole("row").filter({ hasText: text });

test("salary has loans and charges taken off, and the rest of the books add up", async ({ page }) => {
  test.setTimeout(240_000);
  page.on("dialog", (dialog) => dialog.accept());
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await signIn(page);

  // Staff
  await page.goto("/admin/office/staff");
  await page.getByText("+ Add staff").click();
  await page.getByLabel("Name").fill(STAFF);
  await page.locator('select[name="branch"]:visible').selectOption("NNAOCHIE");
  await page.getByLabel("Monthly salary (₦)").fill("50,000");
  await page.getByRole("button", { name: "Add staff", exact: true }).click();
  await expect(row(page, STAFF)).toContainText("₦50,000");

  // A loan and a charge
  await page.goto("/admin/office/loans");
  await page.getByText("+ New loan or charge").click();
  const form = page.locator("form").filter({ has: page.getByLabel("Note / reason") });
  const staffValue = await form.getByLabel("Staff").locator("option", { hasText: STAFF }).getAttribute("value");
  await form.getByLabel("Staff").selectOption(staffValue!);
  await form.getByLabel("Amount (₦)").fill("30000");
  await form.getByRole("button", { name: "Save", exact: true }).click();
  await expect(row(page, STAFF).first()).toContainText("₦30,000");

  await form.getByLabel("Staff").selectOption(staffValue!);
  await form.getByLabel("Type").selectOption("CHARGE");
  await form.getByLabel("Amount (₦)").fill("3000");
  await form.getByRole("button", { name: "Save", exact: true }).click();
  // A charge needs a reason, and the typed values survive the error.
  await expect(page.getByText("Write the reason for the charge.")).toBeVisible();
  await expect(form.getByLabel("Amount (₦)")).toHaveValue("3000");
  await form.getByLabel("Note / reason").fill("Broken glasses");
  await form.getByRole("button", { name: "Save", exact: true }).click();
  await expect(row(page, STAFF).first()).toContainText("₦33,000");

  // Payroll: ₦50,000 − ₦33,000 = ₦17,000
  await page.goto("/admin/office/payroll?month=2026-12");
  const create = page.getByRole("button", { name: "Create Nnaochie sheet" });
  const addNew = page.getByRole("button", { name: /Add \d+ new staff/ });
  await create.or(addNew).first().click();
  await expect(row(page, STAFF)).toContainText("₦17,000");
  await row(page, STAFF).getByRole("link", { name: "Pay" }).click();
  await expect(page.getByTestId("amount-due")).toHaveText("₦17,000");
  await page.getByLabel("Amount paid (₦)").fill("10000");
  await page.getByRole("button", { name: "Mark paid" }).click();
  await expect(row(page, STAFF)).toContainText("₦7,000 left");
  await row(page, STAFF).getByRole("link", { name: "Pay rest" }).click();
  await page.getByRole("button", { name: "Record payment" }).click();
  await expect(row(page, STAFF).getByRole("link", { name: "View" })).toBeVisible();

  await page.goto("/admin/office/staff");
  await expect(row(page, STAFF)).toContainText("₦0");

  // Undoing the payment puts the debt back.
  await page.goto("/admin/office/payroll?month=2026-12");
  await row(page, STAFF).getByRole("link", { name: "View" }).click();
  await page.getByRole("button", { name: "Undo payment" }).click();
  await expect(row(page, STAFF).getByRole("link", { name: "Pay", exact: true })).toBeVisible();
  await page.goto("/admin/office/staff");
  await expect(row(page, STAFF)).toContainText("₦33,000");

  // Cash from the boss, then a purchase that totals itself
  await page.goto("/admin/office/cash");
  await page.getByText("+ Cash received").click();
  await page.locator('select[name="branch"]:visible').selectOption("NNAOCHIE");
  await page.getByLabel("Amount (₦)").fill("500000");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(row(page, "₦500,000").first()).toBeVisible();

  await page.goto("/admin/office/purchases");
  await page.getByText("+ Record a purchase").click();
  await page.locator('select[name="branch"]:visible').selectOption("NNAOCHIE");
  await page.getByLabel("Item").fill(RICE);
  await page.getByLabel("Qty").fill("4");
  await page.getByLabel("Unit price (₦)").fill("80000");
  await expect(page.getByTestId("purchase-total")).toHaveText("Total ₦320,000");
  await page.getByRole("button", { name: "Save purchase" }).click();
  await expect(row(page, RICE).first()).toContainText("₦320,000");

  // Stock: 4 bought, 1 used, count finds 2 (one short)
  await page.goto("/admin/office/stock");
  await expect(row(page, RICE).first()).toContainText("4 bag");
  await page.getByText("+ Used, spoilt, moved or counted").click();
  const item = page.getByLabel("Item").first();
  const pick = async () =>
    item.selectOption((await item.locator("option", { hasText: RICE }).getAttribute("value"))!);
  await pick();
  await page.getByLabel("Quantity").fill("1");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(row(page, RICE).first()).toContainText("3 bag");
  await pick();
  await page.getByLabel("What happened").selectOption("COUNT");
  await page.getByLabel("Quantity").fill("2");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(row(page, RICE).filter({ hasText: "shortage" })).toContainText("-1 bag");

  // Sales
  await page.goto("/admin/office/sales");
  await page.getByText("+ Record sales").click();
  await page.getByLabel("Sold by").selectOption(`staff:${staffValue}`);
  await page.getByLabel("Cash (₦)").fill("45000");
  await page.getByLabel("Transfer (₦)").fill("120000");
  await page.getByLabel("POS (₦)").fill("30000");
  await page.getByRole("button", { name: "Save sales" }).click();
  await expect(row(page, STAFF).first()).toContainText("₦195,000");

  await page.goto("/admin/office/summary");
  await expect(page.getByRole("heading", { name: "Monthly summary" })).toBeVisible();

  expect(errors).toEqual([]);
});

test("the branch switcher filters records", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/office/staff");
  await page.getByRole("button", { name: "Nwoke Udi" }).click();
  await expect(row(page, STAFF)).toHaveCount(0);
  await page.getByRole("button", { name: "Nnaochie" }).click();
  await expect(row(page, STAFF)).toHaveCount(1);
});

test("lowering a deduction, editing a purchase, moving stock and setting a budget", async ({ page }) => {
  test.setTimeout(240_000);
  page.on("dialog", (dialog) => dialog.accept());
  await signIn(page);

  // Take only part of the loan this month: 50,000 − 10,000 − 3,000 = 37,000
  await page.goto("/admin/office/payroll?month=2026-12");
  await row(page, STAFF).getByRole("link", { name: "Pay", exact: true }).click();
  await page.getByLabel("Loan to take off (₦)").fill("10000");
  await page.getByRole("button", { name: "Save figures" }).click();
  await expect(page.getByTestId("amount-due")).toHaveText("₦37,000");
  await expect(row(page, STAFF)).toContainText("₦20,000"); // still owes

  // Edit the purchase from 4 bags to 5
  await page.goto("/admin/office/purchases");
  const purchase = page.locator("section").filter({ hasText: RICE }).first();
  await purchase.getByRole("link", { name: "Edit" }).click();
  await expect(page.getByLabel("Item")).toHaveValue(RICE);
  await page.getByLabel("Qty").fill("5");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).not.toHaveURL(/edit=/);
  await expect(row(page, RICE).first()).toContainText("₦400,000");

  // Move 1 bag to the other branch (2 counted + 1 more bought = 3, then 2)
  await page.goto("/admin/office/stock");
  await page.getByText("+ Used, spoilt, moved or counted").click();
  const item = page.getByLabel("Item").first();
  await item.selectOption((await item.locator("option", { hasText: RICE }).getAttribute("value"))!);
  await page.getByLabel("What happened").selectOption("TRANSFER");
  await page.getByLabel("Quantity").fill("1");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(row(page, "Moved in").filter({ hasText: RICE })).toContainText("+1 bag");

  // Budget below what was spent shows as over
  await page.goto("/admin/office/summary");
  await page.getByText("+ Set a monthly budget").click();
  await page.locator('select[name="branch"]:visible').selectOption("NNAOCHIE");
  await page.getByLabel("Monthly limit (₦, 0 removes it)").fill("100000");
  await page.getByRole("button", { name: "Save budget" }).click();
  await expect(row(page, "Foodstuff")).toContainText("over");
});

test("deleting a staff member added by mistake returns to the staff list", async ({ page }) => {
  test.setTimeout(240_000);
  page.on("dialog", (dialog) => dialog.accept());
  await signIn(page);
  const name = `Mistake ${run}`;

  await page.goto("/admin/office/staff");
  await page.getByText("+ Add staff").click();
  await page.getByLabel("Name").fill(name);
  await page.locator('select[name="branch"]:visible').selectOption("NNAOCHIE");
  await page.getByLabel("Monthly salary (₦)").fill("1000");
  await page.getByRole("button", { name: "Add staff", exact: true }).click();
  await row(page, name).getByRole("link", { name }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();

  await expect(page).toHaveURL(/\/admin\/office\/staff$/);
  await expect(page.getByRole("heading", { name: "Staff", level: 1 })).toBeVisible();
  await expect(row(page, name)).toHaveCount(0);
});

test("on a phone: home buttons, a full-screen form, and no branch question once chosen", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 390, height: 664 });
  await signIn(page);
  const name = `Phone ${run}`;

  await page.getByRole("button", { name: "Nnaochie" }).click();
  await page.getByRole("navigation", { name: "Office pages" }).getByRole("link", { name: "Staff", exact: true }).click();
  await expect(page.getByRole("link", { name: "‹ Back" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Back office" })).toBeHidden();

  // The Add button opens a form that covers the screen, with the extras tucked away.
  await page.getByText("+ Add staff").click();
  const sheet = page.locator("details.sheet[open]");
  await expect.poll(async () => (await sheet.boundingBox())?.height).toBe(664);
  await expect(page.locator('select[name="branch"]')).toHaveCount(0);
  await expect(page.getByLabel("Phone")).toBeHidden();
  await page.getByText("+ More details").click();
  await expect(page.getByLabel("Phone")).toBeVisible();

  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Monthly salary (₦)").fill("40000");
  await page.getByRole("button", { name: "Add staff", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("✓ Saved");
  await page.locator("details.sheet[open] > summary").click();
  await expect(row(page, name)).toBeVisible();

  // Nothing needs swiping sideways.
  for (const path of ["", "/staff", "/loans", "/payroll?month=2026-12", "/purchases", "/cash", "/stock", "/sales", "/summary", "/suppliers"]) {
    await page.goto(`/admin/office${path}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const tooWide = await page.evaluate(() =>
      [...document.querySelectorAll("main div")].filter(
        (el) => getComputedStyle(el).overflowX === "auto" && el.scrollWidth > el.clientWidth + 1,
      ).length,
    );
    expect(tooWide, `sideways scrolling on ${path || "home"}`).toBe(0);
  }
});
