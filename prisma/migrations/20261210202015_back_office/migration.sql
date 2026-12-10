-- CreateEnum
CREATE TYPE "Branch" AS ENUM ('NWOKE_UDI', 'NNAOCHIE');

-- CreateEnum
CREATE TYPE "DebtKind" AS ENUM ('LOAN', 'CHARGE');

-- CreateEnum
CREATE TYPE "RepaymentSource" AS ENUM ('PAYROLL', 'CASH');

-- CreateEnum
CREATE TYPE "PayMethod" AS ENUM ('CASH', 'TRANSFER', 'POS');

-- CreateEnum
CREATE TYPE "MovementType" AS ENUM ('USED', 'SPOILT', 'TRANSFER_OUT', 'TRANSFER_IN', 'COUNT');

-- CreateTable
CREATE TABLE "Staff" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "branch" "Branch" NOT NULL,
    "role" TEXT,
    "phone" TEXT,
    "salaryMinor" INTEGER NOT NULL,
    "startDate" DATE,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffDebt" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "kind" "DebtKind" NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffDebt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffRepayment" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "kind" "DebtKind" NOT NULL,
    "source" "RepaymentSource" NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "payrollLineId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffRepayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayrollSheet" (
    "id" TEXT NOT NULL,
    "branch" "Branch" NOT NULL,
    "month" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PayrollSheet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayrollLine" (
    "id" TEXT NOT NULL,
    "sheetId" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "salaryMinor" INTEGER NOT NULL,
    "extraMinor" INTEGER NOT NULL DEFAULT 0,
    "loanDeductionMinor" INTEGER,
    "chargeDeductionMinor" INTEGER,
    "paidMinor" INTEGER NOT NULL DEFAULT 0,
    "paidAt" DATE,
    "method" "PayMethod",

    CONSTRAINT "PayrollLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Supplier" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "supplies" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Purchase" (
    "id" TEXT NOT NULL,
    "branch" "Branch" NOT NULL,
    "date" DATE NOT NULL,
    "place" TEXT,
    "supplierId" TEXT,
    "paidBy" "PayMethod" NOT NULL DEFAULT 'CASH',
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Purchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseLine" (
    "id" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    "item" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "unit" TEXT NOT NULL,
    "unitPriceMinor" INTEGER NOT NULL,
    "totalMinor" INTEGER NOT NULL,
    "stockItemId" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PurchaseLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CashReceipt" (
    "id" TEXT NOT NULL,
    "branch" "Branch" NOT NULL,
    "date" DATE NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "givenBy" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CashReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockItem" (
    "id" TEXT NOT NULL,
    "branch" "Branch" NOT NULL,
    "name" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "lowLevel" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockMovement" (
    "id" TEXT NOT NULL,
    "stockItemId" TEXT NOT NULL,
    "type" "MovementType" NOT NULL,
    "delta" DOUBLE PRECISION NOT NULL,
    "date" DATE NOT NULL,
    "note" TEXT,
    "transferId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SaleEntry" (
    "id" TEXT NOT NULL,
    "branch" "Branch" NOT NULL,
    "date" DATE NOT NULL,
    "staffId" TEXT,
    "cashMinor" INTEGER NOT NULL DEFAULT 0,
    "transferMinor" INTEGER NOT NULL DEFAULT 0,
    "posMinor" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SaleEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Budget" (
    "id" TEXT NOT NULL,
    "branch" "Branch" NOT NULL,
    "category" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL,

    CONSTRAINT "Budget_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Staff_branch_active_idx" ON "Staff"("branch", "active");

-- CreateIndex
CREATE INDEX "StaffDebt_staffId_date_idx" ON "StaffDebt"("staffId", "date");

-- CreateIndex
CREATE INDEX "StaffRepayment_staffId_date_idx" ON "StaffRepayment"("staffId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "PayrollSheet_branch_month_key" ON "PayrollSheet"("branch", "month");

-- CreateIndex
CREATE UNIQUE INDEX "PayrollLine_sheetId_staffId_key" ON "PayrollLine"("sheetId", "staffId");

-- CreateIndex
CREATE UNIQUE INDEX "Supplier_name_key" ON "Supplier"("name");

-- CreateIndex
CREATE INDEX "Purchase_branch_date_idx" ON "Purchase"("branch", "date");

-- CreateIndex
CREATE INDEX "PurchaseLine_purchaseId_idx" ON "PurchaseLine"("purchaseId");

-- CreateIndex
CREATE INDEX "PurchaseLine_stockItemId_idx" ON "PurchaseLine"("stockItemId");

-- CreateIndex
CREATE INDEX "CashReceipt_branch_date_idx" ON "CashReceipt"("branch", "date");

-- CreateIndex
CREATE UNIQUE INDEX "StockItem_branch_name_key" ON "StockItem"("branch", "name");

-- CreateIndex
CREATE INDEX "StockMovement_stockItemId_date_idx" ON "StockMovement"("stockItemId", "date");

-- CreateIndex
CREATE INDEX "SaleEntry_branch_date_idx" ON "SaleEntry"("branch", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Budget_branch_category_key" ON "Budget"("branch", "category");

-- AddForeignKey
ALTER TABLE "StaffDebt" ADD CONSTRAINT "StaffDebt_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffRepayment" ADD CONSTRAINT "StaffRepayment_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffRepayment" ADD CONSTRAINT "StaffRepayment_payrollLineId_fkey" FOREIGN KEY ("payrollLineId") REFERENCES "PayrollLine"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollLine" ADD CONSTRAINT "PayrollLine_sheetId_fkey" FOREIGN KEY ("sheetId") REFERENCES "PayrollSheet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollLine" ADD CONSTRAINT "PayrollLine_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseLine" ADD CONSTRAINT "PurchaseLine_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseLine" ADD CONSTRAINT "PurchaseLine_stockItemId_fkey" FOREIGN KEY ("stockItemId") REFERENCES "StockItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_stockItemId_fkey" FOREIGN KEY ("stockItemId") REFERENCES "StockItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleEntry" ADD CONSTRAINT "SaleEntry_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
