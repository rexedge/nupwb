import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ActionForm } from "@/components/office/ActionForm";
import { PrintButton } from "@/components/office/PrintButton";
import { BranchField, Empty, Field, FormPanel, More, PageHeader, Panel, Table, Td, inputClass, linkClass } from "@/components/office/ui";
import { BRANCH_NAMES, isoDay, money, monthRange, todayISO } from "@/lib/office/core";
import { branchWhere, getBranchChoice, getOwedByStaff } from "@/lib/office/data";
import { saveStaff } from "../actions";

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const [{ edit }, branch] = await Promise.all([searchParams, getBranchChoice()]);
  const [staff, owed, sales, editing] = await Promise.all([
    prisma.staff.findMany({ where: branchWhere(branch), orderBy: [{ active: "desc" }, { name: "asc" }] }),
    getOwedByStaff(),
    prisma.saleEntry.groupBy({
      by: ["staffId"],
      where: { date: monthRange(todayISO().slice(0, 7)) },
      _sum: { cashMinor: true, transferMinor: true, posMinor: true },
    }),
    edit ? prisma.staff.findUnique({ where: { id: edit } }) : null,
  ]);
  const soldBy = new Map(
    sales.map((s) => [s.staffId, (s._sum.cashMinor ?? 0) + (s._sum.transferMinor ?? 0) + (s._sum.posMinor ?? 0)]),
  );
  const monthlyTotal = staff.filter((s) => s.active).reduce((sum, s) => sum + s.salaryMinor, 0);

  return (
    <>
      <PageHeader title="Staff" subtitle={`Monthly salaries: ${money(monthlyTotal)}`}>
        <PrintButton />
      </PageHeader>

      <FormPanel title={editing ? `Edit ${editing.name}` : "+ Add staff"} open={Boolean(editing)} primary cancelHref="/admin/office/staff">
        <ActionForm
          key={editing?.id ?? "new"}
          action={saveStaff}
          submitLabel={editing ? "Save changes" : "Add staff"}
          doneHref={editing ? "/admin/office/staff" : undefined}
        >
          <input type="hidden" name="id" value={editing?.id ?? ""} />
          <Field label="Name">
            <input name="name" required defaultValue={editing?.name} className={inputClass} />
          </Field>
          <BranchField chosen={branch} edit={editing?.branch} />
          <Field label="Monthly salary (₦)">
            <input name="salary" required inputMode="decimal" defaultValue={editing ? editing.salaryMinor / 100 : ""} className={inputClass} />
          </Field>
          {editing && (
            <Field label="Status">
              <select name="status" defaultValue={editing.active ? "active" : "left"} className={inputClass}>
                <option value="active">Active</option>
                <option value="left">Left</option>
              </select>
            </Field>
          )}
          <More open={Boolean(editing)}>
            <Field label="Role">
              <input name="role" defaultValue={editing?.role ?? ""} placeholder="Waiter, cook…" className={inputClass} />
            </Field>
            <Field label="Phone">
              <input name="phone" type="tel" defaultValue={editing?.phone ?? ""} className={inputClass} />
            </Field>
            <Field label="Start date">
              <input name="startDate" type="date" defaultValue={editing?.startDate ? isoDay(editing.startDate) : ""} className={inputClass} />
            </Field>
          </More>
        </ActionForm>
      </FormPanel>

      <Panel>
        {staff.length === 0 ? (
          <Empty>No staff yet. Tap &ldquo;+ Add staff&rdquo; to add the first person.</Empty>
        ) : (
          <Table head={["Name", "Branch", "Role", "Salary", "Owes", "Sales this month", ""]} numeric={[3, 4, 5]} main={3}>
            {staff.map((s) => {
              const o = owed.get(s.id);
              const owes = (o?.loan ?? 0) + (o?.charge ?? 0);
              return (
                <tr key={s.id} className={s.active ? "" : "text-[#6E6455]"}>
                  <Td strong>
                    <Link href={`/admin/office/staff/${s.id}`}>{s.name}</Link>
                    {!s.active && <span className="ml-2 text-xs font-normal">Left</span>}
                  </Td>
                  <Td skip={branch !== "ALL"}>{BRANCH_NAMES[s.branch]}</Td>
                  <Td>{s.role}</Td>
                  <Td num>{money(s.salaryMinor)}</Td>
                  <Td num skip={owes === 0} className={owes > 0 ? "font-bold text-[#B7202B]" : ""}>{money(owes)}</Td>
                  <Td num skip={!soldBy.get(s.id)}>{money(soldBy.get(s.id) ?? 0)}</Td>
                  <Td className="text-right print:hidden">
                    <Link href={`/admin/office/staff?edit=${s.id}`} className={linkClass}>Edit</Link>
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Panel>
    </>
  );
}
