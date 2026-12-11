import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ActionForm } from "@/components/office/ActionForm";
import { DeleteButton } from "@/components/office/DeleteButton";
import { Empty, Field, FormPanel, More, MonthPicker, PageHeader, Panel, Table, Td, inputClass, linkClass } from "@/components/office/ui";
import { money, monthRange, validMonth } from "@/lib/office/core";
import { branchWhere, getBranchChoice } from "@/lib/office/data";
import { deleteSupplier, saveSupplier } from "../actions";

export default async function SuppliersPage({ searchParams }: { searchParams: Promise<{ month?: string; edit?: string }> }) {
  const [params, branch] = await Promise.all([searchParams, getBranchChoice()]);
  const month = validMonth(params.month);
  const [suppliers, editing] = await Promise.all([
    prisma.supplier.findMany({
      orderBy: { name: "asc" },
      include: {
        purchases: {
          where: { ...branchWhere(branch), date: monthRange(month) },
          include: { lines: { select: { totalMinor: true } } },
        },
      },
    }),
    params.edit ? prisma.supplier.findUnique({ where: { id: params.edit } }) : null,
  ]);

  return (
    <>
      <PageHeader title="Suppliers">
        <MonthPicker path="/admin/office/suppliers" month={month} />
      </PageHeader>

      <FormPanel title={editing ? `Edit ${editing.name}` : "+ Add supplier"} open={Boolean(editing)} primary cancelHref="/admin/office/suppliers">
        <ActionForm
          key={editing?.id ?? "new"}
          action={saveSupplier}
          submitLabel={editing ? "Save changes" : "Add supplier"}
          doneHref={editing ? "/admin/office/suppliers" : undefined}
        >
          <input type="hidden" name="id" value={editing?.id ?? ""} />
          <Field label="Name">
            <input name="name" required defaultValue={editing?.name} className={inputClass} />
          </Field>
          <Field label="Phone">
            <input name="phone" type="tel" defaultValue={editing?.phone ?? ""} className={inputClass} />
          </Field>
          <More open={Boolean(editing)}>
            <Field label="What they supply">
              <input name="supplies" defaultValue={editing?.supplies ?? ""} className={inputClass} />
            </Field>
          </More>
        </ActionForm>
      </FormPanel>

      <Panel>
        {suppliers.length === 0 ? (
          <Empty>No suppliers yet.</Empty>
        ) : (
          <Table head={["Supplier", "Phone", "Supplies", "Bought this month", ""]} numeric={[3]} main={3}>
            {suppliers.map((s) => (
              <tr key={s.id}>
                <Td strong>{s.name}</Td>
                <Td>{s.phone}</Td>
                <Td>{s.supplies}</Td>
                <Td num>{money(s.purchases.reduce((sum, p) => sum + p.lines.reduce((n, l) => n + l.totalMinor, 0), 0))}</Td>
                <Td className="text-right">
                  <span className="inline-flex gap-3">
                    <Link href={`/admin/office/suppliers?edit=${s.id}`} className={linkClass}>Edit</Link>
                    <DeleteButton action={deleteSupplier} id={s.id} confirmText={`Delete ${s.name}? Their purchases are kept.`} />
                  </span>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </>
  );
}
