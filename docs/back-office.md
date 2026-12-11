# Back Office: Nwoke Udi & Nnaochie

User guide · 10 December 2026

## Overview

The back office adds the general manager's record books to the Nwoke Udi admin: staff and salaries, loans and charges, purchases and expenses, stock, and daily sales. It covers both branches: **Nwoke Udi** (palm wine bar) and **Nnaochie** (restaurant). She types in what happened; the system does the sums.

It is built on the proposed answers under [Points to confirm](#points-to-confirm). If any answer is different, the system can be changed.

What the system works out for her:

- the total of every purchase (quantity × unit price, added up)
- what each staff member owes in loans and charges
- each person's pay after loans and charges are taken off
- how much of the boss's expense cash is left
- how much of each item is in stock, and what is running low

How the client's list is covered:

| Requested | Covered in |
| --- | --- |
| Paying of salary | [Staff](#staff), [Payroll](#payroll) |
| Record of loan | [Loans and charges](#loans-and-charges) |
| Record of expenses (Nnaochie / Nwoke Udi) | [Purchases and expenses](#purchases-and-expenses) |
| 1. Sales management | [Sales](#sales) |
| 2. Inventory and stock management | [Inventory](#inventory) |
| 3. Procurement and supplier management | Purchases and expenses, with a supplier list |
| 4. Budgeting and financial management | [Monthly summary](#monthly-summary), with budgets |
| 5. Expense and cash management | Purchases and expenses, with cash from the boss |
| 6. Staff and user management | Staff; extra sign-ins are under Points to confirm |

## How the parts fit together

```mermaid
flowchart LR
  subgraph enter["What the manager enters"]
    S["Staff list<br/>names, roles, salaries"]
    L["Loans and charges"]
    D["Daily sales<br/>cash, transfer, POS"]
    C["Cash from the boss"]
    P["Purchases and expenses<br/>quantity × unit price"]
  end
  subgraph worked["What the system works out"]
    PR["Monthly payroll sheet<br/>salary − loans − charges"]
    SB["Sales by staff"]
    CH["Cash at hand"]
    ST["Stock levels<br/>low-stock alerts"]
  end
  M["Monthly summary<br/>per branch and both"]
  S --> PR
  L -- "taken off automatically" --> PR
  D --> SB
  SB --> PR
  C --> CH
  P -- "paid in cash" --> CH
  P -- "stock items" --> ST
  PR -- "salaries paid" --> M
  SB -- "sales" --> M
  CH --> M
  P -- "spending" --> M
```

Every record belongs to one branch, so each screen can show Nwoke Udi, Nnaochie or both.

## Getting started

- The back office lives in the same admin as the menu, at nupwb.vercel.app/admin, with the same sign-in.
- **Office** in the side menu (on phones, at the bottom) opens it. Its pages are Staff, Loans, Payroll, Purchases, Cash, Stock, Sales, Summary and Suppliers. On a computer they are tabs across the top. On a phone they are large buttons on the Office home screen, and **‹ Back** returns there. The add button sits at the bottom of the phone screen, and less common fields are under **More details**.
- **Branch switcher** at the top: Nwoke Udi · Nnaochie · Both. The choice is remembered. With "Both" selected, lists show both branches and each form asks which branch.
- **Month picker**: opens on the current month; arrows step back to earlier months. Nothing is wiped at month end.
- It works on phone and computer. Amounts are typed in naira, and totals update as she types.
- Any list can be printed or saved as PDF to send to the boss.
- Mistakes can be edited or deleted. A salary that has been paid is locked; use **Undo payment** to change it.

## Staff

The manager keeps one staff list per branch, each person with a monthly salary. The payroll sheet starts from this list.

| Field | Example | Notes |
| --- | --- | --- |
| Name | Emeka | |
| Branch | Nwoke Udi | one branch per person |
| Role | Waiter | waiter, cook, barman, cleaner, security… |
| Phone | | optional |
| Monthly salary (₦) | 50,000 | a change applies from the next payroll sheet |
| Start date | | optional |
| Status | Active | staff who leave are marked Left, never deleted, so their history stays |

The staff list shows each person's salary, what they owe, and this month's sales. Opening a person shows all their loans, charges, repayments and past payslips.

## Loans and charges

Every loan and surcharge is written down on the day it happens. At salary time the system already knows what each person owes, so nobody has to remember.

- **Loan**: money a staff member borrows. Date, person, amount, note.
- **Charge** (surcharge): money a staff member must make good, such as a broken glass, a shortage in what they remitted, or a missing item. Date, person, amount, reason.
- **Repaid in cash**: when someone pays back directly instead of from their salary.

A person's balance goes up with each loan or charge. It goes down with each salary deduction or cash repayment. Loans and charges are totalled separately, so she sees, for example, "loans ₦30,000, charges ₦3,000".

The Loans and charges page lists everyone who owes money, with their balance and the date of their oldest unpaid entry.

Example: Emeka's record.

| Date | Entry | Amount (₦) | Owed after (₦) |
| --- | --- | ---: | ---: |
| 5 Dec | Loan | 20,000 | 20,000 |
| 12 Dec | Charge: 3 broken glasses | 3,000 | 23,000 |
| 18 Dec | Loan | 10,000 | 33,000 |
| 5 Jan | Taken off December salary | −33,000 | 0 |

## Payroll

Once a month she opens the payroll sheet for a branch. It lists every active staff member with their salary, and their loans and charges already taken off. She checks it, pays, and records what each person actually received.

| Column | Where it comes from |
| --- | --- |
| Salary | Staff list |
| Sales this month | Sales records, for information |
| Extra pay | Typed in when there is any: bonus, overtime, allowance |
| Loan deduction | Filled in automatically: the person's loan balance |
| Charge deduction | Filled in automatically: the person's charges balance |
| Amount due | Worked out (below) |
| Amount paid | Typed in when she pays |
| Date paid, paid by | Typed in: the date, cash or transfer |

**Amount due = Salary + Extra pay − Loan deduction − Charge deduction**

Rules:

1. Deductions never take the amount due below ₦0. If a person owes more than they earn, the rest stays on their balance and shows on next month's sheet.
2. She can lower a deduction, for example to spread a large loan over two months. Whatever is not taken off stays owed.
3. Marking a line paid records the deductions as repayments, so the person's balance goes down.
4. If she pays less than the amount due, the line stays open and shows what the business still owes that person, until she records the rest.
5. A paid line is locked. **Undo payment** unlocks it and puts the loan and charge back. When every line is paid, the sheet is marked Paid.
6. The sheet can be printed, with a column for signatures.

To pay someone: open **Payroll**, press **Create sheet** for the branch, then press **Pay** beside their name. In the first ten days of a month the page opens on the month before.

Example: December 2026 sheet for Nwoke Udi, paid in the first week of January (example names and figures).

| Staff | Salary (₦) | Owed (₦) | Taken off (₦) | Amount due (₦) | Paid (₦) | Still owed by staff (₦) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Emeka | 50,000 | 33,000 | 33,000 | 17,000 | 17,000 | 0 |
| Ngozi | 80,000 | 0 | 0 | 80,000 | 80,000 | 0 |
| Chidi | 40,000 | 55,000 | 40,000 | 0 | 0 | 15,000 |

Chidi owes more than one month's pay, so ₦15,000 moves to January's sheet. Whether he should still receive part of his salary is point 2 under Points to confirm.

## Purchases and expenses

Each purchase is entered line by line: item, quantity, unit and unit price. The system multiplies and adds up. Cash from the boss is recorded too, so she always knows how much expense money is left.

A purchase has a date, a branch, where it was bought (a market or a supplier), how it was paid (expense cash, transfer or POS), and one line per item. Each line's total is quantity × unit price, shown as she types. The purchase total is at the bottom.

Example: 10 December 2026, Nnaochie, Eke Awka market, paid from expense cash (example prices).

| Item | Quantity | Unit | Unit price (₦) | Total (₦) |
| --- | ---: | --- | ---: | ---: |
| Rice | 4 | bag | 80,000 | 320,000 |
| Tomatoes | 2 | basket | 30,000 | 60,000 |
| Yam | 6 | tuber | 3,500 | 21,000 |
| **Purchase total** | | | | **401,000** |

- **Units**: bag, tuber, basket, crate, carton, bottle, litre, kg, piece, jerrycan, paint bucket, or her own.
- **Categories**: foodstuff, drinks, gas and fuel, repairs, light and water, transport, cleaning supplies, other.
- **One-off costs**, such as paying an electrician ₦15,000, are a single line.
- **Suppliers**: an optional list (name, phone, what they supply), so she can see how much was bought from each one in a month.

**Cash from the boss.** Each time money is handed over, she records the date, amount, who gave it, and the branch.

**Cash at hand = Brought forward + Cash received − Purchases paid from expense cash − Loans given to staff + Cash repaid by staff**

Purchases paid by transfer or POS count as spending, but don't reduce cash at hand. Cash is recorded on the **Cash** page.

The month's page shows purchases by date, totals by category, totals by item (for example "Rice: 12 bags, ₦960,000"), and cash at hand.

## Inventory

Each branch has its own stock list. Purchases add to it automatically, she records what is used or spoilt, and a stock count shows any shortfall.

Each stock item has a name, a branch, a unit (counted in one unit, such as bags or bottles), a category, and a low-stock level (for example, warn when rice is below 2 bags).

| Movement | How it is recorded | Effect on stock |
| --- | --- | --- |
| Bought | Automatic, from a purchase line linked to the item | adds |
| Used | She records it, e.g. "1 bag of rice to the kitchen" | takes away |
| Spoilt or damaged | She records it with a reason | takes away |
| Moved to the other branch | She records it once | takes away here, adds there |
| Stock count | She types what is physically there | records the difference as a shortage or surplus |

The stock page shows each item's quantity in store, what was bought and used this month, and an estimated value at the last purchase price. Items below their low-stock level are listed first and also appear on the admin dashboard.

Sales at the counter don't reduce stock automatically, because no till system is linked. Stock goes down through "used" records and stock counts.

## Sales

At the end of each day the manager records each staff member's sales, split into cash, transfer and POS. The system totals them by day, by person and by month.

An entry has a date, a branch, a staff member (or "whole branch" when sales aren't split by person), cash, transfer, POS, and a note. Example: Emeka, 10 December: cash ₦45,000 + transfer ₦120,000 + POS ₦30,000 = ₦195,000.

The month's page shows a total per day, and a table per staff member: days with sales, cash, transfer, POS and total. Each person's total also appears on the payroll sheet, for information.

## Monthly summary

One page per month shows money in, money out and what is left, for each branch and for both together.

| Line | Nwoke Udi | Nnaochie | Both |
| --- | ---: | ---: | ---: |
| Sales | | | |
| Purchases and expenses | | | |
| Salaries (paid, plus loans taken off) | | | |
| Result: sales − purchases − salaries | | | |
| Cash received from the boss | | | |
| Cash at hand at month end | | | |
| Staff loans given out / repaid | | | |
| Stock value at month end | | | |

**Budgets.** She can set a monthly spending limit per branch and category, for example foodstuff ₦1,500,000 for Nnaochie. The summary shows budget, spent and remaining, in red when over.

The summary prints or saves as PDF for the boss.

## Points to confirm

| # | Question | Proposed answer | Agreed? |
| ---: | --- | --- | --- |
| 1 | Spelling of the second branch | Nnaochie (can be changed later) | |
| 2 | Take a person's whole debt off one salary, or cap it each month (e.g. half the salary)? | Whole debt, up to the full salary; she can lower it per person | |
| 3 | Is loan money paid out of the expense cash she holds? | Yes: giving a loan lowers cash at hand; a cash repayment raises it | |
| 4 | Are salaries paid from the expense cash? | No: salaries are recorded on the payroll sheet only | |
| 5 | Do sales affect pay (commission or targets)? | No: sales show on the payroll sheet for information | |
| 6 | Who signs in? | One login for the general manager now; a view-only login for the boss and logins for branch supervisors can follow | |
| 7 | Track money owed to suppliers for goods bought on credit? | Not in this version | |
| 8 | Allow moving stock between the two branches? | Yes | |
| 9 | Salary not fully paid at month end: carry it to next month's sheet? | No: the line stays open on its own sheet until paid | |

## Technical notes

For the developer.

- Pages are under `app/admin/(shell)/office/`. Every server action in `actions.ts` checks the admin session itself.
- Money rules (including payroll deductions) are in `lib/office/core.ts`; derived balances are in `lib/office/data.ts`.
- Money is stored in kobo as whole numbers, like menu prices. Quantities allow decimals (0.5 bag).
- Balances (amount owed, cash at hand, stock in store) are worked out from the records, never typed in.
- The migration `prisma/migrations/20261210202015_back_office` only adds tables. The menu tables don't change.

### Going live

The database change must be applied **before** the new code is deployed. The admin dashboard reads the new stock table, so deploying first would break it.

1. In Neon, create a backup branch of the live database.
2. With `DATABASE_URL` pointing at the live database, run `pnpm prisma migrate deploy`.
3. Merge and deploy to Vercel.

Don't run `pnpm db:seed` against the live database: it overwrites menu prices.

### Testing

- Money rules: `pnpm tsx --test lib/office/core.test.ts`
- Browser tests: `pnpm test:e2e`, against a **local** database only, because they create records.
